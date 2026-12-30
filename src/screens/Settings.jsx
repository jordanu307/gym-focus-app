import { useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { useStore, updateProfile, getState, setTimelapse } from "../lib/store.js";
import { keepCoverOnly } from "../lib/frames.js";
import { fmtClock } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { IconNext } from "../components/icons.jsx";
import { Setup } from "../components/DailyCoach.jsx";
import { AccountSettings } from "../components/Account.jsx";

const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`);
const tlBytes = (w) => w.timelapse?.bytes ?? (w.timelapse?.frames || 0) * 70e3;

// How the app works: units, goals, timers, camera, screen, feedback, storage and your data.
export default function Settings({ onBack }) {
  const { profile, workouts } = useStore();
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

  const Choice = ({ label, value, options, onPick }) => (
    <label className="set-row">
      <span>{label}</span>
      <select value={value} onChange={(e) => { haptic(); onPick(e.target.value); }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );

  return (
    <Screen title="Settings" onBack={onBack}>
      <h2 className="list-title">Account</h2>
      <AccountSettings />

      <h2 className="list-title">Workouts</h2>
      <div className="set-group">
        <button className="set-row" onClick={() => setTraining(true)}>Training plan <IconNext size={20} /></button>
        {training && <Setup settings profile={profile} close={() => setTraining(false)} review={() => setTraining(false)} />}
        <Choice label="Units" value={profile.unit} options={[["lb", "Pounds (lb)"], ["kg", "Kilograms (kg)"]]} onPick={(v) => updateProfile({ unit: v })} />
        <Choice label="Weekly goal" value={profile.weekGoal} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, `${n} workout${n === 1 ? "" : "s"}`])} onPick={(v) => updateProfile({ weekGoal: +v })} />
        <button className="set-row" role="switch" aria-checked={profile.suggestRest !== false} onClick={() => { haptic(); updateProfile({ suggestRest: profile.suggestRest === false }); }}>
          <span>Suggest rest times</span>
          <span className={"switch" + (profile.suggestRest !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
        {profile.suggestRest === false && <Choice label="Rest timer" value={profile.restSec} options={[0, 60, 90, 120, 150, 180, 240].map((s) => [s, s ? fmtClock(s * 1000) : "Off"])} onPick={(v) => updateProfile({ restSec: +v })} />}
        {Object.keys(profile.restByEx || {}).length > 0 && (
          <button className="set-row" onClick={() => { haptic(); updateProfile({ restByEx: {} }); }}>
            <span>Reset my rest times</span>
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
          <span>Rest timer alerts</span>
          <span className={"switch" + (profile.restAlerts ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
        {alerts && <p className="small pad" role="status">{alerts}</p>}
        <button className="set-row" role="switch" aria-checked={profile.recordAlerts !== false}
          onClick={() => updateProfile({ recordAlerts: profile.recordAlerts === false })}>
          <span>New record badge</span>
          <span className={"switch" + (profile.recordAlerts !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      </div>
      <h2 className="list-title">Camera and screen</h2>
      <div className="set-group">
        <Choice label="Dim while resting" value={profile.dimSec ?? 10} options={[[0, "Never"], [10, "10 seconds"], [20, "20 seconds"], [30, "30 seconds"], [60, "1 minute"]]} onPick={(v) => updateProfile({ dimSec: +v })} />
        <button className="set-row" role="switch" aria-checked={profile.haptics !== false} onClick={() => { updateProfile({ haptics: profile.haptics === false }); haptic(); }}>
          <span>Vibration and sounds</span>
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

function exportData() {
  const { workouts, routines, customExercises, goals, profile } = getState();
  const { photo, coach, ...rest } = profile; // Keep private training answers out of exports.
  const blob = new Blob([JSON.stringify({ app: "spotter", exportedAt: new Date().toISOString(), profile: rest, workouts, routines, customExercises, goals }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spotter-workouts-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
