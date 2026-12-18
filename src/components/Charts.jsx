// Small SVG charts in the app's style: accent bars, quiet grid lines, muscle-colored stacks.
import { MUSCLES } from "../data/exercises.js";

const ORDER = [...MUSCLES.map((m) => m.id), "other"];
const HOUR = 3600e3;
const hoursLabel = (h) => (h % 1 ? `${Math.round(h * 60)}m` : `${h}h`);

// One week of days, each bar stacked by muscle group. days: [{ day, ms, parts: { muscle: ms } }]
export function DayStack({ days, avg, todayIndex = -1 }) {
  const W = 330, H = 170, plotW = 282, top = 10, bottom = H - 26;
  const peak = Math.max(avg, ...days.map((d) => d.ms));
  const stepH = peak > 3 * HOUR ? 2 : peak > 1.5 * HOUR ? 1 : peak > 0.75 * HOUR ? 0.5 : 0.25;
  const maxH = Math.max(stepH, Math.ceil(peak / HOUR / stepH) * stepH);
  const y = (ms) => bottom - (ms / (maxH * HOUR)) * (bottom - top);
  const col = plotW / 7, bw = Math.min(34, col - 12);
  const ticks = [];
  for (let h = stepH; h <= maxH + 1e-9; h += stepH) ticks.push(h);
  const avgY = y(avg);
  const letters = ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <svg className="daystack" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={days.map((d, i) => `${letters[i]} ${Math.round(d.ms / 60000)} minutes`).join(", ")}>
      <line x1="0" x2={plotW} y1={bottom} y2={bottom} className="grid" />
      {ticks.map((h) => (
        <g key={h}>
          <line x1="0" x2={plotW} y1={y(h * HOUR)} y2={y(h * HOUR)} className="grid" />
          {Math.abs(y(h * HOUR) - avgY) > 12 && <text x={plotW + 10} y={y(h * HOUR) + 5} className="axis">{hoursLabel(h)}</text>}
        </g>
      ))}
      {avg > 0 && <>
        <line x1="0" x2={plotW} y1={avgY} y2={avgY} className="avg" />
        <text x={plotW + 10} y={avgY + 5} className="axis">avg</text>
      </>}
      {days.map((d, i) => {
        const cx = i * col + col / 2;
        let base = bottom;
        const parts = ORDER.filter((m) => d.parts[m] > 0);
        return (
          <g key={i}>
            {!d.ms && <circle cx={cx} cy={bottom - 5} r="3.5" className="nub" />}
            {parts.map((m, j) => {
              const h = Math.max(5, bottom - y(d.parts[m]) - (j ? 3 : 0));
              const yTop = base - h - (j ? 3 : 0);
              const r = <rect key={m} x={cx - bw / 2} y={yTop} width={bw} height={h} rx={Math.min(7, h / 2)} className={"fill-" + m} />;
              base = yTop;
              return r;
            })}
            <text x={cx} y={H - 4} textAnchor="middle" className={"axis day" + (i === todayIndex ? " today" : "")}>{letters[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}

// Bars for the last few weeks. values: [{ label, value }]
export function WeekBars({ values, axis = (v) => v }) {
  const W = 330, H = 170, left = 44, top = 8, bottom = H - 24;
  const peak = Math.max(1, ...values.map((v) => v.value));
  const ys = (v) => bottom - (v / peak) * (bottom - top);
  const col = (W - left) / values.length, bw = Math.min(22, col - 8);
  return (
    <svg className="weekbars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={values.map((v) => `${v.label}: ${axis(v.value)}`).join(", ")}>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={left} x2={W} y1={ys(peak * f)} y2={ys(peak * f)} className="grid" />
          <text x={left - 8} y={ys(peak * f) + 4} textAnchor="end" className="axis">{axis(peak * f)}</text>
        </g>
      ))}
      {values.map((v, i) => {
        const x = left + i * col + (col - bw) / 2;
        const h = v.value ? Math.max(4, bottom - ys(v.value)) : 0;
        return (
          <g key={i}>
            {h > 0 && <rect x={x} y={bottom - h} width={bw} height={h} rx="4" className={i === values.length - 1 ? "bar now" : "bar"} />}
            {i % 3 === 1 && <text x={x + bw / 2} y={H - 4} textAnchor="middle" className="axis">{v.label}</text>}
          </g>
        );
      })}
    </svg>
  );
}

// Line over sessions, oldest to newest. points: [{ at, value }]
export function ProgressLine({ points, format = (v) => v, lowerIsBetter = false }) {
  if (points.length < 2) return <p className="muted small chart-empty">Log this exercise a couple more times to see a chart.</p>;
  const W = 330, H = 150, pad = 10;
  const vs = points.map((p) => p.value);
  const lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || 1;
  const x = (i) => pad + (i * (W - pad * 2)) / (points.length - 1);
  const y = (v) => pad + (1 - (v - lo) / span) * (H - pad * 2 - 10);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const best = points.reduce((b, p) => {
    const better = lowerIsBetter ? p.value < b.value : p.value > b.value;
    return better ? p : b;
  }, points[0]);
  const bi = points.indexOf(best);
  return (
    <figure className="chart-fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`From ${format(vs[0])} to ${format(vs[vs.length - 1])}, best ${format(best.value)}`}>
        <defs>
          <linearGradient id="pl-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity=".28" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${d} L${x(points.length - 1)},${H} L${x(0)},${H} Z`} fill="url(#pl-fill)" />
        <path d={d} className="line" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r={i === bi ? 5.5 : 3.2} className={i === bi ? "pt best" : "pt"} />)}
      </svg>
      <figcaption className="muted small">Best {format(best.value)} on {new Date(best.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</figcaption>
    </figure>
  );
}
