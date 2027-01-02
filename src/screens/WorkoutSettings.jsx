// How the live workout behaves. Opened from Settings and from inside a workout, so it's the same everywhere.
import { useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import Art from "../components/Art.jsx";
import { useStore, updateProfile } from "../lib/store.js";
import { fmtClock } from "../lib/stats.js";
import { haptic, chime, SOUNDS } from "../lib/haptics.js";
import { DIM_TIMES, dimValue } from "../lib/dim.js";
import { IN_APP, ask } from "../lib/native.js";
import { useHeart, connectHeart, disconnectHeart } from "../lib/heart.js";

const RESTS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 300];

export default function WorkoutSettings({ onBack }) {
  const profile = useStore((s) => s.profile), heart = useHeart();
  const [note, say] = useState({});
  const set = (patch) => { haptic(); updateProfile(patch); };
  const pick = (art, color, label, value, options, onPick) => <label className="opt-row"><Art name={art} color={color} size={30} /><span>{label}</span>
    <select value={value} onChange={(e) => onPick(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  const toggle = (art, color, label, key, standard = true) => { const on = (profile[key] ?? standard) !== false; return (
    <button className="opt-row" role="switch" aria-checked={on} onClick={() => set({ [key]: !on })}><Art name={art} color={color} size={30} /><span>{label}</span><i className={"switch" + (on ? " on" : "")} aria-hidden="true"><i /></i></button>); };
  const alerts = async () => {
    haptic(); say({});
    if (profile.restAlerts) return updateProfile({ restAlerts: false });
    if (IN_APP) { if (await ask("alerts")) updateProfile({ restAlerts: true }); else say({ alerts: "Turn on notifications for Spotter in your iPhone’s Settings first." }); return; }
    try {
      if (!("Notification" in window) || !Notification.requestPermission) throw Error();
      if (await Notification.requestPermission() === "granted") updateProfile({ restAlerts: true });
      else say({ alerts: "Allow notifications in your browser settings first." });
    } catch { say({ alerts: "This browser can’t show alerts. You’ll still hear the timer." }); }
  };
  const sensor = async () => { haptic(); say({}); if (heart.status !== "off") return disconnectHeart(); const problem = await connectHeart(); if (problem) say({ heart: problem }); };
  const rest = profile.suggestRest === false ? String(profile.restSec) : "auto";

  return (
    <Screen title="Workout settings" className="workout-settings" onBack={onBack}>
      <h2>Rest timer</h2>
      <div className="opts">
        {pick("clock", "orange", "Default rest", rest, [["auto", "Suggested"], ...RESTS.map((s) => [s, s ? fmtClock(s * 1000) : "Off"])], (v) => set(v === "auto" ? { suggestRest: true } : { suggestRest: false, restSec: +v }))}
        {Object.keys(profile.restByEx || {}).length > 0 && <button className="opt-row" onClick={() => set({ restByEx: {} })}><Art name="clock" color="grey" size={30} /><span>Reset rests I changed</span></button>}
        {pick("bell", "yellow", "Sound", profile.sound || "chime", Object.entries(SOUNDS).map(([id, x]) => [id, x.label]), (v) => { updateProfile({ sound: v }); chime(); })}
        {toggle("phone", "blue", "Vibration", "haptics")}
        {toggle("bolt", "yellow", "Flash the last 5 seconds", "restFlash")}
        <button className="opt-row" role="switch" aria-checked={!!profile.restAlerts} onClick={alerts}><Art name="bell" color="red" size={30} /><span>Notify me when rest ends</span><i className={"switch" + (profile.restAlerts ? " on" : "")} aria-hidden="true"><i /></i></button>
        {note.alerts && <p role="status">{note.alerts}</p>}
      </div>
      <h2>Logging sets</h2>
      <div className="opts">
        {pick("calendar", "green", "Previous values", profile.prevFrom || "any", [["any", "Any workout"], ["routine", "Same routine"]], (v) => set({ prevFrom: v }))}
        {toggle("chart", "violet", "Track effort (RPE)", "rpe", false)}
        {toggle("dumbbell", "blue", "Plate calculator", "plates")}
        {toggle("clock", "teal", "Stopwatch on timed sets", "stopwatch")}
        {toggle("band", "pink", "Scroll through supersets", "supersetScroll")}
      </div>
      <h2>Warm-up</h2>
      <div className="opts">
        {toggle("flame", "orange", "Suggest a warm-up", "warmUp")}
        {toggle("bolt", "yellow", "Add warm-up sets", "warmUpSets", false)}
      </div>
      <h2>During the workout</h2>
      <div className="opts">
        {toggle("medal", "yellow", "Celebrate new records", "livePr")}
        {toggle("dumbbell", "orange", "Tips after a tough set", "nudges")}
        {toggle("sun", "yellow", "Keep the screen on", "keepAwake")}
        {pick("moon", "violet", "Dim the screen after", dimValue(profile), DIM_TIMES, (v) => set({ dimSec: +v }))}
      </div>
      <h2>Sensors</h2>
      <div className="opts">
        <button className="opt-row" onClick={sensor}><Art name="heart" color="red" size={30} /><span>Heart rate</span><em>{heart.status === "on" ? (heart.bpm ? `${heart.bpm} bpm` : "Connected") : heart.status === "connecting" ? "Connecting" : "Connect"}</em></button>
        {note.heart && <p role="status">{note.heart}</p>}
        {heart.status === "on" && <p>{heart.name}. Tap to disconnect.</p>}
      </div>
    </Screen>
  );
}
