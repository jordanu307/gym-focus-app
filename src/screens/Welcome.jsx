// The first thing new people see: a hello, one question per page, your plan, then an account.
// Every question can be skipped. Answers are saved on this phone when the plan is made, before any sign-in.
// Preview it with sample data at ?demo&welcome. `again` is someone who already uses Spotter looking at these pages once more
// (Settings, or after signing out): they can always go back, and their plan only changes if they say so.
import { useEffect, useMemo, useRef, useState } from "react";
import Art from "../components/Art.jsx";
import Form3D from "../components/Form3D.jsx";
import { BodyMuscles } from "../components/MusclePicker.jsx";
import Thumb from "../components/Thumb.jsx";
import Birthday from "../components/Birthday.jsx";
import { ask } from "../components/Ask.jsx";
import { GoogleButton, SignInButton } from "../components/Account.jsx";
import { IconArrowLeft, IconCheck, Logo } from "../components/icons.jsx";
import { useAccount } from "../lib/account.js";
import { AIMS, BUILD, aimsOf, mainAim } from "../lib/goals.js";
import { IN_APP } from "../lib/native.js";
import PushUps from "../components/PushUps.jsx";
import { stretches } from "../data/stretches.js";
import { ACCOUNT_AGE, birthdayOf } from "../lib/age.js";
import { fillCoach } from "../lib/focus.js";
import { metricsOf, parseMetrics } from "../lib/stats.js";
import { MeasureWheels } from "../components/Wheel.jsx";
import { findExercise, fullName } from "../data/exercises.js";
import { rigFor } from "../form/catalog.js";
import { getState, IS_DEMO, updateProfile, useStore } from "../lib/store.js";
import { Equipment } from "../components/WorkoutBuilder.jsx";
import SplitPicker, { MiniBody, SplitChoices } from "../components/SplitPicker.jsx";
import { bestSplit } from "../data/splits.js";
import { LEVELS } from "../data/levels.js";
import { LENGTHS, lengthLabel, routineMinutes } from "../lib/split.js";
import { saveOwnPlan, savePlan } from "../lib/plan.js";
import { haptic } from "../lib/haptics.js";
import { usePhoneBar } from "../lib/phoneBar.js";
import "./welcome.css";

const LB = 2.2046226218; // pounds in a kilogram, exact enough that 165 lb stays 165 lb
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
    ...(a.name?.trim() ? { name: a.name.trim().slice(0, 40) } : {}), ...(a.goals?.length ? { aims: a.goals, aim: mainAim(a.goals) } : {}), build, spots: [],
    unit: us ? "lb" : "kg", birthday, metrics, ...(a.days ? { weekGoal: +a.days, weekMinutes: null } : {}), ...(a.minutes ? { sessionMinutes: +a.minutes } : {}),
  };
  const coach = fillCoach({ goal: mainAim(a.goals), experience: a.experience, ...(a.equipment === "pick" ? { gear: a.gear || [], equipment: a.gear?.length ? "gym" : "home" } : { equipment: a.equipment }), pushups: answered(a.pushups) ? +a.pushups : undefined }, workouts, { ...profile, ...next }, find);
  return { ...next, coach: { ...coach, metrics: metricsOf({ metrics, birthday }) }, trainingPromptSeen: true };
}

// In the demo, the sample person becomes you: your name, a handle to match, and none of their bio.
const sampleProfile = (name) => (name?.trim() ? { username: (name.normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "my") + ".lifts", bio: "", gym: "", since: "" } : {});

