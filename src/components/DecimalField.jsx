import { useState } from "react";

// A number box. It keeps decimal points and trailing zeroes while you type. whole: no decimals, for reps.
export default function DecimalField({ value, change, distance = false, whole = false, ...props }) {
  const [draft, setDraft] = useState(null);
  return <input {...props} inputMode={whole ? "numeric" : "decimal"} value={draft ?? value ?? ""}
    onChange={event => {
      const raw = event.target.value.replace(",", ".");
      if (!(whole ? /^\d{0,4}$/ : /^\d*\.?\d*$/).test(raw)) return;
      if (distance && !/^\d{0,5}\.?\d{0,3}$/.test(raw)) return;
      setDraft(raw);
      change(raw === "" || raw === "." ? null : Number(raw));
    }} onBlur={() => setDraft(null)} />;
}
