import { useEffect, useMemo, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { Avatar } from "../components/Cover.jsx";
import { GoogleButton } from "../components/Account.jsx";
import WorkoutDetail from "./WorkoutDetail.jsx";
import { useAccount } from "../lib/account.js";
import { useStore, IS_DEMO } from "../lib/store.js";
import { letterFor } from "../lib/grade.js";
import { ago, fmtDuration, fmtNum, weekStart, workoutMs, workoutVolume } from "../lib/stats.js";
import {
  useSocial, refreshSocial, searchPeople, sendRequest, acceptRequest, removeFriend, relationTo,
  getProfile, getWorkoutsOf, getWorkout, fromRow,
} from "../lib/social.js";
import { haptic } from "../lib/haptics.js";
import { IconNext, IconShare } from "../components/icons.jsx";

// ---------- Friends: search, requests, your friends ----------
export default function FriendsScreen({ onBack, nav }) {
  const { user, ready } = useAccount();
  const social = useSocial();
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [note, setNote] = useState("");

  useEffect(() => { refreshSocial(); }, [user?.id]);
  useEffect(() => {
    if (q.trim().length < 2) { setResults(null); return; }
    let alive = true;
    const t = setTimeout(() => searchPeople(q).then((r) => alive && setResults(r)), 250);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  const share = async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: "Spotter", text: "Add me on Spotter: track lifts and film a timelapse of every workout.", url });
      else { await navigator.clipboard.writeText(url); setNote("Link copied."); }
    } catch { /* closed the share sheet */ }
  };

  if (IS_DEMO) return <Screen title="Friends" onBack={onBack}><p className="muted pad">Friends are off in the demo.</p></Screen>;
  if (ready && !user) {
    return (
      <Screen title="Friends" onBack={onBack}>
        <div className="signin-card">
          <b>Sign in to add friends</b>
          <p className="muted small">Friends find you by your username, and you see each other's workouts.</p>
          <GoogleButton />
        </div>
      </Screen>
    );
  }

  return (
    <Screen title="Friends" onBack={onBack}
      foot={<button className="btn panel wide" onClick={share}><IconShare size={20} /> Invite a friend</button>}>
      <label className="search-box">
        <span className="sr-only">Search by username or name</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by username or name" autoCapitalize="none" autoCorrect="off" enterKeyHint="search" />
      </label>
      {note && <p className="small pr-text">{note}</p>}
      {social.error && <p className="small err-text">{social.error}</p>}

      {results && (
        <>
          <h2 className="list-title">Results</h2>
          {results.length ? (
            <ul className="people">{results.map((p) => <PersonRow key={p.id} p={p} onOpen={() => nav.person(p.id)} />)}</ul>
          ) : <p className="muted small">No one found. Check the spelling, or invite them.</p>}
        </>
      )}

      {social.incoming.length > 0 && (
        <>
          <h2 className="list-title">Friend requests</h2>
          <ul className="people">{social.incoming.map((p) => <PersonRow key={p.id} p={p} onOpen={() => nav.person(p.id)} />)}</ul>
        </>
      )}

      <h2 className="list-title">Your friends{social.friends.length ? ` (${social.friends.length})` : ""}</h2>
      {social.friends.length ? (
        <ul className="people">{social.friends.map((p) => <PersonRow key={p.id} p={p} onOpen={() => nav.person(p.id)} />)}</ul>
      ) : social.loaded ? <p className="muted small">No friends yet. Search for their username above, or invite them.</p> : <p className="muted small">Loading…</p>}

      {social.outgoing.length > 0 && (
        <>
          <h2 className="list-title">Waiting for them to accept</h2>
          <ul className="people">{social.outgoing.map((p) => <PersonRow key={p.id} p={p} onOpen={() => nav.person(p.id)} />)}</ul>
        </>
      )}
    </Screen>
  );
}

// One person in a list, with the right button for how you're connected.
function PersonRow({ p, onOpen }) {
  return (
    <li className="person-row">
      <button className="person-main" onClick={onOpen}>
        <Avatar name={p.name || p.username} photo={p.avatar} size={44} />
        <span><b>{p.name || p.username}</b><span className="muted small">@{p.username}</span></span>
      </button>
      <FriendButton id={p.id} small />
    </li>
  );
}

