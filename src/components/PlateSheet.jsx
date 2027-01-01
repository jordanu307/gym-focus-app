// What to put on the bar: type a weight, see the plates for each side.
import { useState } from "react";
import Sheet from "./Sheet.jsx";
import { BARS, platesFor } from "../lib/plates.js";
import { fmtWeight } from "../lib/stats.js";
import { useStore, updateProfile } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";

// Color and height of each plate, heaviest first (the usual gym colors).
const LOOK = { 0: ["#e0374c", 96], 1: ["#2f7de1", 96], 2: ["#f0b400", 84], 3: ["#2fa35a", 70], 4: ["#f3f3f8", 56], 5: ["#e0374c", 44], 6: ["#9aa0b8", 36] };
const LB = { 45: LOOK[1], 35: LOOK[2], 25: LOOK[3], 10: LOOK[4], 5: LOOK[5], 2.5: LOOK[6] }, KG = { 25: LOOK[0], 20: LOOK[1], 15: LOOK[2], 10: LOOK[3], 5: LOOK[4], 2.5: LOOK[5], 1.25: LOOK[6] };

export default function PlateSheet({ unit, weight, name, most = Infinity, onUse, onClose }) {
  const saved = useStore((s) => s.profile.bar);
  const bar = BARS[unit].includes(saved) ? saved : BARS[unit][0];
  const [text, setText] = useState(weight ? String(fmtWeight(weight)).replace(/,/g, "") : String(bar));
  const total = Number(text.replace(",", ".")) || 0, { plates, missing, tooLight } = platesFor(total, unit, bar), step = unit === "kg" ? 2.5 : 5;
  const look = unit === "kg" ? KG : LB;
  const move = (by) => { haptic(); setText(String(Math.min(most, Math.max(bar, Math.round((total + by) * 100) / 100)))); };
  let x = 96;
  return <Sheet title="Plates" onClose={onClose} foot={onUse && <button className="btn accent wide" disabled={!total || tooLight} onClick={() => onUse(total)}>Use {fmtWeight(total)} {unit}</button>}>
    <div className="plate-weight">
      <button onClick={() => move(-step)} aria-label="Less weight">−</button>
      <label><input inputMode="decimal" value={text} onChange={(e) => { if (/^\d{0,4}([.,]\d{0,2})?$/.test(e.target.value) && Number(e.target.value.replace(",", ".")) <= most) setText(e.target.value); }} aria-label={"Total weight for " + name} /><span>{unit}</span></label>
      <button onClick={() => move(step)} aria-label="More weight">+</button>
    </div>
    <svg className="plate-bar" viewBox="0 0 330 116" role="img" aria-label={plates.length ? `Each side: ${plates.join(", ")}` : "Just the bar"}>
      <rect x="0" y="54" width="86" height="8" rx="3" fill="#9aa0b8" /><rect x="82" y="46" width="10" height="24" rx="3" fill="#7d839c" /><rect x="90" y="51" width="236" height="14" rx="4" fill="#b6bbcd" />
      {plates.map((p, i) => { const [color, h] = look[p], w = h > 80 ? 24 : 18, at = x; x += w + 2; return <g key={i}><rect x={at} y={58 - h / 2} width={w} height={h} rx="5" fill={color} stroke="#0003" /><text x={at + w / 2} y="62" textAnchor="middle" fill={color === "#f3f3f8" || color === "#f0b400" ? "#20212e" : "#fff"} fontSize={String(p).length > 2 ? 9 : 12} fontWeight="700">{p}</text></g>; })}
    </svg>
    <p className="plate-words">{tooLight ? `The bar alone is ${bar} ${unit}` : plates.length ? <>Each side: <b>{[...new Set(plates)].map((p) => { const n = plates.filter((q) => q === p).length; return n > 1 ? `${n} × ${p}` : p; }).join(", ")}</b></> : "Just the bar"}{missing > 0 && !tooLight && `, ${missing} ${unit} short`}</p>
    <div className="bar-pick" role="radiogroup" aria-label="Bar weight"><span>Bar</span>{BARS[unit].map((b) => <button key={b} role="radio" aria-checked={bar === b} onClick={() => { haptic(); updateProfile({ bar: b }); }}>{b}</button>)}</div>
  </Sheet>;
}
