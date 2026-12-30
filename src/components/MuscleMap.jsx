// The body from the front and the back. Trained muscles are colored in; darker means more sets.
import { Figure } from "./BodyMap.jsx";
import { frontRegions, backRegions } from "../data/muscleRegions.js";
import { shade } from "../lib/muscles.js";
import "./muscle-map.css";

export default function MuscleMap({ regions, label }) {
  const max = Math.max(0, ...Object.values(regions));
  const state = (id) => "heat-" + shade(regions[id], max);
  return (
    <div className="muscle-map" role="img" aria-label={label}>
      {[frontRegions, backRegions].map((detail, i) => (
        <svg key={i} viewBox="78 0 204 400" aria-hidden="true">
          <Figure compact rear={i === 1} detail={detail} state={state} />
        </svg>
      ))}
    </div>
  );
}

export function MuscleRows({ groups, selected, onSelect }) {
  return (
    <ul className="muscle-rows">
      {groups.map((g) => {
        const inside = <><span>{g.name}</span>
          {onSelect && <i className="group-track"><i className={"bg-" + g.id} style={{width: g.sets / groups[0].sets * 100 + "%"}} /></i>}<b>{g.sets}</b><small>{g.sets === 1 ? "set" : "sets"}</small></>;
        return <li key={g.id}>{onSelect
          ? <button aria-pressed={selected === g.id} onClick={() => onSelect(selected === g.id ? null : g.id)}>{inside}</button>
          : <div>{inside}</div>}</li>;
      })}
    </ul>
  );
}