export function FriendButton({ id, small = false }) {
  useSocial(); // re-render when friendships change
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const rel = relationTo(id);
  const run = async (fn, buzz = "tap") => { haptic(buzz); setBusy(true); setErr((await fn(id)) || ""); setBusy(false); };
  const cls = "btn " + (small ? "small " : "wide ");
  let button;
  if (rel === "friend") button = small ? <span className="muted small friend-tag">Friends</span> : null;
  else if (rel === "incoming") button = (
    <span className="two-inline">
      <button className={cls + "accent"} disabled={busy} onClick={() => run(acceptRequest, "success")}>Accept</button>
      {!small && <button className={cls + "panel"} disabled={busy} onClick={() => run(removeFriend)}>Decline</button>}
    </span>
  );
  else if (rel === "outgoing") button = <button className={cls + "panel"} disabled={busy} onClick={() => run(removeFriend)}>Requested</button>;
  else button = <button className={cls + "accent"} disabled={busy} onClick={() => run(sendRequest, "success")}>Add friend</button>;
  return <>{button}{err && <span className="small err-text">{err}</span>}</>;
}

// ---------- Someone's profile ----------
export function PersonScreen({ id, onBack, nav }) {
  const social = useSocial();
  const unit = useStore((s) => s.profile.unit);
  const known = [...social.friends, ...social.incoming, ...social.outgoing].find((p) => p.id === id);
  const [person, setPerson] = useState(known || null);
  const [rows, setRows] = useState(null);
  const rel = relationTo(id);

  useEffect(() => { if (!known) getProfile(id).then(setPerson); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (rel !== "friend") { setRows(null); return; }
    getWorkoutsOf(id).then(setRows);
  }, [id, rel]);

  const list = useMemo(() => (rows || []).map(fromRow), [rows]);
  const start = weekStart(Date.now());
  const remove = async () => {
    if (!confirm(`Remove ${person?.name || person?.username || "this friend"} from your friends? You'll stop seeing each other's workouts.`)) return;
    await removeFriend(id);
  };

  if (!person) return <Screen title="" onBack={onBack}><p className="muted pad">Loading…</p></Screen>;
  return (
    <Screen title="" label={person.name || person.username} onBack={onBack}>
      <div className="person-head">
        <Avatar name={person.name || person.username} photo={person.avatar} size={88} />
        <div>
          <h1 className="display-md">{person.name || person.username}</h1>
          <span className="muted">@{person.username}</span>
        </div>
      </div>
      {rel === "friend" ? (
        <>
          <dl className="post-stats wide">
            <div><dt>This week</dt><dd>{list.filter((w) => w.startedAt >= start).length}</dd></div>
            <div><dt>Workouts</dt><dd>{list.length}</dd></div>
            <div><dt>Volume this week</dt><dd>{fmtNum(list.filter((w) => w.startedAt >= start).reduce((n, w) => n + workoutVolume(w, unit), 0))} {unit}</dd></div>
          </dl>
          <h2 className="list-title">Workouts</h2>
          {rows === null ? <p className="muted small">Loading…</p> : list.length ? (
            <ul className="fw-list">
              {list.map((w) => (
                <li key={w.id}><button onClick={() => nav.friendWorkout(id, w.id)}>
                  <span><b>{w.title}</b><span className="muted small">{ago(w.startedAt)}, {fmtDuration(workoutMs(w))}, {fmtNum(workoutVolume(w, unit))} {unit}</span></span>
                  {w.grade != null && <span className="fw-grade accent-text">{letterFor(w.grade)}</span>}
                  <IconNext size={18} className="chev" />
                </button></li>
              ))}
            </ul>
          ) : <p className="muted small">No shared workouts yet.</p>}
          <button className="text-btn danger remove-friend" onClick={remove}>Remove friend</button>
        </>
      ) : (
        <>
          <p className="muted">{rel === "incoming" ? `${person.name || person.username} wants to be friends.` : "Workouts are only shown to friends."}</p>
          <FriendButton id={id} />
        </>
      )}
    </Screen>
  );
}

// ---------- A friend's workout ----------
export function FriendWorkoutScreen({ owner, id, onBack, nav }) {
  const social = useSocial();
  const [row, setRow] = useState(() => social.workouts.find((r) => r.user_id === owner && r.id === id) || undefined);
  const [person, setPerson] = useState(() => social.friends.find((p) => p.id === owner) || null);
  useEffect(() => { if (row === undefined) getWorkout(owner, id).then((r) => setRow(r || null)); }, [owner, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!person) getProfile(owner).then(setPerson); }, [owner]); // eslint-disable-line react-hooks/exhaustive-deps
  if (row === undefined) return <Screen title="" onBack={onBack}><p className="muted pad">Loading…</p></Screen>;
  const w = row ? fromRow(row) : null;
  const history = social.workouts.filter((r) => r.user_id === owner).map(fromRow);
  return <WorkoutDetail remote={{ w, history: w && !history.some((x) => x.id === w.id) ? [w, ...history] : history, owner: person || { name: "Friend" } }} onBack={onBack} nav={nav} />;
}
