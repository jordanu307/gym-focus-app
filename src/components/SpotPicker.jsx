// Exact parts of the muscles you picked, like upper chest or the long head of the biceps. None picked means all of it.
import { SPOTS } from "../data/spots.js";
import { BUILD } from "../lib/goals.js";
import { haptic } from "../lib/haptics.js";

export default function SpotPicker({ muscles, value, change }) {
  const flip = (id) => { haptic(); change(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]); };
  return <div className="spots">{BUILD.filter((b) => muscles.includes(b.id)).map((b) => (
    <div key={b.id} role="group" aria-label={b.label + " parts"}>
      <h3>{b.label}</h3>
      {SPOTS[b.id].map((s) => <button key={s.id} aria-pressed={value.includes(s.id)} onClick={() => flip(s.id)}>{s.label}</button>)}
    </div>
  ))}</div>;
}
