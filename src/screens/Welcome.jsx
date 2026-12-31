// The first thing new people see: a hello, one question per page, your plan, then an account.
// Every question can be skipped. Answers are saved on this phone when the plan is made, before any sign-in.
// Preview it with sample data at ?demo&welcome.
import { useEffect, useMemo, useRef, useState } from "react";
import Art from "../components/Art.jsx";
import Form3D from "../components/Form3D.jsx";
import { BodyMuscles } from "../components/MusclePicker.jsx";
import SpotPicker from "../components/SpotPicker.jsx";
import Thumb from "../components/Thumb.jsx";
import { GoogleButton } from "../components/Account.jsx";
import { IconArrowLeft, IconCheck, Logo } from "../components/icons.jsx";
import { signInWithGoogle, useAccount } from "../lib/account.js";
import { AIMS, BUILD } from "../lib/goals.js";
import { SPOTS, spotsIn } from "../data/spots.js";
import { stretches } from "../data/stretches.js";
import { fillCoach, planToday } from "../lib/focus.js";
import { freshCheckIn } from "../lib/checkin.js";
import { metricsOf, parseMetrics } from "../lib/stats.js";
import { MeasureWheels } from "../components/Wheel.jsx";
import { findExercise, fullName } from "../data/exercises.js";
import { rigFor } from "../form/catalog.js";
import { getState, IS_DEMO, saveSplit, updateProfile } from "../lib/store.js";
import { Equipment } from "../components/WorkoutBuilder.jsx";
import { SplitChoices } from "../components/SplitPicker.jsx";
import { findSplit } from "../data/splits.js";
import { splitRoutines } from "../lib/split.js";
import { haptic } from "../lib/haptics.js";
import "./welcome.css";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ACCOUNT_AGE = 13;
const LB = 2.2046226218; // pounds in a kilogram, exact enough that 165 lb stays 165 lb
const birthdayOf = ({ year, month, day }) => {
  if (!year || !month || !day) return "";
  const d = new Date(+year, +month - 1, +day);
  return d.getDate() === +day && d <= new Date() ? [year, String(month).padStart(2, "0"), String(day).padStart(2, "0")].join("-") : "";
};
const answered = (x) => x !== undefined && x !== "" && x !== null;

// Turns the answers into the same profile the rest of the app uses.
export function profileFrom(a, profile, workouts, find) {
  const us = a.units !== "metric", kg = a.kg, cm = a.cm, inches = cm && Math.round(cm / 2.54);
  const birthday = birthdayOf(a.born || {}) || profile.birthday || "";
  const metrics = { ...metricsOf({ ...profile, birthday: "" }), units: us ? "us" : "metric", ...(a.sex ? { gender: a.sex === "skip" ? "" : a.sex } : {}),
    ...(kg ? { weight: String(+(us ? kg * LB : kg).toFixed(1)) } : {}),
    ...(cm ? us ? { feet: String(Math.floor(inches / 12)), inches: String(inches % 12) } : { height: String(Math.round(cm)) } : {}) };
  const build = a.build || profile.build || [];
  const next = {
    ...(a.name?.trim() ? { name: a.name.trim().slice(0, 40) } : {}), ...(a.goal ? { aim: a.goal } : {}), build, spots: spotsIn(build, a.spots).map((s) => s.id),
    unit: us ? "lb" : "kg", birthday, metrics, ...(a.days ? { weekGoal: +a.days, weekMinutes: null } : {}), ...(a.minutes ? { sessionMinutes: +a.minutes } : {}),
  };
  const coach = fillCoach({ goal: a.goal, experience: a.experience, ...(a.equipment === "pick" ? { gear: a.gear || [], equipment: a.gear?.length ? "gym" : "home" } : { equipment: a.equipment }), pushups: answered(a.pushups) ? +a.pushups : undefined }, workouts, { ...profile, ...next }, find);
  return { ...next, coach: { ...coach, metrics: metricsOf({ metrics, birthday }) }, trainingPromptSeen: true };
}

// "Upper and lower" and the like: save the split and write a routine for each day.
function makeSplit(id) {
  const split = findSplit(id), { profile, workouts } = getState();
  if (split) saveSplit({ id, days: split.days }, splitRoutines(split.days, workouts, profile, freshCheckIn(), find, stretches).filter((r) => r.exercises.length));
}

