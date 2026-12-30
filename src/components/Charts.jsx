import { useEffect, useId, useRef, useState } from "react";
import { MUSCLES } from "../data/exercises.js";
import { fmtDuration } from "../lib/stats.js";

const ORDER = [...MUSCLES.map(m => m.id), "other"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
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

export function DayStack({ days, average, todayIndex = -1 }) {
  const [selected, select] = useState(null);
  const plot = useRef(null);
  const day = days[selected];
  const right = WIDTH - 48, col = right / 7, bw = 25;
  const ticks = timeScale(Math.max(...days.map(d => d.ms)));
  const y = ms => BASE - ms / ticks.at(-1) * (BASE - TOP);
  // Leave room for the average label when it falls near a grid line.
  const grid = ticks.filter(t => !average || Math.abs(y(t) - y(average)) > 17);
  const fromLeft = selected < 4;
  const edge = (selected + (fromLeft ? 1 : 0)) * col / WIDTH * 100;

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

  return (
    <div className="day-plot" ref={plot}>
      <svg className="daystack" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <Grid ticks={grid} y={y} format={timeAxis(ticks)} right={right} />
        {average > 0 && <g className="daily-mean">
          <line x1="0" x2={right} y1={y(average)} y2={y(average)} />
          <text x={WIDTH - 2} y={y(average) + 4} textAnchor="end">avg</text>
        </g>}
        {days.map((d, i) => {
          const cx = (i + .5) * col;
          let total = 0;
          return <g key={i} className={day && selected !== i ? "faded" : ""}>
            {ORDER.filter(m => d.parts[m] > 0).map(m => {
              const bottom = y(total);
              total += d.parts[m];
              const height = bottom - y(total);
              const gap = bottom === BASE ? 0 : Math.min(2, height / 4);
              return <rect key={m} x={cx - bw / 2} y={y(total)} width={bw} height={height - gap}
                rx={Math.min(5, height / 4)} className={"fill-" + m} />;
            })}
            {!d.ms && <circle cx={cx} cy={BASE - 3} r="3" fill="var(--line-2)" />}
            <text x={cx} y={HEIGHT - 8} textAnchor="middle" className={"axis day" + (i === (selected ?? todayIndex) ? " today" : "")}>{DAYS[i]}</text>
          </g>;
        })}
      </svg>
      <div className="day-taps" style={{width: right / WIDTH * 100 + "%"}}>
        {days.map((d, i) => <button key={d.day} aria-label={DAYS[i] + " " + dateLabel(d.day) + ", " + fmtDuration(d.ms)}
          aria-pressed={selected === i} onClick={() => select(selected === i ? null : i)} />)}
      </div>
      <div role="status" aria-atomic="true">
        {day && <div key={day.day} className="day-detail" style={fromLeft ? {left: edge + "%"} : {right: 100 - edge + "%"}}>
          <div><strong>{DAYS[selected]}, {dateLabel(day.day)}</strong><b>{fmtDuration(day.ms)}</b></div>
          <p>{day.sessions ? day.sessions + (day.sessions === 1 ? " workout" : " workouts") : "No workouts"}</p>
          {byTime(day.parts).map(([id, ms]) =>
            <div key={id}><i className={"dot bg-" + id} />{muscleName(id)}<b>{fmtDuration(ms)}</b></div>)}
        </div>}
      </div>
    </div>
  );
}

export function MuscleTime({ parts, total, label }) {
  const entries = byTime(parts);
  let offset = 0;
  return <section className="card muscle-time">
    <h2 className="card-title">Time by muscle <span>{label}</span></h2>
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
      <b>{fmtDuration(total)}</b>
    </div>
    <ul>{entries.map(([id, ms]) =>
      <li key={id}><i className={"dot bg-" + id} /><strong>{muscleName(id)}</strong>
        <span>{fmtDuration(ms)}</span><span>{Math.round(ms / total * 100) || "<1"}%</span></li>)}</ul>
    <p>Estimated from timed sets and working sets, including rest.</p>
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

export function WeekBars({ values, axis, time, format }) {
  const [selection, select] = useState(null);
  const end = values.length - 1, index = selection ?? end;
  const current = values[index];
  const date = current.label + " – " + current.end;
  const right = WIDTH - 48, col = right / values.length, bw = Math.min(28, col * .62);
  const peak = Math.max(1, ...values.map(v => v.value));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(peak)) - 1);
  const half = Math.ceil(peak / 2 / step) * step;
  const ticks = time ? timeScale(peak) : [0, half, 2 * half];
  const y = value => BASE - value / ticks.at(-1) * (BASE - TOP);
  return (
    <figure className="chart-fig">
      <figcaption className="week-total"><b>{format(current.value)}</b><span aria-live="polite">{date}</span></figcaption>
      <div className="chart-plot">
        <svg className="weekbars" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={values.map(v => `${v.label}: ${axis(v.value)}`).join(", ")}>
          <Grid ticks={ticks} y={y} format={time ? timeAxis(ticks) : axis} right={right} />
          <line x1={(index + .5)*col} x2={(index + .5)*col} y1={TOP-4} y2={BASE} stroke="#eeedff" strokeWidth={col*.94} />
          <circle cx={(index + .5)*col} cy={TOP-9} r="4" fill="var(--accent)" />
          {values.map((v, i) => {
            const cx = (i + .5) * col;
            const height = BASE - y(v.value);
            return <g key={i}>
              {height === 0 && <rect className={i === index ? "bar now" : "baseline-dot"} x={cx - bw/2} y={BASE-2} width={bw} height="4" rx="2" />}
              {height > 0 && <rect x={cx - bw / 2} y={y(v.value)} width={bw} height={height}
                rx={Math.min(5, height / 2)} className={i === index ? "bar now" : "bar"} />}
              {(i === 0 || i === Math.floor(end / 2) || i === end) &&
                <text x={i === 0 ? 0 : i === end ? right : cx} y={HEIGHT - 6}
                  textAnchor={i === 0 ? "start" : i === end ? "end" : "middle"} className="axis">{v.label}</text>}
            </g>;
          })}
        </svg>
        <Cursor first={col/2} last={right-col/2} count={values.length} index={index} onSelect={select}
          label="Selected week" value={date + ", " + format(current.value)} />
      </div>
    </figure>
  );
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
  const label = id => MUSCLES.find(m => m.id === id).name + " " + (counts[id] || 0);
  return <svg className="balance" viewBox="0 0 340 332" role="img" aria-label={ids.map(label).join(", ")}>
    <polygon points={polygon(() => 120)} fill="#f5f6fd"/>
    {[30,60,90,120].map(r => <polygon key={r} points={polygon(() => r)} fill="none" stroke="#d9ddec" />)}
    {ids.map((id,i) => <path key={id} d={`M170 166L${point(i,120)}`} stroke="#d9ddec" />)}
    <polygon points={polygon(strength)} stroke="#5147ce" fill="#6150f334" strokeWidth="2.5" strokeLinejoin="round" />
    {ids.map((id,i) => {
      const [cx,cy] = point(i,strength(id)), [x,y] = point(i,120);
      return <g key={id}>
        {!!counts[id] && <circle cx={cx} cy={cy} r="5" fill="#5147ce" stroke="white" strokeWidth="2"/>}
        <text x={x} y={y + (y < 166 ? -19 : 30)} textAnchor="middle" fill={counts[id] ? "#443abf" : "#61657d"}>{label(id)}</text>
      </g>;
    })}
  </svg>;
}
