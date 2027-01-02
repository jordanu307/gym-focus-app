// A list you can put in any order: press and hold a row, or take the handle right away, then drag and let go.
// Works with a finger, a mouse, and the arrow keys on a handle.
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Sheet from "./Sheet.jsx";
import Thumb from "./Thumb.jsx";
import { IconGrip } from "./icons.jsx";
import { dropAt } from "../lib/order.js";
import { haptic } from "../lib/haptics.js";

const HOLD = 280, SLIP = 9; // how long a press takes to pick a row up, and how far a finger may drift before it's a scroll
const scroller = (el) => { for (let x = el; x; x = x.parentElement) if (/auto|scroll/.test(getComputedStyle(x).overflowY)) return x; return document.scrollingElement; };
// Letting go after a drag would also press whatever is under your finger. This swallows that one press.
function skipClick() {
  const eat = (e) => { e.preventDefault(); e.stopPropagation(); done(); }, done = () => { clearTimeout(t); window.removeEventListener("click", eat, true); }, t = setTimeout(done, 300);
  window.addEventListener("click", eat, true);
}

// list goes on the element around the rows, row(i) on each row, hold(i) on the part you can press and hold, and handle(i, name)
// on the grip. onMove(from, to) is called once, when you let go. `held` is the row in the air, so tall rows can fold up small
// while you drag: whatever changes size, the row you hold stays under your finger.
export function useReorder(count, onMove) {
  const rows = useRef([]), around = useRef(null), drag = useRef(null), stop = useRef(null), [held, lift] = useState(null);
  useEffect(() => () => stop.current?.(), []);
  const list = useCallback((el) => {
    around.current = el;
    if (!el) return;
    // A finger on a phone scrolls the page unless this says no, and it has to be listening before the touch starts.
    const still = (e) => { if (drag.current && e.cancelable) e.preventDefault(); }, menu = (e) => { if (drag.current) e.preventDefault(); }, ghost = (e) => e.preventDefault();
    el.addEventListener("touchmove", still, { passive: false }); el.addEventListener("contextmenu", menu); el.addEventListener("dragstart", ghost);
    return () => { around.current = null; el.removeEventListener("touchmove", still); el.removeEventListener("contextmenu", menu); el.removeEventListener("dragstart", ghost); };
  }, []);

  const start = (i, y) => {
    const box = scroller(around.current), at = () => rows.current.slice(0, count).map((el) => el.getBoundingClientRect()), was = rows.current[i].getBoundingClientRect().top;
    const d = drag.current = { y, to: i }; haptic();
    flushSync(() => lift(i));
    // The rows may be smaller now. Scroll so yours is where it was, and make room above if the page can't scroll that far.
    box.scrollTop += rows.current[i].getBoundingClientRect().top - was;
    const gap = was - rows.current[i].getBoundingClientRect().top;
    if (gap > 1) around.current.style.paddingTop = gap + "px";
    const from = box.scrollTop, boxes = at(), tops = boxes.map((b) => b.top), heights = boxes.map((b) => b.height), size = heights[i] + (boxes[1] ? boxes[1].top - boxes[0].bottom : 0);
    const place = () => {
      const rolled = box.scrollTop - from, dy = d.y - y + rolled, to = dropAt(tops, heights, i, dy);
      if (to !== d.to) { d.to = to; haptic(); }
      rows.current.forEach((el, k) => { if (el) el.style.transform = k === i ? `translateY(${dy}px)` : k > i && k <= to ? `translateY(${-size}px)` : k < i && k >= to ? `translateY(${size}px)` : ""; });
    };
    // Near the top or bottom of a long list, it scrolls along until the list ends.
    const roll = setInterval(() => {
      const b = box.getBoundingClientRect(), up = Math.max(0, b.top), low = Math.min(innerHeight, b.bottom), rolled = box.scrollTop - from;
      const by = d.y < up + 60 && tops[0] - rolled < up + 20 ? -9 : d.y > low - 60 && tops.at(-1) + heights.at(-1) - rolled > low - 20 ? 9 : 0;
      if (by) { box.scrollTop += by; place(); }
    }, 16);
    d.move = (now) => { d.y = now; place(); };
    d.end = (done) => {
      const to = done ? d.to : i, rolled = box.scrollTop - from, spot = (to > i ? tops[to] + heights[to] - heights[i] : tops[to]) - rolled;
      clearInterval(roll); drag.current = null;
      rows.current.forEach((el) => { if (el) el.style.transform = ""; }); around.current.style.paddingTop = "";
      flushSync(() => { lift(null); if (to !== i) onMove(i, to); });
      if (to !== i) haptic("success");
      const el = rows.current[to]; if (el) box.scrollTop += el.getBoundingClientRect().top - spot;
    };
    place();
  };

  // wait: press and hold. Without it (the grip) the row comes along right away.
  const press = (i, wait) => (e) => {
    if (e.button > 0 || stop.current || count < 2 || (wait && e.target.closest("input, textarea, select, [data-still]"))) return;
    const x = e.clientX, y = e.clientY, mouse = e.pointerType === "mouse"; let now = y;
    const begin = () => { clearTimeout(timer); if (!drag.current) start(i, now); }, timer = wait ? setTimeout(begin, HOLD) : 0;
    const move = (m) => {
      now = m.clientY;
      if (drag.current) { m.preventDefault(); return drag.current.move(now); }
      if (Math.hypot(m.clientX - x, now - y) > SLIP) { if (mouse) { now = y; begin(); drag.current.move(m.clientY); } else stop.current(); }
    };
    const end = (done) => { const d = drag.current; stop.current(); if (d) { skipClick(); d.end(done); } }, up = () => end(true), cancel = () => end(false), key = (k) => { if (k.key === "Escape" && drag.current) { k.stopPropagation(); end(false); } };
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cancel); window.addEventListener("keydown", key, true);
    stop.current = () => { clearTimeout(timer); stop.current = null; window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); window.removeEventListener("keydown", key, true); };
    if (!wait) { e.preventDefault(); e.stopPropagation(); begin(); }
  };

  const row = (i) => ({ ref: (el) => { rows.current[i] = el; }, className: "drag-row" + (held === null ? "" : i === held ? " held" : " making-room") });
  const hold = (i) => ({ onPointerDown: press(i, true), "data-hold": "" });
  const handle = (i, name) => ({
    className: "drag-handle", "aria-label": `Move ${name}. Number ${i + 1} of ${count}`, onPointerDown: press(i),
    onKeyDown: (e) => { const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : -1; if (to < 0 || to >= count) return; e.preventDefault(); haptic(); flushSync(() => onMove(i, to)); around.current?.querySelectorAll(".drag-handle")[to]?.focus(); },
  });
  return { list, row, hold, handle, held };
}

// items: [{ key, e, name, note }]
export default function OrderSheet({ items, onMove, onClose }) {
  const { list, row, hold, handle } = useReorder(items.length, onMove);
  return <Sheet title="Change order" onClose={onClose} foot={<button className="btn accent wide" onClick={onClose}>Done</button>}>
    <ul className="drag-list" ref={list}>{items.map((x, i) => <li key={x.key} {...row(i)} {...hold(i)}>
      <Thumb e={x.e} size={52} /><span><b>{x.name}</b>{x.note && <small>{x.note}</small>}</span>
      <button {...handle(i, x.name)}><IconGrip size={24} /></button></li>)}</ul>
  </Sheet>;
}
