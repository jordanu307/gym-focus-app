import { useId, useState } from "react";
import { MUSCLES } from "../data/exercises.js";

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

function dayLabel(ms) {
  const minutes = Math.floor(ms / MINUTE);
  if (!minutes) return "<1m";
  return minutes < 100 ? minutes + "m" : (minutes / 60).toFixed(1) + "h";
}

export function DayStack({ days, todayIndex = -1 }) {
  const right = WIDTH - 48, col = right / 7, bw = 26;
  const ticks = timeScale(Math.max(...days.map(day => day.ms)));
  const y = ms => BASE - ms / ticks.at(-1) * (BASE - TOP - 9);
  return (
    <svg className="daystack" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img"
      aria-label={days.map((d, i) => `${DAYS[i]} ${Math.round(d.ms / MINUTE)} minutes`).join(", ")}>
      <Grid ticks={ticks} y={y} format={timeAxis(ticks)} right={right} />
      {days.map((d, i) => {
        const cx = (i + .5) * col;
        let total = 0;
        return <g key={i}>
          {ORDER.filter(m => d.parts[m] > 0).map(m => {
            const bottom = y(total);
            total += d.parts[m];
            // Take the gap out of each segment without inflating short sessions.
            const height = bottom - y(total);
            const gap = bottom === BASE ? 0 : Math.min(2, height / 4);
            return <rect key={m} x={cx - bw / 2} y={y(total)} width={bw} height={height - gap}
              rx={Math.min(5, height / 4)} className={"fill-" + m} />;
          })}
          {d.ms > 0 && <text x={cx} y={y(d.ms) - 9} textAnchor="middle" className="day-value">
            {dayLabel(d.ms)}
          </text>}
          <text x={cx} y={HEIGHT - 6} textAnchor="middle" className={"axis day" + (i === todayIndex ? " today" : "")}>{DAYS[i]}</text>
        </g>;
      })}
    </svg>
  );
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
  const date = index === end ? "This week" : "Week of " + current.label;
  const right = WIDTH - 48, col = right / values.length, bw = Math.min(28, col * .62);
  const peak = Math.max(1, ...values.map(v => v.value));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(peak)) - 1);
  const half = Math.ceil(peak / 2 / step) * step;
  const ticks = time ? timeScale(peak) : [0, half, 2 * half];
  const y = value => BASE - value / ticks.at(-1) * (BASE - TOP);
  return (
    <figure className="chart-fig">
      <figcaption className="week-total"><b>{format(current.value)}</b><span>{date}</span></figcaption>
      <div className="chart-plot">
        <svg className="weekbars" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={values.map(v => `${v.label}: ${axis(v.value)}`).join(", ")}>
          <Grid ticks={ticks} y={y} format={time ? timeAxis(ticks) : axis} right={right} />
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
