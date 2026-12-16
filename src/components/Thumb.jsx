// Round exercise picture: the figure mid-rep with its equipment, tinted with the muscle group's color,
// plus a small badge saying what the weight is (barbell, dumbbell, kettlebell, cable, machine...).
import { filmFor } from "../data/films.js";
import { EquipIcon, Pose } from "./Motion.jsx";

const BADGE = new Set(["Barbell", "EZ bar", "Smith Machine", "Dumbbell", "Kettlebell", "Cable", "Machine", "Band", "Medicine ball"]);

export default function Thumb({ e, size = 44, badge = true }) {
  const film = filmFor(e);
  return (
    <span className={"thumb-wrap mc-" + e.muscle} style={{ width: size, height: size }} aria-hidden="true">
      <span className="thumb" style={{ width: size, height: size }}>
        {film ? <img loading="lazy" src={`./forms/${film.id}.jpg`} width={size} height={size} style={{ objectFit: "cover" }} alt="" /> : <Pose e={e} />}
      </span>
      {badge && size >= 40 && BADGE.has(e.equipment) && <span className="equip-badge"><EquipIcon equipment={e.equipment} size={Math.round(size * 0.26)} /></span>}
    </span>
  );
}
