// How many push-ups you can do: a slider from none to 100 and more. 100 is saved for "100 or more".
import { haptic } from "../lib/haptics.js";
import { MOST_PUSH_UPS, pushUpCount, pushUpWords } from "../lib/pushups.js";
import "../screens/film.css";

export default function PushUps({ value, change, label = "How many push-ups can you do?" }) {
  const n = pushUpCount(value), words = n == null ? "Slide to answer" : pushUpWords(n);
  return <div className="push-ups">
    <output className={n == null || n === 0 ? "words" : ""}>{words}</output>
    <input type="range" className="slider" min="0" max={MOST_PUSH_UPS} step="1" value={n ?? 0} style={{ "--played": (n ?? 0) + "%" }} aria-label={label} aria-valuetext={words}
      onChange={(e) => { const next = +e.target.value; if (Math.floor(next / 5) !== Math.floor((n ?? -1) / 5)) haptic(); change(next); }} />
    <p aria-hidden="true">{[0, 25, 50, 75, "100+"].map((x) => <span key={x}>{x}</span>)}</p>
  </div>;
}
