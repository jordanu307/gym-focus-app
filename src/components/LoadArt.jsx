import { useId } from "react";
import { barLoad, usesBar } from "../lib/goals.js";
import { fmtWeight } from "../lib/stats.js";

// Height and thickness of each plate, roughly to scale.
const SIZE = {
  lb: { 45: [150, 17], 35: [128, 15], 25: [106, 13], 10: [78, 10], 5: [60, 8], 2.5: [46, 7] },
  kg: { 25: [150, 18], 20: [150, 16], 15: [128, 14], 10: [106, 12], 5: [78, 9], 2.5: [60, 7], 1.25: [46, 6] },
};

const count = (list) => Object.entries(list.reduce((m, p) => ({ ...m, [p]: (m[p] || 0) + 1 }), {})).sort((a, b) => b[0] - a[0]).map(([p, n]) => (n > 1 ? `${n} × ${p}` : p)).join(", ");
export function plateText(now, goal, unit) {
  const { on, toAdd } = barLoad(now, goal, unit);
  return { on: count(on) || "empty bar", toAdd: count(toAdd) };
}

// The goal drawn as something you load. Solid plates are weight you can already lift for the
// goal's reps; outlined ones still have to go on. Equipment without a bar shows a weight stack.
export default function LoadArt({ e, now, goal, unit, done = false, small = false }) {
  const hatch = useId();
  if (!usesBar(e)) return <Stack now={now} goal={goal} unit={unit} done={done} small={small} />;
  const { on, toAdd } = barLoad(done ? goal : now, goal, unit);
  const plates = [...on.map((p) => ({ p, on: true })), ...toAdd.map((p) => ({ p, on: false }))];
  // Very heavy goals squeeze together rather than run off the sleeve.
  const full = plates.reduce((n, { p }) => n + SIZE[unit][p][1] + 3, 0), fit = Math.min(1, 172 / Math.max(1, full));
  let x = 96;
  return (
    <svg className={"load-art" + (small ? " small" : "") + (done ? " done" : "")} viewBox="0 0 320 170" role="img"
      aria-label={`Each side: ${count(on) || "no plates"} now${toAdd.length ? `, ${count(toAdd)} to add` : ""}`}>
      <defs><pattern id={hatch} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v6" className="hatch" /></pattern></defs>
      <rect x="0" y="81" width="84" height="8" className="bar-shaft" />
      <path d="M10 81v8M16 81v8M22 81v8M28 81v8M34 81v8M40 81v8M46 81v8M52 81v8" className="bar-knurl" />
      <rect x="92" y="77" width="204" height="16" rx="3" className="bar-sleeve" />
      <rect x="82" y="66" width="11" height="38" rx="3" className="bar-collar" />
      {plates.map(({ p, on: solid }, i) => {
        const [h, w0] = SIZE[unit][p], w = w0 * fit, at = x;
        x += w + 3 * fit;
        return (
          <g key={i} className={"plate " + (solid ? "on" : "off")} style={{ "--i": i }}>
            <rect x={at} y={85 - h / 2} width={w} height={h} rx={Math.min(4, w / 3)} fill={solid ? undefined : `url(#${hatch})`} />
            {!small && w >= 12 && h >= 100 && <text x={at + w / 2} y="85" transform={`rotate(-90 ${at + w / 2} 85)`}>{p}</text>}
          </g>
        );
      })}
      <rect x={x + 1} y="70" width="8" height="30" rx="2.5" className="bar-clip" />
    </svg>
  );
}

function Stack({ now, goal, unit, done, small }) {
  const N = 12, filled = done ? N : Math.min(N - 1, Math.floor((N * Math.min(now, goal)) / goal));
  return (
    <svg className={"load-art stack" + (small ? " small" : "") + (done ? " done" : "")} viewBox="0 0 320 170" role="img" aria-label={`${fmtWeight(Math.min(now, goal))} of ${fmtWeight(goal)} ${unit}`}>
      <path d="M96 6v158M224 6v158" className="stack-rail" />
      {Array.from({ length: N }, (_, i) => {
        const solid = i < filled;
        return <g key={i} className={"plate " + (solid ? "on" : "off")} style={{ "--i": i }}><rect x="106" y={153 - i * 13} width="108" height="10" rx="2.5" /></g>;
      })}
      {filled > 0 && <path d={`M214 ${158 - (filled - 1) * 13}h22`} className="stack-pin" />}
    </svg>
  );
}
