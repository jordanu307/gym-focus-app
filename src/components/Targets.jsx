import BodyMap from "./BodyMap.jsx";
import { stretches } from "../data/stretches.js";
import { muscleName } from "../data/exercises.js";

const groups = {
  arms: ["biceps", "triceps", "forearms"], back: ["upper", "lower"],
  legs: ["quads", "hamstrings", "glutes", "calves"], shoulders: ["shoulders"],
  core: ["sides"], chest: ["chest"],
};

const areas = new Map(Object.entries(stretches).flatMap(([key, area]) =>
  area.targets.map(target => [target, key])
));

export function Athlete({ target }) {
  return <svg className="athlete" aria-hidden="true" viewBox="78 0 204 400">
    <use href={"#athlete-" + (areas.get(target) || "all")} />
  </svg>;
}

export function Targets({ e }) {
  const area = areas.get(e.target);
  const selected = area ? [area] : groups[e.muscle] || [];
  const assisting = (e.secondary || []).filter(m => groups[m]);
  const history = Object.fromEntries(assisting.flatMap(m => groups[m]).map(k => [k, true]));
  return <div className="targets">
    {[false,true].map(rear => <BodyMap key={String(rear)} compact {...{ rear, selected, history }} />)}
    <div><small>Primary</small><b>{e.target || muscleName(e.muscle)}</b>
      {!!assisting.length && <><small>Also works</small>{assisting.map(muscleName).join(" · ")}</>}
      {!selected.length && <small>No specific muscle listed</small>}
    </div>
  </div>;
}

export function MuscleChart({ values }) {
  const keys = ["chest","shoulders","arms","core","legs","back"];
  const max = Math.max(...keys.map(k => values[k] || 0));
  if (!max) return null;
  const point = (i,r) => [160 + Math.sin(i*Math.PI/3)*r, 119 - Math.cos(i*Math.PI/3)*r];
  const polygon = fn => keys.map((k,i) => point(i,fn(k))).join(" ");
  const top = keys.filter(k => values[k] === max).map(muscleName).join(" & ");
  return <section className="card radar">
    <h2 className="card-title">Muscle balance</h2><p>Most trained · <b>{top}</b></p>
    <svg viewBox="0 0 320 238" role="img" aria-label={keys.map(k => muscleName(k) + " " + (values[k] || 0)).join(", ")}>
      {[21,42,63,84].map(r => <polygon key={r} points={polygon(() => r)} fill="none" stroke="#dfe1ef" />)}
      {keys.map((k,i) => <path key={k} d={`M160 119L${point(i,84)}`} stroke="#dfe1ef" />)}
      <polygon points={polygon(k => 84*(values[k] || 0)/max)} fill="#6865f142" stroke="#544ddd" strokeWidth="2.5"/>
      {keys.map((k,i) => {
        const [x,y] = point(i,106);
        const [cx,cy] = point(i,84*(values[k] || 0)/max);
        return <g key={k}><circle cx={cx} cy={cy} r="4" fill="#544ddd" stroke="white"/>
          <text x={x} y={y+4} textAnchor="middle" fill="#323457" fontSize="13" fontWeight="600">{muscleName(k)}</text></g>;
      })}
    </svg>
    <small>Relative to your busiest group. Assisting muscles count half. Warm-ups and cardio are excluded.</small>
  </section>;
}
