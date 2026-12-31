import { useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { useStore, updateProfile, getState, setTimelapse } from "../lib/store.js";
import { keepCoverOnly } from "../lib/frames.js";
import { fmtClock } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import EditProfile from "../components/EditProfile.jsx";
import { Avatar } from "../components/Cover.jsx";
import Art from "../components/Art.jsx";
import { IconBell, IconBody, IconCalendar, IconClipboard, IconDim, IconDumbbell, IconGauge, IconMedal, IconNext, IconShare, IconTimer } from "../components/icons.jsx";
import { Setup } from "../components/DailyCoach.jsx";
import { AccountSettings } from "../components/Account.jsx";

const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`);
const tlBytes = (w) => w.timelapse?.bytes ?? (w.timelapse?.frames || 0) * 70e3;

// How the app works: units, goals, timers, camera, screen, feedback, storage and your data.
export default function Settings({ onBack }) {
  const { profile, workouts } = useStore();
  const [editing, setEditing] = useState(false);
  const [training, setTraining] = useState(false);
  const [alerts, setAlerts] = useState("");
  const [busy, setBusy] = useState("");

  const filmed = workouts.filter((w) => w.timelapse?.frames > 0);
  const used = filmed.reduce((n, w) => n + tlBytes(w), 0);
  const old = (days) => filmed.filter((w) => w.startedAt < Date.now() - days * 864e5);

  const clear = async () => {
    const list = old(90).filter((w) => w.timelapse.video || w.timelapse.frames > 1);
    if (!list.length) { setBusy("No timelapses older than 90 days."); return; }
    if (!confirm(`Delete ${list.length} timelapse${list.length === 1 ? "" : "s"} older than 90 days? Each workout keeps one cover picture. Videos you already saved to Photos aren't affected. This can't be undone.`)) return;
    setBusy("Removing…");
    for (const w of list) setTimelapse(w.id, await keepCoverOnly(w.id, w.timelapse.chunks));
    setBusy("Done.");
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
        <Choice icon={IconCalendar} label="Weekly goal" value={profile.weekGoal} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, `${n} workout${n === 1 ? "" : "s"}`])} onPick={(v) => updateProfile({ weekGoal: +v })} />
        <button className="set-row" role="switch" aria-checked={profile.suggestRest !== false} onClick={() => { haptic(); updateProfile({ suggestRest: profile.suggestRest === false }); }}>
          <IconTimer size={22} /><span>Suggest rest times</span>
          <span className={"switch" + (profile.suggestRest !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
        {profile.suggestRest === false && <Choice icon={IconTimer} label="Rest timer" value={profile.restSec} options={[0, 60, 90, 120, 150, 180, 240].map((s) => [s, s ? fmtClock(s * 1000) : "Off"])} onPick={(v) => updateProfile({ restSec: +v })} />}
        {Object.keys(profile.restByEx || {}).length > 0 && (
          <button className="set-row" onClick={() => { haptic(); updateProfile({ restByEx: {} }); }}>
            <IconTimer size={22} /><span>Reset my rest times</span>
          </button>
        )}
      </div>

      <h2 className="list-title">Notifications</h2>
      <div className="set-group">
        <button className="set-row" role="switch" aria-checked={!!profile.restAlerts} onClick={async () => {
          setAlerts("");
          if (profile.restAlerts) return updateProfile({ restAlerts: false });
          try {
            if (!("Notification" in window) || !Notification.requestPermission) throw Error();
            if (await Notification.requestPermission() === "granted") updateProfile({ restAlerts: true });
            else setAlerts("Allow notifications in your browser settings to use alerts.");
          } catch { setAlerts("Browser alerts unavailable. In-app alerts still work."); }
        }}>
          <IconBell size={22} /><span>Rest timer alerts</span>
          <span className={"switch" + (profile.restAlerts ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
        {alerts && <p className="small pad" role="status">{alerts}</p>}
        <button className="set-row" role="switch" aria-checked={profile.recordAlerts !== false}
          onClick={() => updateProfile({ recordAlerts: profile.recordAlerts === false })}>
          <IconMedal size={22} /><span>New record badge</span>
          <span className={"switch" + (profile.recordAlerts !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      </div>
      <h2 className="list-title">Camera and screen</h2>
      <div className="set-group">
        <Choice icon={IconDim} label="Dim while resting" value={profile.dimSec ?? 10} options={[[0, "Never"], [10, "10 seconds"], [20, "20 seconds"], [30, "30 seconds"], [60, "1 minute"]]} onPick={(v) => updateProfile({ dimSec: +v })} />
        <button className="set-row" role="switch" aria-checked={profile.haptics !== false} onClick={() => { updateProfile({ haptics: profile.haptics === false }); haptic(); }}>
          <IconGauge size={22} /><span>Vibration and sounds</span>
          <span className={"switch" + (profile.haptics !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      </div>

      <h2 className="list-title">Storage</h2>
      <div className="set-group pad-in">
        <div className="storage-head"><b>Timelapses</b><span>{mb(used)} in {filmed.length} workout{filmed.length === 1 ? "" : "s"}</span></div>
        <button className="btn panel danger wide" onClick={clear}>Delete old timelapses</button>
        {busy && <p className="small accent-text">{busy}</p>}
      </div>

      <h2 className="list-title">Your data</h2>
      <div className="set-group pad-in">
        <button className="btn panel wide" onClick={exportData}>Export my workouts</button>
      </div>

      <p className="about"><a href="privacy.html">Privacy and credits</a></p>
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

function exportData() {
  const { workouts, routines, customExercises, goals, profile } = getState();
  const { photo, coach, metrics, birthday, ...rest } = profile; // Keep private answers out of exports.
  const blob = new Blob([JSON.stringify({ app: "spotter", exportedAt: new Date().toISOString(), profile: rest, workouts, routines, customExercises, goals }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spotter-workouts-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
