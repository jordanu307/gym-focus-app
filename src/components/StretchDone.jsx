// The end of a stretch: every spot you stretched lights up in the order you did it, the body breathes out, then a check.
// About a second and a half, once. With reduced motion on it's just the finished picture.
import { Figure } from "./BodyMap.jsx";
import { library, stretches } from "../data/stretches.js";

const areaOf = (id) => Object.keys(stretches).find((a) => stretches[a].targets.includes(library[id].glow)) || library[id].group;
export default function StretchDone({ ids }) {
  const areas = [...new Set(ids.map(areaOf))], state = (id) => { const i = areas.indexOf(id); return i < 0 ? "" : "lit lit-" + Math.min(i, 9); };
  return <div className="stretch-done" aria-hidden="true">
    <div className="body-map">{[false, true].map((rear) => <svg key={String(rear)} viewBox="78 0 204 400"><Figure compact rear={rear} state={state} /></svg>)}</div>
    <svg className="done-mark" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" /><path d="M19 33.5 28.5 43 46 23.5" pathLength="1" /></svg>
  </div>;
}
