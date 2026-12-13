import { useEffect, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { useStore, updateProfile, getState, setTimelapse } from "../lib/store.js";
import { keepCoverOnly, thinTimelapse } from "../lib/frames.js";
import { fmtClock } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck } from "../components/icons.jsx";

const mb = (b) => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(0, Math.round(b / 1e6))} MB`);
const tlBytes = (w) => w.timelapse?.bytes ?? (w.timelapse?.frames || 0) * 70e3;

// How the app works: units, goals, timers, camera, screen, feedback, storage and your data.
export default function Settings({ onBack }) {
  const { profile, workouts } = useStore();
  const [est, setEst] = useState(null);
  const [persisted, setPersisted] = useState(null);
  const [busy, setBusy] = useState("");

  const refresh = () => {
    navigator.storage?.estimate?.().then(setEst).catch(() => {});
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
  };
  useEffect(refresh, []);

  const filmed = workouts.filter((w) => w.timelapse?.frames > 0);
  const used = filmed.reduce((n, w) => n + tlBytes(w), 0);
  const old = (days) => filmed.filter((w) => w.startedAt < Date.now() - days * 864e5);

  const shrink = async () => {
    const list = old(30).filter((w) => w.timelapse.frames > 180);
    if (!list.length) { setBusy("Nothing to shrink: timelapses older than 30 days are already short."); return; }
    if (!confirm(`Shrink ${list.length} timelapse${list.length === 1 ? "" : "s"} older than 30 days to about 6 seconds each? Videos you already saved to Photos aren't affected.`)) return;
    setBusy("Shrinking…");
    for (const w of list) {
      let t = { ...w.timelapse };
      while (t.frames > 180) { const r = await thinTimelapse(w.id, t.chunks); t = { ...t, ...r, step: (t.step || 0) + 1 }; }
      setTimelapse(w.id, t);
    }
    setBusy("Done."); refresh();
  };
  const clear = async () => {
    const list = old(90);
    if (!list.length) { setBusy("No timelapses older than 90 days."); return; }
    if (!confirm(`Delete the photos of ${list.length} timelapse${list.length === 1 ? "" : "s"} older than 90 days? Each workout keeps one cover photo. This can't be undone.`)) return;
    setBusy("Removing…");
    for (const w of list) setTimelapse(w.id, await keepCoverOnly(w.id, w.timelapse.chunks));
    setBusy("Done."); refresh();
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
      <h2 className="list-title">Workouts</h2>
      <div className="set-group">
        <Choice label="Units" value={profile.unit} options={[["lb", "Pounds (lb)"], ["kg", "Kilograms (kg)"]]} onPick={(v) => updateProfile({ unit: v })} />
        <Choice label="Weekly goal" value={profile.weekGoal} options={[1, 2, 3, 4, 5, 6, 7].map((n) => [n, `${n} workout${n === 1 ? "" : "s"}`])} onPick={(v) => updateProfile({ weekGoal: +v })} />
        <button className="set-row" role="switch" aria-checked={profile.suggestRest !== false} onClick={() => { haptic(); updateProfile({ suggestRest: profile.suggestRest === false }); }}>
          <span>Suggested rest times<small>Each exercise starts with a research-based rest: about 3 min for heavy squats, 1:15 for curls.</small></span>
          <span className={"switch" + (profile.suggestRest !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
        {profile.suggestRest === false && <Choice label="Rest timer" value={profile.restSec} options={[0, 60, 90, 120, 150, 180, 240].map((s) => [s, s ? fmtClock(s * 1000) : "Off"])} onPick={(v) => updateProfile({ restSec: +v })} />}
        {Object.keys(profile.restByEx || {}).length > 0 && (
          <button className="set-row" onClick={() => { haptic(); updateProfile({ restByEx: {} }); }}>
            <span>Reset my rest times<small>You've changed the rest on {Object.keys(profile.restByEx).length} exercise{Object.keys(profile.restByEx).length === 1 ? "" : "s"}. Go back to the suggestions.</small></span>
          </button>
        )}
      </div>

      <h2 className="list-title">Camera and screen</h2>
      <div className="set-group">
        <Choice label="Timelapse pace" value={profile.tlMode} options={[["auto", "Auto (like iPhone)"], [1, "1 photo a second"], [2, "Every 2 seconds"], [5, "Every 5 seconds"]]} onPick={(v) => updateProfile({ tlMode: v === "auto" ? "auto" : +v })} />
        <Choice label="Dim the screen after" value={profile.dimSec ?? 10} options={[[0, "Never"], [10, "10 seconds"], [20, "20 seconds"], [30, "30 seconds"], [60, "1 minute"]]} onPick={(v) => updateProfile({ dimSec: +v })} />
        <button className="set-row" role="switch" aria-checked={profile.haptics !== false} onClick={() => { updateProfile({ haptics: profile.haptics === false }); haptic(); }}>
          <span>Haptics and sounds<small>Taps you can feel, and a chime when rest is over.</small></span>
          <span className={"switch" + (profile.haptics !== false ? " on" : "")} aria-hidden="true"><i /></span>
        </button>
      </div>
      <p className="muted small set-note">Auto films 2 photos a second, then halves the pace each time it reaches 720 photos, like the iPhone's Time-Lapse. Any workout ends up as a 12 to 24 second video, and one timelapse never takes more than about 50 MB.</p>

      <h2 className="list-title">Storage</h2>
      <div className="set-group pad-in">
        <div className="storage-head"><b>Timelapses</b><span>{mb(used)} in {filmed.length} workout{filmed.length === 1 ? "" : "s"}</span></div>
        {est?.quota > 0 && <>
          <div className="storage-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (100 * est.usage) / est.quota)}%` }} /></div>
          <p className="muted small">Spotter uses {mb(est.usage)} of the {mb(est.quota)} this browser allows.</p>
        </>}
        <p className="muted small">{persisted ? <><IconCheck size={14} /> Protected: the browser won't clear these photos to save space.</> : "Start filming once to ask the browser to keep these photos when space runs low."}</p>
        <div className="two-btns">
          <button className="btn panel" onClick={shrink}>Shrink old</button>
          <button className="btn panel danger" onClick={clear}>Clear old</button>
        </div>
        {busy && <p className="small accent-text">{busy}</p>}
        <p className="muted small">Shrink keeps timelapses older than 30 days as short 6 second versions. Remove deletes photos older than 90 days and keeps one cover per workout. Save videos you love to Photos first.</p>
      </div>

      <h2 className="list-title">Your data</h2>
      <div className="set-group pad-in">
        <button className="btn panel wide" onClick={exportData}>Export my workouts</button>
        <p className="muted small">Everything is saved on this phone until accounts are added. Export now and then as a backup.</p>
      </div>

      <p className="muted small about">Spotter 0.7. Exercise list adapted from free-exercise-db (public domain). No ads, no tracking.</p>
    </Screen>
  );
}

function exportData() {
  const { workouts, routines, customExercises, profile } = getState();
  const { photo, ...rest } = profile;
  const blob = new Blob([JSON.stringify({ app: "spotter", exportedAt: new Date().toISOString(), profile: rest, workouts, routines, customExercises }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spotter-workouts-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
