import { Athlete } from "./Targets.jsx";
import { EquipIcon } from "./Motion.jsx";

const BADGE = new Set(["Barbell", "EZ bar", "Smith Machine", "Dumbbell", "Kettlebell", "Cable", "Machine", "Band", "Medicine ball"]);

export default function Thumb({ e, size = 44, badge = true }) {
  return (
    <span className="thumb-wrap" style={{ width: size, height: size }} aria-hidden="true">
      <span className="thumb athlete-thumb" style={{ width: size, height: size }}>
        <Athlete target={e.target} />
      </span>
      {badge && size >= 40 && BADGE.has(e.equipment) && <span className="equip-badge"><EquipIcon equipment={e.equipment} size={Math.round(size * 0.26)} /></span>}
    </span>
  );
}