export default function Welcome({ onDone, again = false }) {
  const { note } = useAccount();
  const [at, go] = useState(-1); // -1 is the hello page
  const [a, set] = useState({ units: "us", build: [] });
  const [saved, save] = useState(null);
  const [made, setMade] = useState(false);
  const put = (patch) => set((x) => ({ ...x, ...patch }));
  const pages = PAGES.filter((p) => !p.when || p.when(a)), total = pages.length + 2, page = pages[at];
  // Skipping a wheel page forgets the number it was showing.
  const next = async (skipped) => {
    haptic();
    const turn = !skipped && page?.turn?.(a); if (turn) return put(turn); // one page, several days
    const all = { ...a, ...skipped }; set(all);
    if (again && at === pages.length - 1 && !await ask({ title: "Switch to this new plan?", body: "Your goals and the routines Spotter made change to match these answers. Your workouts stay.", yes: "Switch", no: "Keep my plan", good: true })) return go(at + 2);
    if (at === pages.length - 1) { const s = getState(); updateProfile({ ...profileFrom(all, s.profile, s.workouts, find), ...(IS_DEMO ? sampleProfile(all.name) : {}) }); all.split === "own" ? saveOwnPlan(ownDays(all)) : savePlan(all.split || "auto"); save(getState().profile); setMade(false); }
    go(at + (page?.when && !page.when(all) ? 0 : 1)); // skipping a page that only came up because of an answer takes it out of the list
  };
  const finish = () => { haptic("success"); updateProfile({ welcomed: true }); onDone(); };

  if (at < 0) return <Hello note={note} start={() => next()} skip={finish} again={again} />;
  const young = saved && metricsOf(saved).age && +metricsOf(saved).age < ACCOUNT_AGE;
  const body = page ? <><h1>{(page.title.call ? page.title(a) : page.title).split("push-ups").flatMap((x, i) => (i ? [<span key={i} className="keep">push-ups</span>, x] : [x]))}</h1>{page.hint && <p className="why">{page.hint}</p>}{page.note && <p className="why"><Art name="lock" color="violet" size={20} />{page.note}</p>}{page.body(a, put)}</>
    : at === pages.length ? <Ready profile={saved} onReady={() => setMade(true)} />
      : <Login young={young} note={note} finish={finish} again={again} />;
  return <section className="welcome" aria-label="Welcome">
    <header>
      <button className="round-btn" aria-label="Back" onClick={() => { haptic(); go(at - 1); }}><IconArrowLeft size={22} /></button>
      <div className="step-bar" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={at + 1}><i style={{ width: 100 * (at + 1) / total + "%" }} /></div>
      {page ? <button className="text-btn" onClick={() => next(page.skip)}>Skip</button> : <span />}
    </header>
    <main key={page?.id || at} className={"q-" + (page?.id || "end")}>{body}</main>
    {at <= pages.length && <footer><button className="btn accent wide" disabled={page ? !page.ok(a) : !made} onClick={() => next()}>{page?.last ? "Make my plan" : page?.turn?.(a) ? "Next day" : "Continue"}</button></footer>}
  </section>;
}
const find = (id) => findExercise(id, getState().customExercises);

// ---------- Hello ----------
function Hello({ start, skip, note, again }) {
  usePhoneBar("#4a35c9");
  const rig = useMemo(() => rigFor(findExercise("fx-power_clean")) || rigFor(findExercise("curl-db")), []);
  return <section className="welcome hello">
    <header><Logo word /></header>
    <div className="hero" aria-hidden="true"><Form3D rig={rig} bare fallback={<Art name="dumbbell" color="yellow" size={170} />} /></div>
    <footer>
      <h1>Watch yourself get stronger</h1>
      <button className="btn wide" onClick={start}>Get started</button>
      {!IS_DEMO && <SignInButton className="text-btn" after={again ? skip : undefined}>I already have an account</SignInButton>}
      {/* For Jordan while the iPhone app is being tested. Take it out before anyone else gets the app. */}
      {(again || IN_APP) && <button className="text-btn" onClick={skip}>{again ? "Back to Spotter" : "Skip for now"}</button>}
      {note && <p className="err-text">{note}</p>}
    </footer>
  </section>;
}

