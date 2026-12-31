// Edit profile. The first half is what friends can see; the second half is private and never leaves the phone.
import { useEffect, useRef, useState } from "react";
import { useStore, updateProfile } from "../lib/store.js";
import { saveProfile } from "../lib/account.js";
import { metricsOf, parseMetrics, switchUnits } from "../lib/stats.js";
import { findExercise, fullName } from "../data/exercises.js";
import { haptic } from "../lib/haptics.js";
import { Avatar, AVATAR_COLORS } from "./Cover.jsx";
import ExercisePicker from "./ExercisePicker.jsx";
import Thumb from "./Thumb.jsx";
import { IconCheck, IconCamera, IconNext } from "./icons.jsx";
import { Screen } from "./Sheet.jsx";

export const STYLES = ["Bodybuilding", "Powerlifting", "Strength", "Calisthenics", "Running", "Sports", "Yoga", "Just starting"];
const LIMIT = 120;
// Only plain web addresses are allowed as a link, so a saved profile can never run code when tapped.
export function safeLink(text) {
  const raw = (text || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : "https://" + raw);
    return ["https:", "http:"].includes(url.protocol) && url.hostname.includes(".") && !url.username ? url.href : null;
  } catch { return null; }
}

export default function EditProfile({ onClose, at }) {
  const { profile, customExercises } = useStore();
  const [f, setF] = useState({ name: "", username: "", photo: "", bio: "", link: "", gym: "", since: "", styles: [], favorite: "", color: "violet", birthday: "", ...profile });
  const [metrics, setMetrics] = useState(() => metricsOf({ ...profile, birthday: "" }));
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const privateRef = useRef(null);
  useEffect(() => { if (at === "private") privateRef.current?.scrollIntoView({ block: "start" }); }, [at]);
  const set = (key) => (value) => setF((x) => ({ ...x, [key]: value }));
  const okName = /^[a-z0-9._]{3,20}$/.test(f.username) || f.username === "";
  const link = safeLink(f.link), { errors } = parseMetrics(metrics);
  const ok = okName && f.name.trim() && link !== null && !Object.keys(errors).length;
  const favorite = f.favorite && findExercise(f.favorite, customExercises);
  const us = metrics.units === "us", year = new Date().getFullYear();

  const save = async () => {
    setSaving(true);
    const { name, username, photo, ...rest } = f, mine = { ...metrics };
    updateProfile({
      bio: rest.bio.trim(), link: link || "", gym: rest.gym.trim(), since: rest.since, styles: rest.styles, favorite: rest.favorite, color: rest.color, birthday: rest.birthday,
      metrics: mine, ...(profile.coach ? { coach: { ...profile.coach, metrics: metricsOf({ metrics: mine, birthday: rest.birthday }) } } : {}),
    });
    const problem = await saveProfile({ name: name.trim(), username, photo });
    setSaving(false);
    if (problem) { setErr(problem); return; }
    haptic("success");
    onClose();
  };

  const pick = async (file) => {
    if (!file) return;
    try {
      // Shrink to a 256 px square so it stays tiny on the phone.
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height);
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
      set("photo")(c.toDataURL("image/jpeg", 0.85));
      setErr("");
    } catch { setErr("That photo couldn't be opened. Try a different one."); }
  };
  const number = (key, label, whole) => <label className="line"><span>{label}</span>
    <input inputMode={whole ? "numeric" : "decimal"} autoComplete="off" placeholder="Add" value={metrics[key] ?? ""} aria-invalid={!!errors[key]} onChange={(e) => setMetrics({ ...metrics, [key]: e.target.value })} />
    {errors[key] && <small role="alert">{errors[key]}</small>}</label>;

  return (
    <Screen title="Edit profile" className="edit-profile" onBack={onClose}
      right={<button className="text-btn" disabled={!ok || saving} onClick={save}>{saving ? "Saving" : "Save"}</button>}>
      <div className="edit-photo">
        <label aria-label={f.photo ? "Change photo" : "Add photo"}><Avatar name={f.name || "?"} photo={f.photo} color={f.color} size={116} /><i><IconCamera size={22} /></i>
          <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} /></label>
        {f.photo ? <button className="text-btn danger" onClick={() => set("photo")("")}>Remove photo</button>
          : <div className="swatches" role="radiogroup" aria-label="Color">{AVATAR_COLORS.map((c) =>
            <button key={c} role="radio" aria-checked={f.color === c} aria-label={c} className={"av-" + c} onClick={() => { haptic(); set("color")(c); }}>{f.color === c && <IconCheck size={18} />}</button>)}</div>}
      </div>
      {err && <p className="err-text" role="alert">{err}</p>}

      <h2 className="list-title">Your profile</h2>
      <div className="lines">
        <label className="line"><span>Name</span><input value={f.name} onChange={(e) => set("name")(e.target.value.slice(0, 40))} placeholder="Your name" /></label>
        <label className="line"><span>Username</span><input value={f.username} onChange={(e) => set("username")(e.target.value.toLowerCase().replace(/\s/g, "").slice(0, 20))} placeholder="jordan.lifts" autoCapitalize="none" autoCorrect="off" />
          {!okName && <small role="alert">3 to 20 letters, numbers, dots or underscores</small>}</label>
        <label className="line tall"><span>Bio</span><textarea rows={2} value={f.bio} maxLength={LIMIT} onChange={(e) => set("bio")(e.target.value.replace(/\n/g, " "))} placeholder="Say something about you" />
          {f.bio.length > LIMIT - 30 && <small>{LIMIT - f.bio.length} left</small>}</label>
        <label className="line"><span>Link</span><input value={f.link} onChange={(e) => set("link")(e.target.value.slice(0, 200))} placeholder="example.com" inputMode="url" autoCapitalize="none" autoCorrect="off" />
          {link === null && <small role="alert">Enter a web address</small>}</label>
      </div>

      <h2 className="list-title">Your training</h2>
      <div className="lines">
        <label className="line"><span>Gym</span><input value={f.gym} onChange={(e) => set("gym")(e.target.value.slice(0, 40))} placeholder="Where you train" /></label>
        <label className="line"><span>Training since</span><select value={f.since} onChange={(e) => set("since")(e.target.value)}><option value="">Add</option>{Array.from({ length: 40 }, (_, i) => <option key={i}>{year - i}</option>)}</select></label>
        <button className="line" onClick={() => setPicking(true)}><span>Favorite lift</span>{favorite ? <b>{fullName(favorite)}</b> : <em>Add</em>}{favorite ? <Thumb e={favorite} size={36} /> : <IconNext size={20} />}</button>
      </div>
      <div className="style-chips" role="group" aria-label="Training style">{STYLES.map((s) => { const on = f.styles.includes(s); return (
        <button key={s} aria-pressed={on} onClick={() => { haptic(); set("styles")(on ? f.styles.filter((x) => x !== s) : [...f.styles, s].slice(-3)); }}>{s}</button>); })}</div>

      <h2 className="list-title" ref={privateRef}>Only you can see this</h2>
      <div className="lines">
        <label className="line"><span>Birthday</span><input type="date" value={f.birthday} min="1920-01-01" max={new Date().toISOString().slice(0, 10)} onChange={(e) => set("birthday")(e.target.value)} /></label>
        <label className="line"><span>Sex</span><select value={metrics.gender || ""} onChange={(e) => setMetrics({ ...metrics, gender: e.target.value })}>
          <option value="">Add</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
        {number("weight", us ? "Weight (lb)" : "Weight (kg)")}
        {us ? <>{number("feet", "Height (ft)", true)}{number("inches", "Height (in)")}</> : number("height", "Height (cm)")}
      </div>
      <div className="mini-seg units" role="group" aria-label="Units">{[["us", "lb and ft"], ["metric", "kg and cm"]].map(([id, label]) =>
        <button key={id} aria-pressed={metrics.units === id} disabled={!!Object.keys(errors).length} onClick={() => setMetrics(switchUnits(metrics, id))}>{label}</button>)}</div>
      {picking && <ExercisePicker title="Favorite lift" single onClose={() => setPicking(false)} onPick={([id]) => { set("favorite")(id); setPicking(false); }} />}
    </Screen>
  );
}
