import { useEffect, useId, useRef, useState } from "react";
import { MUSCLES } from "../data/exercises.js";
import { fmtDuration } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ORDER = [...MUSCLES.map(m => m.id), "other"];
const WIDTH = 340, TOP = 18, BASE = 152, HEIGHT = 186;
const MINUTE = 60000;
const dateLabel = at => new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });

// Reserve the same gutter on both time charts. Keep labels out of the plot.
function Grid({ ticks, y, format, right }) {
  return ticks.map(value => <g key={value}>
    <line x1="0" x2={right} y1={y(value)} y2={y(value)} className="grid" />
    <text x={WIDTH - 2} y={y(value) + 4} textAnchor="end" className="axis">{format(value)}</text>
  </g>);
}

// Bound the number of grid lines even for a very long session.
function timeScale(peak) {
  const minutes = peak / MINUTE;
  const step = [5, 10, 15, 20, 30, 60, 90, 120, 180, 240].find(n => n * 4 >= minutes)
    || Math.ceil(minutes / 240) * 60;
  const count = Math.max(2, Math.ceil(minutes / step));
  return Array.from({length: count + 1}, (_, i) => i * step * MINUTE);
}

function timeAxis(ticks) {
  // Keep every label on a given scale in the same unit.
  const hours = ticks.at(-1) > 120 * MINUTE;
  return ms => hours ? ms / (60 * MINUTE) + "h" : ms / MINUTE + "m";
}

const muscleName = id => MUSCLES.find(m => m.id === id)?.name || "Other";
const byTime = parts => Object.entries(parts).filter(([,ms]) => ms > 0).sort((a,b) => b[1] - a[1]);

// Stacked bars, one box per muscle. Tap a bar: its boxes jump and the details flick out next to it. Tap it
// again, tap elsewhere or press Escape to put them away. Used for days and for weeks, so both act the same.
// items: [{ key, axis, title, total, sessions, parts: { muscle: amount }, now }]
function StackBars({ items, ticks, axis, format, name }) {
  const [selected, select] = useState(null);
  const plot = useRef(null), item = items[selected];
  const right = WIDTH - 48, col = right / items.length, bw = Math.min(28, col * .6);
  const y = value => BASE - value / ticks.at(-1) * (BASE - TOP);
  const center = i => (i + .5) * col, percent = x => x / WIDTH * 100;
  useEffect(() => {
    if (selected === null) return;
    const outside = e => { if (!plot.current?.contains(e.target)) select(null); };
    const escape = e => { if (e.key === "Escape") select(null); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [selected]);
  // The details go on whichever side of the bar has room.
  const onRight = selected !== null && percent(center(selected)) < 52;
  const edge = selected === null ? 0 : onRight ? Math.min(53, percent(center(selected) + bw / 2) + 1.5) : Math.min(53, 101.5 - percent(center(selected) - bw / 2));

  return (
    <div className="day-plot" ref={plot}>
      <svg className="daystack" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <Grid ticks={ticks} y={y} format={axis} right={right} />
        {items.map((d, i) => {
          const cx = center(i);
          let total = 0;
          return <g key={d.key}>
            <g className={"boxes" + (selected === i ? " picked" : "")}>
              {ORDER.filter(m => d.parts[m] > 0).map(m => {
                const bottom = y(total);
                total += d.parts[m];
                const height = bottom - y(total);
                const gap = bottom === BASE ? 0 : Math.min(2, height / 4);
                return <rect key={m} x={cx - bw / 2} y={y(total)} width={bw} height={Math.max(0, height - gap)}
                  rx={Math.min(5, height / 4)} className={"fill-" + m} />;
              })}
            </g>
            {!d.total && <circle cx={cx} cy={BASE - 3} r="3" fill="var(--line-2)" />}
            {d.axis && <text x={d.anchor === "start" ? 0 : cx} y={HEIGHT - 8} textAnchor={d.anchor || "middle"} className={"axis day" + (d.now ? " today" : "")}>{d.axis}</text>}
          </g>;
        })}
      </svg>
      <div className="day-taps" role="group" aria-label={name} style={{ width: percent(right) + "%", gridTemplateColumns: `repeat(${items.length},1fr)` }}>
        {items.map((d, i) => <button key={d.key} aria-label={d.title + ", " + format(d.total)}
          aria-pressed={selected === i} onClick={() => { haptic(); select(selected === i ? null : i); }} />)}
      </div>
      <div role="status" aria-atomic="true">
        {item && <div key={item.key} className={"day-detail" + (onRight ? " from-left" : "")} style={onRight ? { left: edge + "%" } : { right: edge + "%" }}>
          <strong>{item.title}</strong>
          {item.total > 0 && <em>{format(item.total)}</em>}
          <p>{item.sessions ? item.sessions + (item.sessions === 1 ? " workout" : " workouts") : "No workouts"}</p>
          {byTime(item.parts).map(([id, amount]) =>
            <div key={id}><i className={"dot bg-" + id} />{muscleName(id)}<b>{format(amount)}</b></div>)}
        </div>}
      </div>
    </div>
  );
}

export function DayStack({ days, todayIndex = -1 }) {
  const ticks = timeScale(Math.max(...days.map(d => d.ms)));
  return <StackBars name="Days" ticks={ticks} axis={timeAxis(ticks)} format={fmtDuration}
    items={days.map((d, i) => ({ key: d.day, axis: DAYS[i], title: DAYS[i] + ", " + dateLabel(d.day), total: d.ms, sessions: d.sessions, parts: d.parts, now: i === todayIndex }))} />;
}

// One bar per week. metric is "ms", "volume" or "reps".
export function WeekStack({ weeks, metric, axis, format }) {
  const peak = Math.max(1, ...weeks.map(w => w[metric])), end = weeks.length - 1;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(peak)) - 1), half = Math.ceil(peak / 2 / step) * step;
  const ticks = metric === "ms" ? timeScale(peak) : [0, half, 2 * half];
  const last = start => { const d = new Date(start); d.setDate(d.getDate() + 6); return d; };
  const range = start => { const a = new Date(start), b = last(start); return dateLabel(start) + " to " + (a.getMonth() === b.getMonth() ? b.getDate() : dateLabel(b)); };
  return <StackBars name="Weeks" ticks={ticks} axis={metric === "ms" ? timeAxis(ticks) : axis} format={format}
    items={weeks.map((w, i) => ({
      key: w.start, title: range(w.start), total: w[metric], sessions: w.workouts, parts: w.parts[metric], now: i === end,
      axis: i === 0 || i === Math.floor(end / 2) || i === end ? dateLabel(w.start) : null, anchor: i === 0 && end > 6 ? "start" : "middle",
    }))} />;
}

