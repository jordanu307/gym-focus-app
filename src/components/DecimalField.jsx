import { useState } from "react";

// A number box. It keeps decimal points and trailing zeroes while you type. whole: no decimals, for reps.
// max: a number past it isn't taken. The box shakes its head and over() can say why.
export default function DecimalField({ value, change, distance = false, whole = false, max = Infinity, over, ...props }) {
  const [draft, setDraft] = useState(null);
  return <input {...props} inputMode={whole ? "numeric" : "decimal"} value={draft ?? value ?? ""}
    onChange={event => {
      const raw = event.target.value.replace(",", ".");
      if (!(whole ? /^\d{0,4}$/ : /^\d{0,5}\.?\d{0,3}$/).test(raw)) return;
      if (distance && !/^\d{0,5}\.?\d{0,3}$/.test(raw)) return;
      if (Number(raw) > max) {
        event.target.animate?.([0, -5, 5, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), 220);
        over?.(max); return;
      }
      setDraft(raw);
      change(raw === "" || raw === "." ? null : Number(raw));
    }} onBlur={() => setDraft(null)} />;
}
