// "Try this workout" on a friend's post: one tap puts it in your routines, the next one starts it.
import { useMemo } from "react";
import { useStore, routineFromFriend, sameRoutine, saveRoutine, freeName } from "../lib/store.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck } from "./icons.jsx";

export default function TryWorkout({ w, onStart, main = false }) {
  const routines = useStore((s) => s.routines);
  const routine = useMemo(() => routineFromFriend(w), [w]);
  if (!routine) return null;
  const saved = routines.find((r) => sameRoutine(r, routine));
  return <div className="try-it">
    {saved ? <><span role="status"><IconCheck size={20} />In your routines</span><button className="btn accent small" onClick={() => onStart(saved)}>Start now</button></>
      : <button className={`btn ${main ? "accent" : "panel"} small wide`} onClick={() => { haptic("success"); saveRoutine({ ...routine, name: freeName(routine.name, routines) }); }}>Try this workout</button>}
  </div>;
}
