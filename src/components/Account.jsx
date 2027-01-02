import { ask } from "./Ask.jsx";
import { useEffect, useState } from "react";
import { IconNext } from "./icons.jsx";
import { useAccount, signInWithGoogle, signOut, deleteAccount } from "../lib/account.js";
import { IS_DEMO, updateProfile, useStore } from "../lib/store.js";
import { accountAge, birthdayOf } from "../lib/age.js";
import { blockedPeople, unblockPerson } from "../lib/social.js";
import Birthday from "./Birthday.jsx";
import { Avatar } from "./Cover.jsx";
import Sheet from "./Sheet.jsx";
import { haptic } from "../lib/haptics.js";
import { IN_APP } from "../lib/native.js";

// Every way into an account goes through here. If we don't know how old you are yet, it asks first, the same way for
// everyone. Under 13 the app works on the phone without an account.
export function SignInButton({ className, children, after }) {
  const profile = useStore((s) => s.profile), [busy, setBusy] = useState(false), [born, setBorn] = useState(null), [young, sorry] = useState(false);
  const open = async () => { setBusy(true); const done = await signInWithGoogle(); setBusy(false); if (done) after?.(); };
  const start = () => { haptic(); const age = accountAge(profile); if (age === "ok") open(); else if (age === "young") sorry(true); else setBorn({}); };
  const next = () => {
    haptic();
    const birthday = birthdayOf(born);
    updateProfile({ birthday });
    setBorn(null);
    if (accountAge({ ...profile, birthday }) === "ok") open(); else sorry(true);
  };
  return <>
    <button className={className} disabled={busy} onClick={start}>{busy ? "Opening Google…" : children}</button>
    {born && <Sheet title="When were you born?" onClose={() => setBorn(null)} foot={<button className="btn accent wide" disabled={!birthdayOf(born)} onClick={next}>Continue</button>}>
      <Birthday value={born} change={setBorn} /><p className="sheet-line">Stays on your phone.</p></Sheet>}
    {young && <Sheet title="Accounts are for ages 13 and up" onClose={() => sorry(false)} foot={<button className="btn accent wide" onClick={() => sorry(false)}>OK</button>}>
      <p className="sheet-line">Everything else in Spotter works on this phone without one.</p></Sheet>}
  </>;
}
export const GoogleButton = ({ label = "Continue with Google", after }) => <SignInButton className="btn google wide" after={after}>{label}</SignInButton>;

// The Account part of Settings.
export function AccountSettings({ onSignInPage }) {
  const { ready, user, syncing, note } = useAccount();
  const [busy, setBusy] = useState(""), [blocked, seeBlocked] = useState(false);
  // For Jordan while he's testing: a way back to the first page without signing out. Take it out with "Skip for now".
  const again = (IN_APP || IS_DEMO) && <button className="set-row blocked-row" onClick={() => { haptic(); onSignInPage(); }}><span>Sign-in page</span><IconNext size={20} /></button>;
  if (IS_DEMO) return <div className="set-group pad-in"><p className="muted small">Accounts are off in the demo.</p>{again}</div>;
  if (!ready) return null;
  if (!user) {
    return (
      <div className="set-group pad-in">
        <GoogleButton />
        {note && <p className="small err-text">{note}</p>}
        {again}
      </div>
    );
  }
  const remove = async () => {
    if (!await ask({ title: "Delete your account?", body: "Your profile, friends and the workouts saved in your account are deleted for good. Workouts on this phone stay on this phone.", yes: "Delete account" })) return;
    setBusy("Deleting…");
    const err = await deleteAccount();
    setBusy(err || "");
  };
  return (
    <div className="set-group pad-in">
      <div className="storage-head"><b>Signed in with Google</b><span>{syncing ? "Saving…" : "Saved"}</span></div>
      <p className="muted small">{user.email}</p>
      {note && <p className="small err-text">{note}</p>}
      <div className="two-btns">
        <button className="btn panel" onClick={async () => { haptic(); await signOut(); onSignInPage(); }}>Sign out</button>
        <button className="btn panel danger" onClick={remove}>Delete account</button>
      </div>
      {busy && <p className="small accent-text">{busy}</p>}
      <button className="set-row blocked-row" onClick={() => { haptic(); seeBlocked(true); }}><span>Blocked people</span><IconNext size={20} /></button>
      {blocked && <Blocked onClose={() => seeBlocked(false)} />}
      {again}
    </div>
  );
}

function Blocked({ onClose }) {
  const [list, set] = useState(undefined), [note, say] = useState("");
  useEffect(() => { blockedPeople().then(set); }, []);
  const undo = async (p) => { haptic(); const problem = await unblockPerson(p.id); say(problem || ""); if (!problem) set(list.filter((x) => x.id !== p.id)); };
  return <Sheet title="Blocked people" onClose={onClose}>
    {note && <p className="small err-text" role="alert">{note}</p>}
    {list?.length ? <ul className="people">{list.map((p) => <li key={p.id} className="person-row"><span className="person-main"><Avatar name={p.name || p.username} photo={p.avatar} size={44} /><span><b>{p.name || p.username}</b><span className="muted small">@{p.username}</span></span></span>
      <button className="btn small panel" onClick={() => undo(p)}>Unblock</button></li>)}</ul>
      : <p className="sheet-line">{list === undefined ? "Loading…" : list === null ? "Couldn’t load this. Check your connection." : "Nobody"}</p>}
  </Sheet>;
}