export function MuscleTime({ parts, total, format = fmtDuration }) {
  const entries = byTime(parts);
  let offset = 0;
  return <section className="muscle-time" aria-label="By muscle">
    <div className="time-ring" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        {entries.map(([id, ms]) => {
          const start = offset, size = ms / total * 100;
          offset += size;
          const arc = entries.length > 1 ? size - Math.min(.65, size * .15) : size;
          return <circle key={id} cx="50" cy="50" r="41" pathLength="100" stroke={`var(--m-${id})`}
            strokeDasharray={arc + " " + (100 - arc)} strokeDashoffset={-start} />;
        })}
      </svg>
    </div>
    <ul>{entries.map(([id, ms]) =>
      <li key={id}><i className={"dot bg-" + id} /><strong>{muscleName(id)}</strong>
        <span>{format(ms)}</span><span>{Math.round(ms / total * 100) || "<1"}%</span></li>)}</ul>
  </section>;
}

// A real range control lets a finger, mouse or arrow keys inspect the chart
// without moving its labels. Its endpoints line up with the plotted points.
function Cursor({ first, last, count, index, onSelect, label, value }) {
  return <input type="range" className="chart-cursor" min="0" max={count - 1}
    value={index} aria-label={label} aria-valuetext={value}
    style={{left: 0, width: (last + first) / WIDTH * 100 + "%", "--hit-width": (first * 2) / WIDTH * 100 + "cqw"}}
    onChange={event => onSelect(Number(event.target.value))} />;
}

