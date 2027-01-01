import { ask } from "../components/Ask.jsx";
import { useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { useStore, updateProfile, setTimelapse } from "../lib/store.js";
import { keepCoverOnly } from "../lib/frames.js";
import { haptic } from "../lib/haptics.js";
import EditProfile from "../components/EditProfile.jsx";
import { Avatar } from "../components/Cover.jsx";
import Art from "../components/Art.jsx";
import { IconBody, IconCalendar, IconClipboard, IconDumbbell, IconMedal, IconNext, IconShare, IconTimer } from "../components/icons.jsx";
import WorkoutSettings from "./WorkoutSettings.jsx";
import { Setup } from "../components/DailyCoach.jsx";
import { AccountSettings } from "../components/Account.jsx";
import { eraseThisPhone, useAccount } from "../lib/account.js";
import { exportData } from "../lib/export.js";
import { offerPlan } from "../components/offerPlan.js";

const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`);
const tlBytes = (w) => w.timelapse?.bytes ?? (w.timelapse?.frames || 0) * 70e3;

// How the app works: units, goals, timers, camera, screen, feedback, storage and your data.
export default function Settings({ nav, onBack }) {
  const { profile, workouts } = useStore();
  const [editing, setEditing] = useState(false);
  const [training, setTraining] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [busy, setBusy] = useState("");

  const filmed = workouts.filter((w) => w.timelapse?.frames > 0);
  const used = filmed.reduce((n, w) => n + tlBytes(w), 0);
  const old = (days) => filmed.filter((w) => w.startedAt < Date.now() - days * 864e5);

  const clear = async () => {
    const list = old(90).filter((w) => w.timelapse.video || w.timelapse.frames > 1);
    if (!list.length) { setBusy("No timelapses older than 90 days."); return; }
    if (!await ask({ title: `Delete ${list.length} old timelapse${list.length === 1 ? "" : "s"}?`, body: "They’re older than 90 days. Each workout keeps one cover picture, and videos you saved to Photos stay. You can’t undo this.", yes: "Delete" })) return;
    setBusy("Removing…");
    for (const w of list) setTimelapse(w.id, await keepCoverOnly(w.id, w.timelapse.chunks));
    setBusy("Done.");
  };

  const { user } = useAccount();
  const erase = async () => {
    if (!await ask({ title: "Erase everything on this phone?", yes: "Erase everything",
      body: user ? "Your workouts, videos and settings are deleted from this phone and you’re signed out. Workouts saved in your account stay there. Videos and notes can’t be brought back."
        : "Your workouts, videos and settings are deleted for good. You don’t have an account, so there’s no other copy." })) return;
    await eraseThisPhone();
  };

  const Choice = ({ icon: Icon, label, value, options, onPick }) => (
    <label className="set-row">
      <Icon size={22} /><span>{label}</span>
      <select value={value} onChange={(e) => { haptic(); onPick(e.target.value); }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <Screen title="Settings" className="settings-page" onBack={onBack}>
      <button className="settings-person" onClick={() => setEditing(true)} aria-label="Edit my profile">
        <Avatar name={profile.name || "You"} photo={profile.photo} color={profile.color} size={60} />
        <span><b>{profile.name || "You"}</b>{profile.username && <small>@{profile.username}</small>}</span>
        <IconNext size={20} />
      </button>
      {editing && <EditProfile onClose={() => setEditing(false)} />}
      <InviteFriends />

      <h2 className="list-title">Account</h2>
      <AccountSettings />

      <h2 className="list-title">Look</h2>
      <div className="look-list" role="radiogroup" aria-label="Theme">{[["auto", "Auto", "phone", "blue"], ["light", "Light", "sun", "yellow"], ["dark", "Dark", "moon", "violet"]].map(([id, label, art, color]) =>
        <button key={id} role="radio" aria-checked={(profile.theme || "auto") === id} onClick={() => { haptic(); updateProfile({ theme: id }); }}><Art name={art} color={color} size={34} />{label}</button>)}</div>

      <h2 className="list-title">Workouts</h2>
      <div className="set-group">
        <button className="set-row" onClick={() => setTraining(true)}><IconBody size={22} /><span>Training plan</span><IconNext size={20} /></button>
        {training && <Setup settings profile={profile} close={() => setTraining(false)} review={() => setTraining(false)} />}
        <Choice icon={IconDumbbell} label="Units" value={profile.unit} options={[["lb", "Pounds (lb)"], ["kg", "Kilograms (kg)"]]} onPick={(v) => updateProfile({ unit: v })} />
        <Choice icon={IconCalendar} label="Weekly goal" value={profile.weekGoal} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, `${n} workout${n === 1 ? "" : "s"}`])} onPick={(v) => { updateProfile({ weekGoal: +v }); offerPlan(); }} />
        <button className="set-row" onClick={() => setTuning(true)}><IconTimer size={22} /><span>Workout settings</span><IconNext size={20} /></button>
        <button className="set-row" role="switch" aria-checked={profile.recordAlerts !== false}
          onClick={() => { haptic(); updateProfile({ recordAlerts: profile.recordAlerts === false }); }}>
          <IconMedal size={22} /><span>New record badge</span>
          <span className={"switch" + (profile.recordAlerts !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      </div>
      {tuning && <WorkoutSettings onBack={() => setTuning(false)} />}

      <h2 className="list-title">Storage</h2>
      <div className="set-group pad-in">
        <div className="storage-head"><b>Timelapses</b><span>{mb(used)} in {filmed.length} workout{filmed.length === 1 ? "" : "s"}</span></div>
        <button className="btn panel danger wide" onClick={clear}>Delete old timelapses</button>
        {busy && <p className="small accent-text">{busy}</p>}
      </div>

      <h2 className="list-title">Your data</h2>
      <div className="set-group pad-in">
        <button className="btn panel wide" onClick={exportData}>Export my workouts</button>
        <button className="btn panel danger wide" onClick={erase}>Erase this phone’s data</button>
      </div>

      <p className="about"><button onClick={nav.how}>How it works</button><a href="about.html">About</a><a href="privacy.html">Privacy and credits</a><a href="terms.html">Terms</a></p>
    </Screen>
  );
}

function InviteFriends() {
  const [message, setMessage] = useState("");
  // Share the public app, never a local preview address, profile data or auth parameters.
  const url = "https://jordanu307.github.io/gym-focus-app/";
  const send = async share => {
    setMessage("");
    try {
      if (share) await navigator.share({ title: "Spotter", url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
    } catch (err) {
      if (err.name !== "AbortError") setMessage(url);
    }
  };
  return <div className="invite-actions">
    <h2>Invite friends</h2>
    {navigator.share && <button onClick={() => send(true)}><IconShare size={20} />Share</button>}
    <button onClick={() => send(false)}><IconClipboard size={20} />Copy link</button>
    {message && <p role="status">{message}</p>}
  </div>;
}
