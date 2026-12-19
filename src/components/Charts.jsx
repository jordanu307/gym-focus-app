import { useId } from "react";
import { MUSCLES } from "../data/exercises.js";

const ORDER = [...MUSCLES.map(m => m.id), "other"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WIDTH = 340, TOP = 14, BASE = 144, HEIGHT = 174;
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

export function DayStack({ days, avg, todayIndex = -1 }) {
  const right = WIDTH - 52, col = right / 7, bw = 24;
  const ticks = timeScale(Math.max(avg, ...days.map(day => day.ms)));
  const y = ms => BASE - ms / ticks.at(-1) * (BASE - TOP);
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
          <text x={cx} y={HEIGHT - 6} textAnchor="middle" className={"axis day" + (i === todayIndex ? " today" : "")}>{DAYS[i]}</text>
        </g>;
      })}
      {avg > 0 && <line x1="0" x2={right} y1={y(avg)} y2={y(avg)} className="avg" />}
    </svg>
  );
}

export function WeekBars({ values, axis, time }) {
  const right = WIDTH - 52, col = right / values.length, bw = Math.min(18, col * .68);
  const peak = Math.max(1, ...values.map(v => v.value));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(peak)) - 1);
  const half = Math.ceil(peak / 2 / step) * step;
  const ticks = time ? timeScale(peak) : [0, half, 2 * half];
  const y = value => BASE - value / ticks.at(-1) * (BASE - TOP);
  return (
    <svg className="weekbars" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={values.map(v => `${v.label}: ${axis(v.value)}`).join(", ")}>
      <Grid ticks={ticks} y={y} format={time ? timeAxis(ticks) : axis} right={right} />
      {values.map((v, i) => {
        const cx = (i + .5) * col;
        const height = BASE - y(v.value);
        return <g key={i}>
          {height === 0 && <circle className="baseline-dot" cx={cx} cy={BASE} r="2.5" />}
          {height > 0 && <rect x={cx - bw / 2} y={y(v.value)} width={bw} height={height}
            rx={Math.min(5, height / 2)} className={i === values.length - 1 ? "bar now" : "bar"} />}
          {i % 3 === 1 && <text x={cx} y={HEIGHT - 6} textAnchor="middle" className="axis">{v.label}</text>}
        </g>;
      })}
    </svg>
  );
}

// Sessions are evenly spaced, oldest to newest. Label endpoints and keep a
// constant series centred instead of drawing it along the bottom edge.
export function ProgressLine({ points, format = v => v, lowerIsBetter = false }) {
  const fill = useId();
  if (points.length < 2) return <p className="muted small chart-empty">Log another session to see your progress.</p>;
  const vs = points.map(p => p.value);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const ticks = lo === hi ? [lo] : [lo, hi];
  const right = WIDTH - Math.max(56, ...ticks.map(v => String(format(v)).length * 8 + 12));
  const x = i => 8 + i * (right - 16) / (points.length - 1);
  const y = v => lo === hi ? (TOP + BASE) / 2 : BASE - 12 - (v - lo) / (hi - lo) * (BASE - TOP - 24);
  const d = vs.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const best = vs.indexOf(lowerIsBetter ? lo : hi);
  const end = points.length - 1;
  const dates = [dateLabel(points[0].at), dateLabel(points[end].at)];
  return (
    <figure className="chart-fig">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`From ${format(vs[0])} to ${format(vs[end])}, best ${format(vs[best])}`}>
        <defs>
          <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity=".16" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <Grid ticks={ticks} y={y} format={format} right={right} />
        <path d={`${d} L${x(end)},${BASE} L${x(0)},${BASE} Z`} fill={`url(#${fill})`} />
        <path d={d} className="line" />
        {vs.map((v, i) => (vs.length < 20 || i === best || i === end) &&
          <circle key={i} cx={x(i)} cy={y(v)} r={i === best ? 5 : 3} className={i === best ? "pt best" : "pt"} />)}
        <text className="axis" x="0" y={HEIGHT - 6}>{dates[0]}</text>
        {dates[0] !== dates[1] && <text className="axis" x={right} y={HEIGHT - 6} textAnchor="end">{dates[1]}</text>}
      </svg>
      <figcaption><b>Best {format(vs[best])}</b><span>{dateLabel(points[best].at)}</span></figcaption>
    </figure>
  );
}
