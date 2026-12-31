// Exact parts of the muscles you picked, like upper chest or the long head of the biceps. None picked means all of it.
import { BUILD } from "../lib/goals.js";
import { MuscleParts } from "./MusclePicker.jsx";

export default function SpotPicker({ muscles, value, change }) {
  return <div className="spots part-cards">{BUILD.filter((b) => muscles.includes(b.id)).map((b) => (
    <section key={b.id}><h3>{b.label}</h3><MuscleParts muscle={b.id} value={value} change={change} /></section>
  ))}</div>;
}
