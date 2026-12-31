import { ask } from "./Ask.jsx";
import { useState } from "react";
import { useAccount, signInWithGoogle, signOut, deleteAccount } from "../lib/account.js";
import { IS_DEMO } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";

export function GoogleButton({ label = "Continue with Google" }) {
  const [busy, setBusy] = useState(false);
  return (
    <button className="btn google wide" disabled={busy} onClick={async () => { haptic(); setBusy(true); await signInWithGoogle(); setBusy(false); }}>
      {busy ? "Opening Google…" : label}
    </button>
  );
}

// The Account part of Settings.
export function AccountSettings() {
  const { ready, user, syncing, note } = useAccount();
  const [busy, setBusy] = useState("");
  if (IS_DEMO) return <p className="muted small set-note">Accounts are off in the demo.</p>;
  if (!ready) return null;
  if (!user) {
    return (
      <div className="set-group pad-in">
        <GoogleButton />
        {note && <p className="small err-text">{note}</p>}
      </div>
    );
  }
  const remove = async () => {
    if (!await ask({ title: "Delete your account?", body: "Your profile, friends and the workouts saved in your account are deleted for good. Workouts on this phone stay on this phone.", yes: "Delete account" })) return;
    setBusy("Deleting…");
    const err = await deleteAccount();
    setBusy(err ? "Couldn't delete your account. Try again later." : "");
  };
  return (
    <div className="set-group pad-in">
      <div className="storage-head"><b>Signed in with Google</b><span>{syncing ? "Saving…" : "Saved"}</span></div>
      <p className="muted small">{user.email}</p>
      {note && <p className="small err-text">{note}</p>}
      <div className="two-btns">
        <button className="btn panel" onClick={() => { haptic(); signOut(); }}>Sign out</button>
        <button className="btn panel danger" onClick={remove}>Delete account</button>
      </div>
      {busy && <p className="small accent-text">{busy}</p>}
    </div>
  );
}
