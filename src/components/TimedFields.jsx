// Minutes, seconds and, for cardio or weighted holds, miles or weight: three cells of a sets table.
import { useEffect, useState } from "react";
import DecimalField from "./DecimalField.jsx";
import { usePad } from "./NumberPad.jsx";
import { fmtWeight, milePace, setDuration, timeParts } from "../lib/stats.js";
import { maxMiles, maxSeconds, maxWeight } from "../lib/limits.js";
import { weightStart, weightStep } from "../lib/quicklog.js";

const Part = ({ text, hint, label, type, step, max, done, onBlur }) => {
  const keys = usePad({ name: label, text, hint: hint || "", step, start: step, max, type, done });
  useEffect(() => { if (!keys.on) onBlur(); }, [keys.on]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input aria-label={label} value={text} placeholder={String(hint)} {...keys.props}
    onChange={(e) => { keys.touch(); type(e.target.value); }} />;
};

// done: ticks the set from the number pad.
export default function TimedFields({ set, previous, index, change, extra, unit = "lb", done }) {
  // Preserve the typed digits until blur, including "05" and legacy entries
  // such as "90" seconds. Persist the combined value on every keystroke.
  const [draft, setDraft] = useState(null);
  const pace = milePace(set);
  const parts = timeParts(set.seconds ?? 0);
  const hint = timeParts(set.seconds == null ? previous?.seconds ?? 0 : 0);
  function edit(field, raw) {
    if (!/^\d{0,5}$/.test(raw)) return;
    const next = { ...(draft ?? parts), [field]: raw };
    const seconds = setDuration(next.minutes, next.seconds);
    if (seconds > maxSeconds()) return;
    setDraft(next);
    change({ seconds: raw === "" && !seconds ? null : seconds,
      ...(set.done && !seconds ? { done: false, doneAt: null } : {}) });
  }
  return <>
    {["minutes", "seconds"].map((field) => (
      <td key={field}><Part label={`Set ${index} ${field}`} text={String(draft?.[field] ?? (set.seconds == null ? "" : parts[field]))} hint={hint[field]}
        step={field === "minutes" ? 1 : 5} max={field === "minutes" ? maxSeconds() / 60 : 59} type={(raw) => edit(field, raw)} done={field === "seconds" && !extra ? done : null} onBlur={() => setDraft(null)} /></td>
    ))}
    {extra === "weight" && <td><DecimalField max={maxWeight({ target: "" }, unit)} value={set.weight} aria-label={`Set ${index} weight`} placeholder={previous?.weight ? fmtWeight(previous.weight) : "—"}
      change={(weight) => change({ weight })} pad={{ name: "weight", hint: previous?.weight, step: weightStep(unit), start: weightStart(unit), done }} /></td>}
    {extra === "miles" && <td><DecimalField distance max={maxMiles()} value={set.miles} aria-label={`Set ${index} miles`}
      placeholder="—" change={(miles) => change({ miles })} pad={{ name: "miles", step: 0.1, start: 1, done }} />
      {pace && <small className="interval-pace">{pace}/mi</small>}
    </td>}
  </>;
}
