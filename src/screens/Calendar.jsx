import { useEffect, useRef, useState } from "react";
import { Screen } from "../components/Sheet.jsx";
import { useStore } from "../lib/store.js";
import { dateOf, daysOff, weekStreak } from "../lib/stats.js";
import { RestDaysSheet, emptyDays, longDay, tapDay } from "../components/RestDays.jsx";
import { haptic } from "../lib/haptics.js";
import Art from "../components/Art.jsx";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

// Month view of the days you trained and the rest days you logged. Tap an empty day to log one.
export default function Calendar({ onBack, nav }) {
  const workouts = useStore((s) => s.workouts), logged = useStore((s) => s.profile.restDays);
  const [picking, pick] = useState(false);
  const ref = useRef(null);
  const byDay = {};
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) (byDay[dayKey(w.startedAt)] ??= []).push(w);

  const now = new Date();
  const first = workouts.length ? new Date(Math.min(...workouts.map((w) => w.startedAt))) : now;
  const endIdx = now.getFullYear() * 12 + now.getMonth();
  const startIdx = Math.min(first.getFullYear() * 12 + first.getMonth(), endIdx - 2);
  const months = [];
  for (let k = startIdx; k <= endIdx; k++) months.push(new Date(Math.floor(k / 12), k % 12, 1));
  const streak = weekStreak(workouts, undefined, logged), off = daysOff(logged, workouts);

  useEffect(() => {
    const body = ref.current?.closest(".screen-body");
    if (body) body.scrollTop = body.scrollHeight;
  }, []);

  return (
    <Screen title="Calendar" onBack={onBack} className="calendar" foot={emptyDays(workouts).length > 0 && <button className="btn panel wide" onClick={() => { haptic(); pick(true); }}>Log a rest day</button>}>
      <div className="cal-sticky">
      <div className="cal-stats">
        <span><Art name="flame" color="orange" size={24} /> {streak} week streak</span>
        {off.length > 0 && <span><Art name="moon" color="violet" size={24} /> {off.length} rest day{off.length === 1 ? "" : "s"}</span>}
      </div>
      <ol className="cal-dow" aria-hidden="true">{DOW.map((d) => <li key={d}>{d}</li>)}</ol>
      </div>
      <div ref={ref}>
        {months.map((m) => {
          const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
          return (
            <section key={m.getTime()} className="cal-month">
              <h2>{m.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</h2>
              <ol className="cal-grid">
                {Array.from({ length: m.getDay() }, (_, i) => <li key={"b" + i} className="blank" />)}
                {Array.from({ length: days }, (_, i) => {
                  const t = new Date(m.getFullYear(), m.getMonth(), i + 1);
                  const ws = byDay[dayKey(t)] || [];
                  const isToday = dayKey(t) === dayKey(now), rest = off.includes(dateOf(t));
                  return (
                    <li key={i}>
                      {ws.length ? (
                        <button className={"cal-day hit" + (isToday ? " today" : "")} onClick={() => nav.workout(ws[ws.length - 1].id)}
                          aria-label={`${t.toLocaleDateString(undefined, { month: "long", day: "numeric" })}: ${ws.map((w) => w.title).join(", ")}`}>
                          {i + 1}
                        </button>
                      ) : t > now ? <span className="cal-day later">{i + 1}</span> : (
                        <button className={"cal-day" + (isToday ? " today" : "") + (rest ? " off" : "")} onClick={() => tapDay(t, rest)} aria-label={`${longDay(t)}: ${rest ? "rest day" : "nothing logged"}`}>{rest ? <Art name="moon" color="violet" size={24} /> : i + 1}</button>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
      {picking && <RestDaysSheet onClose={() => pick(false)} />}
    </Screen>
  );
}