// ---------- Questions ----------
// A list as the value means you can pick several.
const Options = ({ label, list, value, change, cols }) => { const many = Array.isArray(value); return <div className={"options" + (cols ? " cols" : "") + (many ? " many" : "")} role={many ? "group" : "radiogroup"} aria-label={label}>
  {list.map(([id, text, art, color]) => { const on = many ? value.includes(id) : value === id; return <button key={id} role={many ? "checkbox" : "radio"} aria-checked={on} onClick={() => { haptic(); change(many ? (on ? value.filter((x) => x !== id) : [...value, id]) : id); }}>
    {art && <Art name={art} color={color} size={38} />}<b>{text}</b><i aria-hidden="true">{on && <IconCheck size={16} />}</i></button>; })}
</div>; };
const ALL = BUILD.map((b) => b.id), GOALS = [["muscle", "dumbbell", "violet"], ["strength", "bolt", "yellow"], ["cardio", "heart", "red"], ["sport", "trophy", "yellow"], ["health", "star", "green"], ["habit", "flame", "orange"]].map(([id, art, color]) => [id, AIMS[id], art, color]);
// The slider's number is the answer, so Continue works right away. Skip forgets it.
function PushUpPage({ a, put }) {
  useEffect(() => { if (a.pushups === undefined) put({ pushups: 10 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <PushUps value={a.pushups ?? 10} change={(pushups) => put({ pushups })} />;
}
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
// "Let me pick": a list of muscles for each day you said you'd train, one day at a time. The little bodies fill in as you go.
const ownDays = (a) => Array.from({ length: +a.days || 3 }, (_, i) => a.own?.[i] || []), dayAt = (a) => Math.min(a.ownAt || 0, (+a.days || 3) - 1);
function OwnDays({ a, put }) {
  const days = ownDays(a), at = dayAt(a), mine = days[at], names = (m) => BUILD.filter((b) => m.includes(b.id)).map((b) => b.label).join(", ") || "nothing yet";
  const change = (muscles) => { haptic(); put({ own: days.map((m, i) => (i === at ? muscles : m)) }); };
  return <>
    <div className={"own-days" + (days.length > 4 ? " many" : "")} role="tablist" aria-label="Days">{days.map((m, i) => <button key={i} role="tab" aria-selected={i === at} aria-label={`Day ${i + 1}: ${names(m)}`} onClick={() => { haptic(); put({ ownAt: i }); }}><MiniBody muscles={m} />Day {i + 1}</button>)}</div>
    <div className="pick-grid" role="group" aria-label={`Muscles for day ${at + 1}`}>{[{ id: "all", label: "Full body" }, ...BUILD].map((b) => {
      const all = b.id === "all", on = all ? ALL.every((id) => mine.includes(id)) : mine.includes(b.id);
      return <button key={b.id} className={"pick" + (all ? " all" : "")} aria-pressed={on} onClick={() => change(all ? (on ? [] : ALL) : on ? mine.filter((x) => x !== b.id) : [...mine, b.id])}>{b.label}<i aria-hidden="true">{on && <IconCheck size={16} />}</i></button>; })}</div>
  </>;
}
const PRIVATE = "Stays on your phone", PLACES = { home: "No equipment", db: "Dumbbells", gym: "Full gym", own: "My equipment" };

const PAGES = [
  { id: "name", title: "What should we call you?", ok: (a) => !!a.name?.trim(), body: (a, put) => <input className="name" autoFocus autoComplete="given-name" enterKeyHint="done" maxLength={40} value={a.name || ""} placeholder="Your name" aria-label="Your name" onChange={(e) => put({ name: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /> },
  { id: "goal", title: "What are your goals?", hint: "Pick as many as you want", skip: { goals: undefined }, ok: (a) => a.goals?.length > 0, body: (a, put) => <Options label="Goals" list={GOALS} value={a.goals || []} change={(goals) => put({ goals })} /> },
  { id: "build", title: "What do you want to build?", ok: (a) => a.build.length > 0, body: (a, put) => <>
    <BodyMuscles value={a.build} onTap={(id) => put({ build: a.build.includes(id) ? a.build.filter((x) => x !== id) : [...a.build, id] })} />
    <div className="pick-grid" role="group" aria-label="Muscles"><button className="pick all" aria-pressed={ALL.every((id) => a.build.includes(id))} onClick={() => { haptic(); put({ build: ALL.every((id) => a.build.includes(id)) ? [] : ALL }); }}>All<i aria-hidden="true">{ALL.every((id) => a.build.includes(id)) && <IconCheck size={16} />}</i></button>{BUILD.map((b) => { const on = a.build.includes(b.id); return <button key={b.id} className="pick" aria-pressed={on} onClick={() => { haptic(); put({ build: on ? a.build.filter((x) => x !== b.id) : [...a.build, b.id] }); }}>{b.label}<i aria-hidden="true">{on && <IconCheck size={16} />}</i></button>; })}</div>
  </> },
  choice("experience", "Have you lifted before?", "experience", Object.entries(LEVELS).map(([id, label], i) => [id, label, "level" + (i + 1), "violet"])),
  { id: "pushups", title: "How many push-ups can you do?", skip: { pushups: undefined }, ok: (a) => answered(a.pushups), body: (a, put) => <PushUpPage a={a} put={put} /> },
  choice("equipment", "Where do you train?", "equipment", [["home", "No equipment", "house", "teal"], ["db", "Dumbbells", "dumbbell", "violet"], ["gym", "Full gym", "rack", "blue"], ["pick", "Let me pick", "star", "yellow"]]),
  { id: "gear", title: "What do you have?", when: (a) => a.equipment === "pick", ok: (a) => a.gear?.length > 0, body: (a, put) => <Equipment draft={{ gear: a.gear || [] }} set={(d) => put({ gear: d.gear })} label="" /> },
  choice("days", "How many days a week?", "days", ["2", "3", "4", "5", "6"].map((n) => [n, n + " days", "calendar", "green"])),
  { id: "split", title: "How do you want to split it up?", skip: { split: undefined }, ok: (a) => !!a.split, body: (a, put) => <SplitChoices value={a.split} change={(split) => put({ split })} days={+a.days || 3}
    best={bestSplit({ weekGoal: +a.days || 3, coach: { experience: a.experience, equipment: a.equipment === "pick" ? a.gear?.length ? "gym" : "home" : a.equipment } })} /> },
  { id: "own", title: (a) => `What do you train on day ${dayAt(a) + 1}?`, when: (a) => a.split === "own", skip: { split: undefined }, ok: (a) => ownDays(a)[dayAt(a)].length > 0,
    turn: (a) => { const i = ownDays(a).findIndex((m) => !m.length); return i >= 0 && { ownAt: i }; }, body: (a, put) => <OwnDays a={a} put={put} /> },
  choice("minutes", "How long is a workout?", "minutes", LENGTHS.map((n) => [String(n), lengthLabel(n)]), { cols: true }),
  { id: "born", title: "When were you born?", note: PRIVATE, ok: (a) => !!birthdayOf(a.born || {}), body: (a, put) => <Birthday value={a.born || {}} change={(born) => put({ born })} /> },
  choice("sex", "What’s your sex?", "sex", [["male", "Male"], ["female", "Female"], ["skip", "Prefer not to say"]], { note: PRIVATE }),
  { id: "height", title: "How tall are you?", note: PRIVATE, skip: { cm: undefined }, ok: (a) => !!a.cm, body: (a, put) => <Measure key="height" kind="height" a={a} put={put} /> },
  { id: "weight", title: "How much do you weigh?", note: "Stays on your phone. It scores your strength for your size", last: true, skip: { kg: undefined }, ok: (a) => !!a.kg, body: (a, put) => <Measure key="weight" kind="weight" a={a} put={put} /> },
];

// ---------- Your plan ----------
function Ready({ profile, onReady }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, [part, tick] = useState(still ? 100 : 0), start = useRef(0);
  useEffect(() => {
    if (still) return;
    let raf; const step = (t) => { start.current ||= t; const x = Math.min(100, (t - start.current) / 16); tick(Math.round(x)); if (x < 100) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [still]);
  useEffect(() => { if (part === 100) { haptic("success"); onReady(); } }, [part]); // eslint-disable-line react-hooks/exhaustive-deps
  // What was saved a moment ago: a routine for every day, made from the answers.
  const me = useStore((x) => x.profile), routines = useStore((x) => x.routines), [switching, change] = useState(false);
  const week = routines.filter((r) => r.fromSplit), days = me.weekGoal || 3;
  if (part < 100) return <div className="making" role="status"><strong>{part}%</strong><h1>Making your plan</h1><div className="step-bar"><i style={{ width: part + "%" }} /></div></div>;
  return <>
    <h1>{profile.name ? `Your plan is ready, ${profile.name}` : "Your plan is ready"}</h1>
    <section className="plan-week"><b>{days} {days === 1 ? "workout" : "workouts"} a week</b>
      <div aria-hidden="true">{[1, 2, 3, 4, 5, 6, 7].map((d) => <i key={d} className={Math.round(d * days / 7) > Math.round((d - 1) * days / 7) ? "on" : ""} />)}</div>
      <p>{[...aimsOf(me).map((x) => AIMS[x]), LEVELS[me.coach.experience], lengthLabel(me.sessionMinutes || 45), PLACES[me.coach.gear ? "own" : me.coach.equipment]].map((x) => <span key={x}>{x}</span>)}</p></section>
    <div className="plan-days">
      {week.map((r, i) => <details key={r.id} className="plan-day" open={i === 0}>
        <summary><span><b>{r.name}</b><small>{r.exercises.length} {r.exercises.length === 1 ? "exercise" : "exercises"}, {routineMinutes(r.exercises)} min</small></span></summary>
        <ul>{r.exercises.map((x) => <li key={x.exId}><Thumb e={find(x.exId)} size={60} /><span>{fullName(find(x.exId))}<small>{x.sets.length} sets</small></span></li>)}</ul>
      </details>)}
    </div>
    <button className="btn panel wide" onClick={() => { haptic(); change(true); }}>Change my split</button>
    {switching && <SplitPicker onClose={() => change(false)} />}
  </>;
}

// ---------- Your account ----------
function Login({ young, note, finish, again }) {
  return <div className="login">
    <Art name={young ? "star" : "trophy"} color="yellow" size={104} />
    <h1>{young ? "You’re all set" : "Save your progress"}</h1>
    {young ? <p>Accounts are for ages 13 and up. Everything works on this phone without one.</p> : <p>Sign in to back up your workouts and add friends.</p>}
    <div className="login-btns">
      {young ? <button className="btn accent wide" onClick={finish}>Start training</button> : <>
        {IS_DEMO ? <button className="btn google wide" onClick={finish}>Continue with Google</button> : <GoogleButton after={again ? finish : undefined} />}
        <button className="btn panel wide" onClick={finish}>Not now</button>
        <a href="privacy.html" target="_blank" rel="noreferrer">How Spotter keeps your data</a></>}
      {note && <p className="err-text">{note}</p>}
    </div>
  </div>;
}
