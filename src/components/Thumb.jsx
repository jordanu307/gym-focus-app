// Local video poster or equipment icon.
import { filmFor } from "../data/films.js";
import { IconBody } from "./icons.jsx";
import { EquipIcon } from "./Motion.jsx";

const BADGE = new Set(["Barbell", "EZ bar", "Smith Machine", "Dumbbell", "Kettlebell", "Cable", "Machine", "Band", "Medicine ball"]);

export default function Thumb({ e, size = 44, badge = true }) {
  const film = filmFor(e);
  return (
    <span className={"thumb-wrap mc-" + e.muscle} style={{ width: size, height: size }} aria-hidden="true">
      <span className="thumb" style={{ width: size, height: size }}>
        {film ? <img loading="lazy" src={`./forms/${film.id}.jpg`} width={size} height={size} style={{ objectFit: "cover" }} alt="" /> : BADGE.has(e.equipment) ? <EquipIcon equipment={e.equipment} size={size*.55} /> : <IconBody size={size*.56} />}
      </span>
      {film && badge && size >= 40 && BADGE.has(e.equipment) && <span className="equip-badge"><EquipIcon equipment={e.equipment} size={Math.round(size * 0.26)} /></span>}
    </span>
  );
}
