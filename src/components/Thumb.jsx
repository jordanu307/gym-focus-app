// Round exercise picture: the figure mid-rep, tinted with the muscle group's color.
import { Pose } from "./Motion.jsx";

export default function Thumb({ e, size = 44 }) {
  return (
    <span className={"thumb mc-" + e.muscle} style={{ width: size, height: size }} aria-hidden="true">
      <Pose e={e} />
    </span>
  );
}
