// Rest days are yours to log, after the fact if you like: tap an empty day on Home or in the calendar, or pick from the last week.
// Spotter never decides one for you.
import Sheet from "./Sheet.jsx";
import { IconCheck } from "./icons.jsx";
import { ask } from "./Ask.jsx";
import { setRestDay, useStore } from "../lib/store.js";
import { dateOf, dayAt, shiftDays, dayStart } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";

export const longDay = (t) => new Date(t).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

// One day you tapped.
export async function tapDay(t, on) {
  haptic();
  if (await ask(on ? { title: longDay(t), yes: "Remove rest day" } : { title: longDay(t), yes: "Log a rest day", good: true })) setRestDay(dateOf(t), !on);
}

// The last seven days you didn't train, newest first.
export const emptyDays = (workouts, now = Date.now()) => {
  const trained = new Set(workouts.map((w) => dateOf(w.startedAt)));
  return Array.from({ length: 7 }, (_, i) => dateOf(shiftDays(dayStart(now), -i))).filter((d) => !trained.has(d));
};
export function RestDaysSheet({ onClose }) {
  const workouts = useStore((s) => s.workouts), logged = useStore((s) => s.profile.restDays) || [], days = emptyDays(workouts), today = dateOf(Date.now()), before = dateOf(shiftDays(dayStart(Date.now()), -1));
  return <Sheet title="Log a rest day" onClose={onClose} foot={<button className="btn accent wide" onClick={onClose}>Done</button>}>
    <ul className="menu">{days.map((d) => { const on = logged.includes(d); return <li key={d}><button aria-pressed={on} className={on ? "on" : ""} onClick={() => { haptic(on ? undefined : "success"); setRestDay(d, !on); }}>
      {d === today ? "Today" : d === before ? "Yesterday" : longDay(dayAt(d))}{on && <IconCheck size={22} />}</button></li>; })}</ul>
  </Sheet>;
}
