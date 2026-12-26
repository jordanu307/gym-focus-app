import { useEffect, useRef, useState } from "react";
import { useAccount } from "../lib/account.js";
import { IS_DEMO } from "../lib/store.js";
import { supabase } from "../lib/supabase.js";
import { haptic } from "../lib/haptics.js";
import Sheet from "./Sheet.jsx";

export default function Responses({ w }) {
  const { user } = useAccount();
  const actor = IS_DEMO ? "sample" : user?.id;
  const owner = w.owner || actor;
  if (!actor || w.visibility === "private") return null;
  return <Thread key={actor + owner + w.id} actor={actor} owner={owner} workout={w.id} />;
}

function Thread({ actor, owner, workout }) {
  const key = "spotter.demo.responses." + workout;
  const ref = useRef(null);
  const [rows, setRows] = useState([]);
  const [open, show] = useState(false);
  const [draft, type] = useState("");
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const [missing, setMissing] = useState(false); // the database doesn't have props and comments yet
  const [visible, load] = useState(IS_DEMO);
  const props = rows.filter(x => x.body === null);
  const mine = props.find(x => x.author_id === actor);
  const comments = rows.filter(x => x.body !== null);
  useEffect(() => {
    if (visible) return;
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) load(true); });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    if (IS_DEMO) {
      try { setRows(JSON.parse(localStorage.getItem(key) || "[]")); } catch { /* temporary demo */ }
      return;
    }
    let stale = false;
    const refresh = async () => {
      const { data, error } = await supabase.from("workout_responses")
        .select("id,author_id,body,profiles!workout_responses_author_id_fkey(name,username)")
        .eq("owner_id", owner).eq("workout_id", workout).order("created_at");
      if (stale) return;
      if (["PGRST205", "42P01"].includes(error?.code)) setMissing(true);
      else if (error) report("Couldn’t load responses.");
      else { setRows(data); report(""); }
    };
    refresh();
    return () => { stale = true; };
  }, [visible, open, owner, workout, key]);
  const change = async (body, remove) => {
    if (busy) return;
    lock(true);
    report("");
    try {
      let row = { owner_id: owner, workout_id: workout, body };
      if (!IS_DEMO) {
        const query = supabase.from("workout_responses");
        const result = remove ? await query.delete().eq("id", remove.id).select("id").single()
          : await query.insert(row).select("id,author_id,body").single();
        if (result.error) throw result.error;
        row = result.data;
      } else row = { ...row, id: crypto.randomUUID(), author_id: actor };
      const next = remove ? rows.filter(x => x.id !== remove.id) : [...rows, row];
      if (IS_DEMO) localStorage.setItem(key, JSON.stringify(next));
      setRows(next);
      if (body) type("");
      haptic();
    } catch { report("Couldn’t save. Check your connection and workout sharing."); }
    finally { lock(false); }
  };
  if (missing) return null;
  return <div className="responses" ref={ref}>
    <button aria-pressed={!!mine} disabled={busy} onClick={() => change(null, mine)}>
      <svg viewBox="0 0 24 24" fill={mine ? "currentColor" : "none"} aria-hidden="true">
        <path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0110-3 5.5 5.5 0 0110 3c0 6-7 10-10 13Z" /></svg>
      {props.length || ""} {props.length === 1 ? "Prop" : "Props"}
    </button>
    <button onClick={() => show(true)}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.5A9 9 0 017 19.2L2 21l1.8-5A9 9 0 1121 11.5Z" /></svg>
      {comments.length || ""} {comments.length === 1 ? "Comment" : "Comments"}
    </button>
    {error && !open && <small role="alert">{error}</small>}
    {open && <Sheet title="Comments" onClose={() => show(false)} foot={
      <form className="reply" onSubmit={event => { event.preventDefault(); if (draft.trim()) change(draft.trim()); }}>
        <input maxLength={400} value={draft} onChange={e => type(e.target.value)} placeholder="Write a comment…" aria-label="Write a comment" />
        <button className="text-btn" disabled={!draft.trim() || busy}>Post</button>
      </form>}>
      <p className="small muted">{IS_DEMO ? "Demo · Only on this device" : "Visible to the workout owner and their friends."}</p>
      {error && <p role="alert">{error}</p>}
      {!comments.length && <p className="pad">No comments yet.</p>}
      {comments.map(row => <div key={row.id} className="reply-row">
        <span><b>{row.author_id === actor ? "You" : row.profiles?.name || row.profiles?.username || "Friend"}</b><p>{row.body}</p></span>
        {(actor === owner || row.author_id === actor) && <button className="text-btn" disabled={busy} onClick={() => change(null, row)}>Delete</button>}
      </div>)}
    </Sheet>}
  </div>;
}
