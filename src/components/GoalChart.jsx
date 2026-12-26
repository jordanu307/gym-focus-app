import { fmtNum } from "../lib/stats.js";

const WEEK = 7 * 864e5;
const day = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });

// Your best set of each session (as an estimated max), and the line it's on toward the goal.
export default function GoalChart({ p, unit, now = Date.now() }) {
  const pts = p.recent;
  if (pts.length < 2) return null;
  const W = 330, H = 178, L = 6, R = 324, top = 30, bottom = 146;
  const from = pts[0].at, last = pts[pts.length - 1];
  const end = p.at ? Math.max(p.at, now + WEEK) : now + 2 * WEEK;
  const lo = Math.min(...pts.map((q) => q.max)), hi = Math.max(p.target, ...pts.map((q) => q.max)), span = (hi - lo) || 1;
  const x = (t) => L + 6 + ((t - from) / (end - from)) * (R - L - 16);
  const y = (v) => bottom - 12 - ((v - lo) / span) * (bottom - top - 12);
  const line = pts.map((q, i) => `${i ? "L" : "M"}${x(q.at).toFixed(1)},${y(q.max).toFixed(1)}`).join("");
  return (
    <figure className="goal-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Estimated max from ${fmtNum(pts[0].max)} to ${fmtNum(p.current)} ${unit}. Goal ${fmtNum(p.target)} ${unit}${p.at ? `, around ${day(p.at)} at this pace` : ""}.`}>
        <line x1={L} x2={R} y1={y(p.target)} y2={y(p.target)} className="gc-goal" />
        <text x={L} y={y(p.target) - 9} className="gc-label strong">Goal, as a one-rep max: {fmtNum(p.target)} {unit}</text>
        <line x1={L} x2={R} y1={bottom} y2={bottom} className="grid" />
        <path d={`${line}L${x(last.at)},${bottom}L${x(from)},${bottom}Z`} className="gc-area" />
        {p.at && <path d={`M${x(last.at)},${y(last.max)}L${x(p.at)},${y(p.target)}`} className="gc-next" />}
        <path d={line} className="gc-line" />
        {pts.map((q) => <circle key={q.id} cx={x(q.at)} cy={y(q.max)} r="3.4" className="gc-dot" />)}
        {p.at && <circle cx={x(p.at)} cy={y(p.target)} r="6" className="gc-end" />}
        <text x={L} y={H - 12} className="gc-label">{day(from)}</text>
        {p.at && <text x={R} y={H - 12} textAnchor="end" className="gc-label strong">{day(p.at)}</text>}
        {(!p.at || x(p.at) - x(now) > 90) && x(now) > 70 && <text x={Math.min(x(now), p.at ? 999 : R - 14)} y={H - 12} textAnchor="middle" className="gc-label">Today</text>}
      </svg>
    </figure>
  );
}
