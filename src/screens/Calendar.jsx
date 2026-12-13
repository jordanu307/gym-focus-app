import { useEffect, useRef } from "react";
import { Screen } from "../components/Sheet.jsx";
import { useStore } from "../lib/store.js";
import { restDays, weekStreak } from "../lib/stats.js";
import { IconFlame, IconMoon } from "../components/icons.jsx";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

// Month view of the days you trained.
export default function Calendar({ onBack, nav }) {
  const workouts = useStore((s) => s.workouts);
  const ref = useRef(null);
  const byDay = {};
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) (byDay[dayKey(w.startedAt)] ??= []).push(w);

  const now = new Date();
  const first = workouts.length ? new Date(Math.min(...workouts.map((w) => w.startedAt))) : now;
  const endIdx = now.getFullYear() * 12 + now.getMonth();
  const startIdx = Math.min(first.getFullYear() * 12 + first.getMonth(), endIdx - 2);
  const months = [];
  for (let k = startIdx; k <= endIdx; k++) months.push(new Date(Math.floor(k / 12), k % 12, 1));
  const streak = weekStreak(workouts);
  const rest = restDays(workouts);

  useEffect(() => {
    const body = ref.current?.closest(".screen-body");
    if (body) body.scrollTop = body.scrollHeight;
  }, []);

  return (
    <Screen title="Calendar" onBack={onBack} className="calendar">
      <div className="cal-sticky">
      <div className="cal-stats">
        <span><IconFlame size={20} className="flame" /> {streak} week streak</span>
        <span><IconMoon size={20} className="moon" /> {rest == null ? "No workouts yet" : `${rest} rest day${rest === 1 ? "" : "s"}`}</span>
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
                  const isToday = dayKey(t) === dayKey(now);
                  return (
                    <li key={i}>
                      {ws.length ? (
                        <button className={"cal-day hit" + (isToday ? " today" : "")} onClick={() => nav.workout(ws[ws.length - 1].id)}
                          aria-label={`${t.toLocaleDateString(undefined, { month: "long", day: "numeric" })}: ${ws.map((w) => w.title).join(", ")}`}>
                          <span className="num">{i + 1}</span>
                          <span className="cal-label">{ws[ws.length - 1].title}</span>
                        </button>
                      ) : (
                        <span className={"cal-day" + (isToday ? " today" : "") + (t > now ? " later" : "")}><span className="num">{i + 1}</span></span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </Screen>
  );
}
