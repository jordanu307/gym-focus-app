import { useEffect, useRef, useState } from "react";
import { useAccount } from "../lib/account.js";
import { Avatar } from "./Cover.jsx";
import { ago } from "../lib/stats.js";
import { IS_DEMO, newId, useStore } from "../lib/store.js";
import { supabase } from "../lib/supabase.js";
import { haptic } from "../lib/haptics.js";
import Sheet from "./Sheet.jsx";
import ReportSheet from "./Report.jsx";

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
  const input = useRef(null);
  const profile = useStore(s => s.profile);
  const [parent, reply] = useState(null), [reporting, reportRow] = useState(null);
  const [threaded, enable] = useState(IS_DEMO);
  const [loading, wait] = useState(false);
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
  const byId = new Map(comments.map(c => [c.id, c]));
  const replies = new Map();
  for (const row of comments) {
    const id = byId.has(row.parent_id) ? row.parent_id : null;
    if (!replies.has(id)) replies.set(id, []);
    replies.get(id).push(row);
  }
  const author = row => row.author_id === actor ? "You" : row.profiles?.name || row.profiles?.username || "Friend";
  const save = next => {
    if (IS_DEMO) localStorage.setItem(key, JSON.stringify(next));
    setRows(next);
    haptic();
  };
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
      wait(true);
      const fields = "id,author_id,body,created_at,profiles!workout_responses_author_id_fkey(name,username,avatar)";
      const read = columns => supabase.from("workout_responses").select(columns)
        .eq("owner_id", owner).eq("workout_id", workout).order("created_at");
      // Keep the original comments working before the optional migration.
      let result = await read(open ? fields + ",parent_id,comment_hearts(author_id)" : fields);
      const available = open && !result.error;
      if (open && ["PGRST200", "PGRST204", "42703"].includes(result.error?.code)) result = await read(fields);
      if (stale) return;
      const { data, error } = result;
      wait(false);
      enable(available);
      if (["PGRST205", "42P01"].includes(error?.code)) setMissing(true);
      else if (error) report("Couldn’t load responses.");
      else { setRows(data); report(""); }
    };
    refresh();
    return () => { stale = true; };
  }, [visible, open, owner, workout, key]);
  const change = async (body, remove) => {
    if (busy || loading) return;
    lock(true);
    report("");
    try {
      let row = { owner_id: owner, workout_id: workout, body };
      if (body && parent) row.parent_id = parent.id;
      if (!IS_DEMO) {
        const query = supabase.from("workout_responses");
        const result = remove ? await query.delete().eq("id", remove.id).select("id").single()
          : await query.insert(row).select("id,author_id,body,created_at").single();
        if (result.error) throw result.error;
        row = { ...row, ...result.data };
      } else row = { ...row, id: newId(), author_id: actor, created_at: new Date().toISOString() };
      save(remove ? rows.filter(x => x.id !== remove.id).map(x =>
        x.parent_id === remove.id ? { ...x, parent_id: null } : x) : [...rows, row]);
      if (body || (remove && remove.id === parent?.id)) reply(null);
      if (body) {
        type("");
        requestAnimationFrame(() => document.getElementById("comment-" + row.id)?.scrollIntoView({block:"nearest"}));
      }
    } catch (e) { report(e?.message === "rude_words" ? "That has words that aren’t allowed. Change it and try again." : "Couldn’t save. Check your connection and workout sharing."); }
    finally { lock(false); }
  };
  if (missing) return null;
  const heart = async row => {
    if (busy || loading) return;
    const likes = row.comment_hearts || [];
    const liked = likes.some(x => x.author_id === actor);
    lock(true);
    report("");
    try {
      if (!IS_DEMO) {
        const table = supabase.from("comment_hearts");
        const result = liked ? await table.delete().eq("comment_id", row.id).eq("author_id", actor)
          : await table.insert({ comment_id: row.id });
        if (result.error) throw result.error;
      }
      const next = liked ? likes.filter(x => x.author_id !== actor) : [...likes, { author_id: actor }];
      save(rows.map(x => x === row ? { ...x, comment_hearts: next } : x));
    } catch { report("Couldn’t update heart. Try again."); }
    finally { lock(false); }
  };
  const comment = (row, root) => {
    const likes = row.comment_hearts || [];
    const own = row.author_id === actor;
    const time = Date.parse(row.created_at);
    return <div className="thread-line" id={"comment-" + row.id} key={row.id}>
      <Avatar name={own ? profile.name || "You" : author(row)} photo={own ? profile.photo : row.profiles?.avatar} size={root ? 32 : 40} />
      <div>
        <b>{author(row)}</b>{Number.isFinite(time) && <time dateTime={row.created_at}>{ago(time)}</time>}
        <p>{row.body}</p>
        {threaded && <button onClick={() => { reply(root || row); input.current.focus(); }}>Reply</button>}
        {(actor === owner || own) && <button disabled={busy || loading} onClick={() => change(null, row)}>Delete</button>}
        {!own && !IS_DEMO && <button onClick={() => { haptic(); reportRow(row); }}>Report</button>}
      </div>
      {threaded && <button className="comment-heart" aria-pressed={likes.some(l => l.author_id === actor)}
        aria-label={"Heart comment by " + author(row)} disabled={busy || loading} onClick={() => heart(row)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0110-3 5.5 5.5 0 0110 3c0 6-7 10-10 13Z"/></svg>
        {likes.length || ""}
      </button>}
    </div>;
  };
  return <div className="responses" ref={ref}>
    <button aria-pressed={!!mine} disabled={busy || loading} onClick={() => change(null, mine)}>
      <svg viewBox="0 0 24 24" fill={mine ? "currentColor" : "none"} aria-hidden="true">
        <path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0110-3 5.5 5.5 0 0110 3c0 6-7 10-10 13Z" /></svg>
      {props.length || ""} {props.length === 1 ? "Prop" : "Props"}
    </button>
    <button onClick={() => show(true)}>
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M21 11.5A9 9 0 017 19.2L2 21l1.8-5A9 9 0 1121 11.5Z" /></svg>
      {comments.length || ""} {comments.length === 1 ? "Comment" : "Comments"}
    </button>
    {error && !open && <small role="alert">{error}</small>}
    {open && <Sheet title="Comments" onClose={() => { show(false); reply(null); }} foot={<>
      {parent && <button className="reply-to" onClick={() => reply(null)}>Replying to {parent.author_id === actor ? "your comment" : author(parent)}, cancel</button>}
      <form className="reply" onSubmit={event => { event.preventDefault(); if (draft.trim()) change(draft.trim()); }}>
        <input ref={input} maxLength={400} value={draft} onChange={e => type(e.target.value)} placeholder={IS_DEMO ? "Comment" : "Comment to friends"} aria-label="Write a comment" />
        <button className="text-btn" disabled={!draft.trim() || busy || loading}>Post</button>
      </form></>}>
      {error && <p role="alert">{error}</p>}
      {!comments.length && <p className="pad">{loading ? "Loading…" : "No comments yet."}</p>}
      {(replies.get(null) || []).map(row =>
        <div className="discussion" key={row.id}>
          {comment(row)}
          {(replies.get(row.id) || []).map(x => comment(x, row))}
        </div>)}
      {reporting && <ReportSheet person={{ id: reporting.author_id, name: author(reporting) }} response={reporting.id} onClose={() => reportRow(null)}
        onBlocked={() => setRows(rows.filter((x) => x.author_id !== reporting.author_id))} />}
    </Sheet>}
  </div>;
}
