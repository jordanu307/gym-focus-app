// Spotter's own number pad for weight, reps and time. It slides up under the set you're on instead of the phone's keyboard:
// big keys, + and − that go up by a plate or a rep, and a button that moves to the next box or ticks the set.
// A field joins in with usePad(). One <NumberPad /> in App.jsx draws it.
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { IconArrowRight, IconBackspace, IconCheck, IconKeysDown } from "./icons.jsx";
import { nextText, stepText } from "../lib/padkeys.js";
import { haptic } from "../lib/haptics.js";
import "./number-pad.css";

let now = null, tick = 0; // the field being typed in, and a counter so the pad redraws
const subs = new Set(), ping = () => { tick++; subs.forEach((f) => f()); };
const subscribe = (f) => (subs.add(f), () => subs.delete(f));
const open = (me) => { if (now === me) return; now = me; me.fresh = true; me.replace = true; ping(); };
export const closePad = () => { if (!now) return; const { el } = now; now = null; ping(); el?.blur(); };

// field: { text, hint, type(text), step, start, max, decimal, done }. text is what's in the box, hint the grey number from
// last time, type() is what happens when you type, done() ticks the set (only on the last box of a set).
export function usePad(field) {
  const ref = useRef(null), me = (ref.current ??= { el: null, fresh: false });
  me.field = field;
  const state = useSyncExternalStore(subscribe, () => (now !== me ? 0 : me.fresh ? 2 : 1));
  useEffect(() => () => { if (now === me) closePad(); }, [me]);
  if (!field) return { on: false, props: {} };
  return { on: state > 0, touch: () => { me.fresh = me.replace = false; }, props: {
    ref: (el) => { me.el = el; if (el) el.pad = me; }, inputMode: "none", "data-pad": "", className: state ? "pad-on" + (state === 2 && field.text ? " pad-fresh" : "") : undefined,
    onFocus: (e) => { open(me); if (matchMedia("(pointer: fine)").matches) e.target.select(); },
    onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); forward(); } },
  } };
}

function press(key) {
  const me = now; if (!me) return;
  haptic();
  const text = nextText(String(me.field.text ?? ""), key, me.replace, me.field.decimal);
  me.fresh = me.replace = false; if (text != null) me.field.type(text);
  ping();
}
function bump(dir) {
  const me = now; if (!me) return;
  haptic(); me.fresh = false; me.replace = true; me.field.type(stepText(me.field, dir)); ping();
}
// The set's last box ticks it. Any other box goes to the next one.
function forward() {
  const me = now; if (!me) return;
  haptic();
  if (me.field.done) { if (me.field.done()) closePad(); return; }
  const all = [...(me.el.closest("[role=dialog], .active") || document).querySelectorAll("[data-pad]")], next = all[all.indexOf(me.el) + 1];
  if (!next) return closePad();
  next.focus({ preventScroll: true }); open(next.pad);
}

const scroller = (el) => { for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return document.scrollingElement; };

export default function NumberPad() {
  useSyncExternalStore(subscribe, () => tick);
  const me = now, box = useRef(null), hold = useRef(null), held = useRef(false);
  // Make room, and bring the row you're on above the pad.
  useLayoutEffect(() => {
    if (!me) return;
    const h = box.current.offsetHeight + (parseFloat(getComputedStyle(box.current).bottom) || 0), root = document.documentElement;
    root.style.setProperty("--pad-h", h + "px"); root.classList.add("pad-open");
    const row = (me.el.closest("tr, label") || me.el).getBoundingClientRect(), over = row.bottom - (innerHeight - h - 14);
    if (over > 0) scroller(me.el).scrollBy({ top: over, behavior: "smooth" });
    return () => root.classList.remove("pad-open");
  }, [me]);
  // A tap anywhere else puts it away. Scrolling doesn't.
  useEffect(() => {
    if (!me) return;
    let down = null;
    const start = (e) => { down = { x: e.clientX, y: e.clientY }; };
    const end = (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 && !e.target.closest?.(".number-pad, [data-pad]")) closePad(); down = null; };
    const gone = () => { down = null; }, key = (e) => { if (e.key === "Escape") { e.stopPropagation(); closePad(); } };
    document.addEventListener("pointerdown", start, true); document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", gone, true); window.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", start, true); document.removeEventListener("pointerup", end, true); document.removeEventListener("pointercancel", gone, true); window.removeEventListener("keydown", key, true); };
  }, [me]);
  const stop = () => clearTimeout(hold.current);
  useEffect(() => stop, [me]);
  if (!me) return null;

  const f = me.field, by = f.stepLabel ?? f.step;
  // Holding + − or delete keeps going, faster after a moment.
  const again = (run) => ({
    onClick: () => { if (!held.current) run(); held.current = false; },
    onPointerDown: () => { let n = 0; stop(); held.current = false; const go = () => { held.current = true; run(); hold.current = setTimeout(go, ++n > 8 ? 45 : 90); }; hold.current = setTimeout(go, 420); },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onContextMenu: (e) => e.preventDefault(),
  });
  const Digit = (n) => <button key={n} className="digit" onClick={() => press(n)}>{n}</button>;
  // mousedown would take the cursor out of the box.
  return createPortal(<div className="number-pad" role="group" aria-label={"Number pad for " + (f.name || "this box")} ref={box} onMouseDown={(e) => e.preventDefault()}>
    {["1", "2", "3"].map(Digit)}
    <button className="side" onClick={() => { haptic(); closePad(); }} aria-label="Hide number pad"><IconKeysDown size={28} /></button>
    {["4", "5", "6"].map(Digit)}
    <button className="side" aria-label={`Add ${by}`} {...again(() => bump(1))}>+{by}</button>
    {["7", "8", "9"].map(Digit)}
    <button className="side" aria-label={`Take away ${by}`} {...again(() => bump(-1))}>−{by}</button>
    {f.decimal ? <button className="bare" aria-label="Decimal point" onClick={() => press(".")}>.</button> : <span />}
    {Digit("0")}
    <button className="bare" aria-label="Delete" {...again(() => press("back"))}><IconBackspace size={30} /></button>
    <button className={"go" + (f.done ? " done" : "")} onClick={forward} aria-label={f.done ? "Tick this set" : "Next box"}>{f.done ? <IconCheck size={32} /> : <IconArrowRight size={30} />}</button>
  </div>, document.body);
}
