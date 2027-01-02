// A list you can put in any order by dragging the handle on the right. Works with a finger, a mouse, and the arrow keys.
import { useEffect, useRef, useState } from "react";
import Sheet from "./Sheet.jsx";
import Thumb from "./Thumb.jsx";
import { IconGrip } from "./icons.jsx";
import { dropAt } from "../lib/order.js";
import { haptic } from "../lib/haptics.js";

// Returns what each row and each handle needs. onMove(from, to) is called once, when you let go.
export function useReorder(count, onMove) {
  const rows = useRef([]), drag = useRef(null), [held, hold] = useState(null); // { from, to, dy, size }
  const stop = useRef(null);
  useEffect(() => () => stop.current?.(), []);
  const grab = (i) => (e) => {
    if (e.button > 0 || drag.current) return;
    e.preventDefault(); haptic();
    const boxes = rows.current.slice(0, count).map((el) => el.getBoundingClientRect()), box = e.currentTarget.closest(".sheet-body, .screen-body"), from = box?.scrollTop || 0, y = e.clientY;
    const d = drag.current = { from: i, to: i, y, at: y, tops: boxes.map((b) => b.top), heights: boxes.map((b) => b.height) }, size = boxes[1] ? boxes[1].top - boxes[0].top : boxes[0].height;
    const place = () => {
      const dy = d.at - y + ((box?.scrollTop || 0) - from), to = dropAt(d.tops, d.heights, i, dy);
      if (to !== d.to) { d.to = to; haptic(); }
      hold({ from: i, to, dy, size });
    };
    const move = (m) => { m.preventDefault(); d.at = m.clientY; place(); };
    // Near the top or bottom of a long list, it scrolls along.
    const roll = setInterval(() => { const b = box?.getBoundingClientRect(); if (!b) return; const by = d.at < b.top + 50 ? -8 : d.at > b.bottom - 50 ? 8 : 0; if (by) { box.scrollTop += by; place(); } }, 16);
    const end = (done) => { stop.current?.(); hold(null); if (done && d.to !== i) { haptic("success"); onMove(i, d.to); } };
    const up = () => end(true), cancel = () => end(false);
    window.addEventListener("pointermove", move, { passive: false }); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", cancel);
    stop.current = () => { clearInterval(roll); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); drag.current = null; stop.current = null; };
    place();
  };
  const row = (i) => {
    const shift = !held || i === held.from ? 0 : held.from < i && i <= held.to ? -held.size : held.to <= i && i < held.from ? held.size : 0;
    return { ref: (el) => { rows.current[i] = el; }, className: "drag-row" + (held ? i === held.from ? " held" : " making-room" : ""), style: held ? { transform: `translateY(${i === held.from ? held.dy : shift}px)` } : undefined };
  };
  const handle = (i, name) => ({
    className: "drag-handle", "aria-label": `Move ${name}. Number ${i + 1} of ${count}`, onPointerDown: grab(i),
    onKeyDown: (e) => { const to = e.key === "ArrowUp" ? i - 1 : e.key === "ArrowDown" ? i + 1 : -1; if (to < 0 || to >= count) return; e.preventDefault(); haptic(); onMove(i, to); const list = e.currentTarget.closest("ul"); requestAnimationFrame(() => list?.querySelectorAll(".drag-handle")[to]?.focus()); },
  });
  return { row, handle };
}

// items: [{ key, e, name, note }]
export default function OrderSheet({ items, onMove, onClose }) {
  const { row, handle } = useReorder(items.length, onMove);
  return <Sheet title="Change order" onClose={onClose} foot={<button className="btn accent wide" onClick={onClose}>Done</button>}>
    <ul className="drag-list">{items.map((x, i) => <li key={x.key} {...row(i)}>
      <Thumb e={x.e} size={52} /><span><b>{x.name}</b>{x.note && <small>{x.note}</small>}</span>
      <button {...handle(i, x.name)}><IconGrip size={24} /></button></li>)}</ul>
  </Sheet>;
}