// In the demo, the sample person becomes you: your name, a handle to match, and none of their bio.
const sampleProfile = (name) => (name?.trim() ? { username: (name.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "my") + ".lifts", bio: "", gym: "", since: "" } : {});

export default function Welcome({ onDone }) {
  const { note } = useAccount();
  const [at, go] = useState(-1); // -1 is the hello page
  const [a, set] = useState({ units: "us", build: [], spots: [] });
  const [saved, save] = useState(null);
  const [made, setMade] = useState(false);
  const put = (patch) => set((x) => ({ ...x, ...patch }));
  const pages = PAGES.filter((p) => !p.when || p.when(a)), total = pages.length + 2, page = pages[at];
  // Skipping a wheel page forgets the number it was showing.
  const next = (skipped) => {
    haptic();
    const all = { ...a, ...skipped }; set(all);
    if (at === pages.length - 1) { const s = getState(); updateProfile({ ...profileFrom(all, s.profile, s.workouts, find), ...(IS_DEMO ? sampleProfile(all.name) : {}) }); makeSplit(all.split); save(getState().profile); setMade(false); }
    go(at + 1);
  };
  const finish = () => { haptic("success"); updateProfile({ welcomed: true }); onDone(); };

  if (at < 0) return <Hello note={note} start={() => next()} />;
  const young = saved && metricsOf(saved).age && +metricsOf(saved).age < ACCOUNT_AGE;
  const body = page ? <><h1>{page.title.split("push-ups").flatMap((x, i) => (i ? [<span key={i} className="keep">push-ups</span>, x] : [x]))}</h1>{page.note && <p className="why"><Art name="lock" color="violet" size={20} />{page.note}</p>}{page.body(a, put)}</>
    : at === pages.length ? <Ready profile={saved} onReady={() => setMade(true)} />
      : <Login young={young} note={note} finish={finish} />;
  return <section className="welcome" aria-label="Welcome">
    <header>
      <button className="round-btn" aria-label="Back" onClick={() => { haptic(); go(at - 1); }}><IconArrowLeft size={22} /></button>
      <div className="step-bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={at + 1}><i style={{ width: 100 * (at + 1) / total + "%" }} /></div>
      {page ? <button className="text-btn" onClick={() => next(page.skip)}>Skip</button> : <span />}
    </header>
    <main key={page?.id || at} className={"q-" + (page?.id || "end")}>{body}</main>
    {at <= pages.length && <footer><button className="btn accent wide" disabled={page ? !page.ok(a) : !made} onClick={() => next()}>{page?.last ? "Make my plan" : "Continue"}</button></footer>}
  </section>;
}
const find = (id) => findExercise(id, getState().customExercises);

// ---------- Hello ----------
function Hello({ start, note }) {
  const rig = useMemo(() => rigFor(findExercise("fx-power_clean")) || rigFor(findExercise("curl-db")), []);
  return <section className="welcome hello">
    <header><Logo word /></header>
    <div className="hero" aria-hidden="true"><Form3D rig={rig} bare fallback={<Art name="dumbbell" color="yellow" size={170} />} /></div>
    <footer>
      <h1>Watch yourself get stronger</h1>
      <button className="btn wide" onClick={start}>Get started</button>
      {!IS_DEMO && <button className="text-btn" onClick={() => { haptic(); signInWithGoogle(); }}>I already have an account</button>}
      {note && <p className="err-text">{note}</p>}
    </footer>
  </section>;
}

// ---------- Questions ----------
const Options = ({ label, list, value, change, cols }) => <div className={"options" + (cols ? " cols" : "")} role="radiogroup" aria-label={label}>
  {list.map(([id, text, art, color]) => <button key={id} role="radio" aria-checked={value === id} onClick={() => { haptic(); change(id); }}>
    {art && <Art name={art} color={color} size={38} />}<b>{text}</b><i aria-hidden="true">{value === id && <IconCheck size={16} />}</i></button>)}
</div>;
const choice = (id, title, key, list, more = {}) => ({ id, title, ok: (a) => answered(a[key]), body: (a, put) => <Options label={title} list={list} value={a[key]} change={(x) => put({ [key]: x })} cols={more.cols} />, ...more });

