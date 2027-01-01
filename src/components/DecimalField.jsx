import { useEffect, useState } from "react";
import { usePad } from "./NumberPad.jsx";

// A number box. It keeps decimal points and trailing zeroes while you type. whole: no decimals, for reps.
// max: a number past it isn't taken. The box shakes its head and over() can say why.
// pad: { name, hint, step, start, done } opens Spotter's number pad instead of the phone's keyboard (see NumberPad.jsx).
export default function DecimalField({ value, change, distance = false, whole = false, max = Infinity, over, pad, ...props }) {
  const [draft, setDraft] = useState(null);
  const text = String(draft ?? value ?? "");
  const take = (typed, el) => {
    const raw = typed.replace(",", ".");
    if (!(whole ? /^\d{0,4}$/ : /^\d{0,5}\.?\d{0,3}$/).test(raw)) return;
    if (distance && !/^\d{0,5}\.?\d{0,3}$/.test(raw)) return;
    if (Number(raw) > max) {
      el?.animate?.([0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 220);
      over?.(max); return;
    }
    setDraft(raw);
    change(raw === "" || raw === "." ? null : Number(raw));
  };
  const keys = usePad(pad && { ...pad, text, max, decimal: !whole, type: take });
  useEffect(() => { if (!keys.on) setDraft(null); }, [keys.on]);
  return <input {...props} inputMode={whole ? "numeric" : "decimal"} value={text} {...keys.props}
    onChange={(e) => { keys.touch?.(); take(e.target.value, e.target); }} onBlur={() => { if (!keys.on) setDraft(null); }} />;
}
