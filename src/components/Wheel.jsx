// Scroll wheels, like setting an alarm: flick a column and it stops on a number. Used for height, weight and years.
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Sheet from "./Sheet.jsx";
import { parseMetrics, switchUnits } from "../lib/stats.js";
import { haptic } from "../lib/haptics.js";
import "./wheel.css";

const ROW = 48;
export function Wheel({ label, options, value, change }) {
  const box = useRef(null), at = Math.max(0, options.findIndex(([v]) => v === value)), seen = useRef(at), rest = useRef(null);
  // Two wheels can spin at once, so each one saves with the newest numbers of the other.
  const latest = useRef(); latest.current = { value, change };
  useEffect(() => { const el = box.current; if (el && Math.round(el.scrollTop / ROW) !== at) el.scrollTop = at * ROW; seen.current = at; }, [at]);
  useEffect(() => () => clearTimeout(rest.current), []);
  const scroll = () => {
    const i = Math.max(0, Math.min(options.length - 1, Math.round(box.current.scrollTop / ROW)));
    if (i !== seen.current) { seen.current = i; haptic(); }
    // Wait until the wheel stops, so a long flick doesn't save every number on the way.
    clearTimeout(rest.current); rest.current = setTimeout(() => { const now = latest.current; if (options[i][0] !== now.value) flushSync(() => now.change(options[i][0])); }, 90);
  };
  const go = (i) => { const next = Math.max(0, Math.min(options.length - 1, i)); box.current.scrollTo({ top: next * ROW, behavior: "smooth" }); };
  const key = (e) => { const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 }[e.key]; if (by) { e.preventDefault(); const next = Math.max(0, Math.min(options.length - 1, at + by)); change(options[next][0]); } };
  return <div className="wheel" ref={box} onScroll={scroll} onKeyDown={key} tabIndex={0} role="spinbutton" aria-label={label} aria-valuemin={0} aria-valuemax={options.length - 1} aria-valuenow={at} aria-valuetext={options[at]?.[1]}>
    {options.map(([v, text], i) => <div key={v} className={i === at ? "on" : ""} onClick={() => go(i)}>{text}</div>)}
  </div>;
}
export const Wheels = ({ children, unit }) => <div className="wheels"><i aria-hidden="true" />{children}{unit && <b className="wheel-unit">{unit}</b>}</div>;

const range = (from, to, text = String) => Array.from({ length: to - from + 1 }, (_, i) => [from + i, text(from + i)]);
const FEET = range(3, 7, (n) => n + " ft"), INCHES = range(0, 11, (n) => n + " in"), CM = range(90, 230), LB = range(50, 600), KG = range(25, 275), TENTHS = range(0, 9, (n) => "." + n);

export function heightText(m) {
  const { height } = parseMetrics(m);
  if (!height) return "";
  if (m.units !== "us") return Math.round(height) + " cm";
  const inches = Math.round(height);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}
export const weightText = (m) => { const { weight } = parseMetrics(m); return weight ? +weight.toFixed(1) + (m.units === "us" ? " lb" : " kg") : ""; };

// The wheels for one measurement. `m` is the same set of fields the rest of the app keeps (units, feet, inches, height, weight).
export function MeasureWheels({ kind, m, change }) {
  const us = m.units === "us", { height, weight } = parseMetrics(m);
  const units = <div className="plan-mode" role="group" aria-label="Units">{[["us", kind === "height" ? "Feet and inches" : "Pounds"], ["metric", kind === "height" ? "Centimeters" : "Kilograms"]].map(([id, label]) =>
    <button key={id} aria-pressed={m.units === id} onClick={() => { haptic(); change(switchUnits(m, id)); }}>{label}</button>)}</div>;
  if (kind === "height") {
    const inches = Math.round(us ? height ?? 67 : 0), cm = Math.round(us ? 0 : height ?? 170), set = (n) => change({ ...m, feet: String(Math.floor(n / 12)), inches: String(n % 12) });
    return <>{units}{us ? <Wheels key="us"><Wheel label="Feet" options={FEET} value={Math.floor(inches / 12)} change={(f) => set(f * 12 + inches % 12)} /><Wheel label="Inches" options={INCHES} value={inches % 12} change={(i) => set(Math.floor(inches / 12) * 12 + i)} /></Wheels>
      : <Wheels key="cm" unit="cm"><Wheel label="Centimeters" options={CM} value={cm} change={(n) => change({ ...m, height: String(n) })} /></Wheels>}</>;
  }
  const n = Math.round((weight ?? (us ? 150 : 68)) * 10), set = (tenths) => change({ ...m, weight: String(tenths / 10) });
  return <>{units}<Wheels key={m.units} unit={us ? "lb" : "kg"}><Wheel label={us ? "Pounds" : "Kilograms"} options={us ? LB : KG} value={Math.floor(n / 10)} change={(v) => set(v * 10 + n % 10)} />
    <Wheel label="Tenths" options={TENTHS} value={n % 10} change={(v) => set(Math.floor(n / 10) * 10 + v)} /></Wheels></>;
}

// A row that shows the number and opens its wheel.
export function MeasureRow({ kind, m, change }) {
  const [draft, open] = useState(null), title = kind === "height" ? "Height" : "Weight", text = kind === "height" ? heightText(m) : weightText(m);
  // Opening the wheel on a number and pressing Done keeps that number, even if you never scrolled.
  const start = () => { haptic(); const us = m.units === "us"; open(text ? m : { ...m, ...(kind === "height" ? (us ? { feet: "5", inches: "7" } : { height: "170" }) : { weight: us ? "150" : "68" }) }); };
  return <><button type="button" className="line" onClick={start} aria-label={text ? `${title}, ${text}` : `Add ${title.toLowerCase()}`}><span>{title}</span>{text ? <b>{text}</b> : <em>Add</em>}</button>
    {draft && <Sheet title={title} onClose={() => open(null)} foot={<div className="foot-row"><button className="btn panel" onClick={() => { change({ ...m, units: draft.units, ...(kind === "height" ? { feet: "", inches: "", height: "" } : { weight: "" }) }); open(null); }}>Clear</button>
      <button className="btn accent" onClick={() => { haptic("success"); change(draft); open(null); }}>Done</button></div>}><MeasureWheels kind={kind} m={draft} change={open} /></Sheet>}</>;
}

// "How long have you trained?" in years. It's saved as the year you started, so it counts up by itself.
export const yearsText = (since, now = new Date().getFullYear()) => { const n = now - since; return !since ? "" : n < 1 ? "Less than a year" : n === 1 ? "1 year" : n + " years"; };
export function YearsRow({ since, change }) {
  const now = new Date().getFullYear(), [n, open] = useState(null);
  return <><button type="button" className="line" onClick={() => { haptic(); open(since ? Math.max(0, now - since) : 1); }}><span>Training for</span>{since ? <b>{yearsText(since)}</b> : <em>Add</em>}</button>
    {n !== null && <Sheet title="How long have you trained?" onClose={() => open(null)} foot={<div className="foot-row"><button className="btn panel" onClick={() => { change(""); open(null); }}>Clear</button><button className="btn accent" onClick={() => { haptic("success"); change(String(now - n)); open(null); }}>Done</button></div>}>
      <Wheels><Wheel label="Years" options={range(0, 50, (x) => (x ? x === 1 ? "1 year" : x + " years" : "Less than a year"))} value={n} change={open} /></Wheels></Sheet>}</>;
}