// Height and weight use the same wheels as Edit profile. Answers are kept in cm and kg, so switching units never drifts.
function Measure({ kind, a, put }) {
  const us = a.units === "us", inches = a.cm && Math.round(a.cm / 2.54);
  const m = { units: a.units, ...(a.cm ? us ? { feet: String(Math.floor(inches / 12)), inches: String(inches % 12) } : { height: String(Math.round(a.cm)) } : {}),
    ...(a.kg ? { weight: String(+(us ? a.kg * LB : a.kg).toFixed(1)) } : {}) };
  // What the wheel shows is the answer, so Continue works right away.
  useEffect(() => { if (kind === "height" ? !a.cm : !a.kg) put(kind === "height" ? { cm: us ? 67 * 2.54 : 170 } : { kg: us ? 150 / LB : 68 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <MeasureWheels kind={kind} m={m} change={(next) => {
    const metric = next.units !== "us", { height, weight } = parseMetrics(next);
    put({ units: next.units, ...(next.units !== a.units ? {} : kind === "height" ? { cm: metric ? height : height * 2.54 } : { kg: metric ? weight : weight / LB }) });
  }} />;
}
const thisYear = new Date().getFullYear(), PRIVATE = "Stays on your phone";

const PAGES = [
  { id: "name", title: "What should we call you?", ok: (a) => !!a.name?.trim(), body: (a, put) => <input className="name" autoFocus autoComplete="given-name" enterKeyHint="done" maxLength={40} value={a.name || ""} placeholder="Your name" aria-label="Your name" onChange={(e) => put({ name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /> },
  choice("goal", "What’s your main goal?", "goal", [["muscle", AIMS.muscle, "dumbbell", "violet"], ["strength", AIMS.strength, "bolt", "yellow"], ["habit", AIMS.habit, "flame", "orange"]]),
  { id: "build", title: "What do you want to build?", ok: (a) => a.build.length > 0, body: (a, put) => <>
    <BodyMuscles value={a.build} onTap={(id) => put({ build: a.build.includes(id) ? a.build.filter((x) => x !== id) : [...a.build, id], spots: a.spots.filter((s) => !SPOTS[id].some((x) => x.id === s)) })} />
    <div className="pick-grid" role="group" aria-label="Muscles">{BUILD.map((b) => { const on = a.build.includes(b.id); return <button key={b.id} className="pick" aria-pressed={on} onClick={() => { haptic(); put({ build: on ? a.build.filter((x) => x !== b.id) : [...a.build, b.id], spots: on ? a.spots.filter((s) => !SPOTS[b.id].some((x) => x.id === s)) : a.spots }); }}>{b.label}<i aria-hidden="true">{on && <IconCheck size={16} />}</i></button>; })}</div>
  </> },
  { id: "parts", title: "Any exact parts?", when: (a) => a.build.length > 0, ok: (a) => a.spots.length > 0, body: (a, put) => <SpotPicker muscles={a.build} value={a.spots} change={(spots) => put({ spots })} /> },
  choice("experience", "Have you lifted before?", "experience", [["new", "Just starting out", "star", "teal"], ["regular", "I train regularly", "medal", "yellow"]]),
  choice("pushups", "How many push-ups can you do?", "pushups", [["0", "None yet", "house", "blue"], ["5", "1 to 10", "flame", "orange"], ["10", "More than 10", "bolt", "yellow"]]),
  choice("equipment", "Where do you train?", "equipment", [["home", "No equipment", "house", "teal"], ["db", "Dumbbells", "dumbbell", "violet"], ["gym", "Full gym", "rack", "blue"], ["pick", "Let me pick", "star", "yellow"]]),
  { id: "gear", title: "What do you have?", when: (a) => a.equipment === "pick", ok: (a) => a.gear?.length > 0, body: (a, put) => <Equipment draft={{ gear: a.gear || [] }} set={(d) => put({ gear: d.gear })} label="" /> },
  choice("days", "How many days a week?", "days", ["2", "3", "4", "5", "6"].map((n) => [n, n + " days", "calendar", "green"])),
  { id: "split", title: "How do you want to split it up?", ok: (a) => !!a.split, body: (a, put) => <SplitChoices own={false} value={a.split} change={(split) => put({ split })} /> },
  choice("minutes", "How long is a workout?", "minutes", ["20", "30", "45", "60", "75", "90"].map((n) => [n, n + " min"]), { cols: true }),
  { id: "born", title: "When were you born?", note: PRIVATE, ok: (a) => !!birthdayOf(a.born || {}), body: (a, put) => { const b = a.born || {}, on = (key) => (e) => put({ born: { ...b, [key]: e.target.value } }); return <div className="born">
    <label>Month<select value={b.month || ""} onChange={on("month")}><option value="" disabled>Month</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
    <label>Day<select value={b.day || ""} onChange={on("day")}><option value="" disabled>Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
    <label>Year<select value={b.year || ""} onChange={on("year")}><option value="" disabled>Year</option>{Array.from({ length: 95 }, (_, i) => <option key={i} value={thisYear - 5 - i}>{thisYear - 5 - i}</option>)}</select></label>
  </div>; } },
  choice("sex", "What’s your sex?", "sex", [["male", "Male"], ["female", "Female"], ["skip", "Prefer not to say"]], { note: PRIVATE }),
  { id: "height", title: "How tall are you?", note: PRIVATE, skip: { cm: undefined }, ok: (a) => !!a.cm, body: (a, put) => <Measure key="height" kind="height" a={a} put={put} /> },
  { id: "weight", title: "How much do you weigh?", note: "Stays on your phone. It scores your strength for your size", last: true, skip: { kg: undefined }, ok: (a) => !!a.kg, body: (a, put) => <Measure key="weight" kind="weight" a={a} put={put} /> },
];

// ---------- Your plan ----------
function Ready({ profile, onReady }) {
  const plan = useMemo(() => planToday(getState().workouts, profile, { ...freshCheckIn(), focus: profile.build?.length ? undefined : [], picks: [] }, find, stretches), [profile]);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, [part, tick] = useState(still ? 100 : 0), start = useRef(0);
  useEffect(() => {
    if (still) return;
    let raf; const step = (t) => { start.current ||= t; const x = Math.min(100, (t - start.current) / 16); tick(Math.round(x)); if (x < 100) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [still]);
  useEffect(() => { if (part === 100) { haptic("success"); onReady(); } }, [part]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = profile.weekGoal || 3;
  if (part < 100) return <div className="making" role="status"><strong>{part}%</strong><h1>Making your plan</h1><div className="step-bar"><i style={{ width: part + "%" }} /></div></div>;
  return <>
    <h1>{profile.name ? `Your plan is ready, ${profile.name}` : "Your plan is ready"}</h1>
    <section className="plan-week"><b>{days} {days === 1 ? "workout" : "workouts"} a week</b>
      <div aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7].map((d) => <i key={d} className={Math.round(d * days / 7) > Math.round((d - 1) * days / 7) ? "on" : ""} />)}</div></section>
    {plan.exercises.length > 0 && <section className="plan-first"><small>First workout</small><b>{plan.name}</b>
      <ul>{plan.exercises.slice(0, 4).map((x) => <li key={x.exId}><Thumb e={find(x.exId)} size={60} /><span>{fullName(find(x.exId))}{x.spot && <small className="spot-tag">{x.spot}</small>}</span></li>)}</ul></section>}
  </>;
}

// ---------- Your account ----------
function Login({ young, note, finish }) {
  return <div className="login">
    <Art name={young ? "star" : "trophy"} color="yellow" size={104} />
    <h1>{young ? "You’re all set" : "Save your progress"}</h1>
    {young ? <p>Accounts are for ages 13 and up. Everything works on this phone without one.</p> : <p>Sign in to back up your workouts and add friends.</p>}
    <div className="login-btns">
      {young ? <button className="btn accent wide" onClick={finish}>Start training</button> : <>
        {IS_DEMO ? <button className="btn google wide" onClick={finish}>Continue with Google</button> : <GoogleButton />}
        <button className="btn panel wide" onClick={finish}>Not now</button>
        <a href="privacy.html" target="_blank" rel="noreferrer">How Spotter keeps your data</a></>}
      {note && <p className="err-text">{note}</p>}
    </div>
  </div>;
}
