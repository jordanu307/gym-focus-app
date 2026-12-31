// The body from the front and the back. Darker means more: more work, or a higher strength score.
import { Figure } from "./BodyMap.jsx";
import { frontRegions, backRegions } from "../data/muscleRegions.js";
import { shade } from "../lib/muscles.js";
import "./muscle-map.css";

export default function MuscleMap({ regions, label, max: top }) {
  const max = top ?? Math.max(0, ...Object.values(regions));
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