// Sessions are evenly spaced, oldest to newest. Label endpoints and keep a
// constant series centred instead of drawing it along the bottom edge.
export function ProgressLine({ points, format = v => v, lowerIsBetter = false }) {
  const fill = useId();
  const [selection, select] = useState(null);
  if (points.length < 2) return <p className="muted small chart-empty">Log another session to see your progress.</p>;
  const vs = points.map(p => p.value);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const mid = Math.round((lo + hi) / 2);
  const ticks = lo === hi ? [lo] : [lo, hi];
  if (mid > lo && mid < hi && !ticks.some(t => format(mid) === format(t))) ticks.splice(1, 0, mid);
  const right = WIDTH - Math.max(56, ...ticks.map(v => String(format(v)).length * 8 + 12));
  const x = i => 8 + i * (right - 16) / (points.length - 1);
  const y = v => lo === hi ? (TOP + BASE) / 2 : BASE - 12 - (v - lo) / (hi - lo) * (BASE - TOP - 24);
  const d = vs.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const best = vs.indexOf(lowerIsBetter ? lo : hi);
  const end = points.length - 1;
  const index = Math.min(selection ?? end, end);
  const current = format(vs[index]);
  const change = vs[index] - vs[0];
  const date = new Date(points[index].at).toLocaleDateString(undefined, { month:"short", day:"numeric", year:"numeric" });
  const dates = [dateLabel(points[0].at), dateLabel(points[end].at)];
  return (
    <figure className="chart-fig">
      <figcaption className="week-total"><b>{current}</b><span>{date}</span></figcaption>
      <div className="chart-plot">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`From ${format(vs[0])} to ${format(vs[end])}, best ${format(vs[best])}`}>
          <defs>
            <linearGradient id={fill} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={TOP} y2={BASE}>
              <stop offset="0" stopColor="var(--accent)" stopOpacity=".16" />
              <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <Grid ticks={ticks} y={y} format={format} right={right} />
          <path d={`${d} L${x(end)},${BASE} L${x(0)},${BASE} Z`} fill={`url(#${fill})`} />
          <line x1={x(index)} x2={x(index)} y1={y(vs[index])} y2={BASE} className="guide" />
          <path d={d} className="line" />
          {vs.map((v, i) => (vs.length < 20 || i === best || i === end) &&
            <circle key={i} cx={x(i)} cy={y(v)} r={i === best ? 5 : 3} className={i === best ? "pt best" : "pt"} />)}
          <circle cx={x(index)} cy={y(vs[index])} r="7" className="pt selected" />
          <text className="axis" x="0" y={HEIGHT - 6}>{dates[0]}</text>
          {dates[0] !== dates[1] && <text className="axis" x={right} y={HEIGHT - 6} textAnchor="end">{dates[1]}</text>}
        </svg>
        <Cursor first={x(0)} last={x(end)} count={points.length} index={index} onSelect={select}
          label="Selected workout" value={date + ", " + current} />
      </div>
      <div className="chart-best">
        {lowerIsBetter || index === 0 ? <>
          <span>{dateLabel(points[best].at)}</span><b>Best {format(vs[best])}</b>
        </> : <>
          <span>Since first workout</span>
          <b>{change > 0 ? "+" : change < 0 ? "−" : ""}{format(Math.abs(change))}</b>
        </>}
      </div>
    </figure>
  );
}

// Place labels above/below the vertices to use the full phone width.
export function MuscleBalance({ groups }) {
  const ids = ["chest", "shoulders", "arms", "core", "legs", "back"];
  const counts = Object.fromEntries(groups.map(g => [g.id, g.sets]));
  const max = Math.max(1, ...ids.map(id => counts[id] || 0));
  const point = (i, radius) => [170 + Math.sin(i*Math.PI/3)*radius, 166 - Math.cos(i*Math.PI/3)*radius];
  const polygon = radius => ids.map((id,i) => point(i, radius(id))).join(" ");
  const strength = id => 120 * (counts[id] || 0) / max;
  const label = id => MUSCLES.find(m => m.id === id).name;
  return <svg className="balance" viewBox="0 0 340 332" role="img" aria-label={"Muscles worked: " + ids.filter(id => counts[id]).map(label).join(", ")}>
    <polygon points={polygon(() => 120)} fill="var(--panel-2)"/>
    {[30,60,90,120].map(r => <polygon key={r} points={polygon(() => r)} fill="none" stroke="var(--line-2)" />)}
    {ids.map((id,i) => <path key={id} d={`M170 166L${point(i,120)}`} stroke="var(--line-2)" />)}
    <polygon points={polygon(strength)} stroke="var(--fill)" fill="var(--fill)" fillOpacity=".25" strokeWidth="2.5" strokeLinejoin="round" />
    {ids.map((id,i) => {
      const [cx,cy] = point(i,strength(id)), [x,y] = point(i,120);
      return <g key={id}>
        {!!counts[id] && <circle cx={cx} cy={cy} r="5" fill="var(--fill)" stroke="var(--bg)" strokeWidth="2"/>}
        <text x={x} y={y + (y < 166 ? -19 : 30)} textAnchor="middle" fill={counts[id] ? "var(--text)" : "var(--mute)"}>{label(id)}</text>
      </g>;
    })}
  </svg>;
}
