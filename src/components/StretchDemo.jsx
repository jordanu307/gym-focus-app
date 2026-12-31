// A stretch on the 3D figure. Only the ones near the screen keep a 3D view open.
import { useEffect, useRef, useState } from "react";
import Form3D from "./Form3D.jsx";
import { Player } from "./FormDemo.jsx";
import MuscleMap from "./MuscleMap.jsx";
import { stretchRig } from "../data/stretchRigs.js";
import { library } from "../data/stretches.js";
import { stretchFilms } from "../data/films.js";
import { frontRegions, backRegions } from "../data/muscleRegions.js";

export default function StretchDemo({ id, side, once = false, paused = false }) {
  const ref = useRef(null);
  const [near, setNear] = useState(once), [video, setVideo] = useState(false);
  const clip = !once && stretchFilms[id]; // a few stretches also have a real video
  useEffect(() => {
    if (once) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: "160px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [once]);
  const rig = stretchRig(id, side);
  return <div className="stretch-demo" ref={ref}>
    {clip && <div className="demo-choice" role="group" aria-label={library[id].name}>
      <button aria-pressed={!video} onClick={() => setVideo(false)}>3D view</button>
      <button aria-pressed={video} onClick={() => setVideo(true)}>Video</button>
    </div>}
    {video ? <Player name={library[id].name} id={clip} stretch /> : near ? <Form3D key={rig.id} rig={rig} once={once} paused={paused} fallback={<Flat id={id} />} /> : <div className="stretch-placeholder" />}
  </div>;
}

// Phones without 3D still see which muscles the stretch is for.
function Flat({ id }) {
  const words = library[id].glow.toLowerCase();
  const lit = Object.entries({ ...frontRegions, ...backRegions }).filter(([key]) => (MATCH[key] || []).some((w) => words.includes(w)));
  return <MuscleMap regions={Object.fromEntries(lit.map(([key]) => [key, 1]))} label={library[id].focus} />;
}
const MATCH = {
  neckFront: ["neck"], neckBack: ["neck"], trapTop: ["neck", "upper back"], midBack: ["upper back"], trapLow: ["upper back"], lats: ["lats"], spine: ["lower back"],
  anterior: ["shoulders"], lateral: ["shoulders"], rear: ["shoulders"], upperPec: ["chest"], pec: ["chest"], biLong: ["biceps"], biShort: ["biceps"], brachialis: ["biceps"],
  radial: ["forearms"], flexors: ["forearms"], extensors: ["forearms"], triOuter: ["triceps"], triLong: ["triceps"], triInner: ["triceps"], abs: ["abs"], oblique: ["obliques"],
  hipFlex: ["hip flexors"], adductors: ["inner thighs"], quadOuter: ["quads"], quadMid: ["quads"], quadInner: ["quads"], gluteSide: ["glutes"], gluteMax: ["glutes"],
  hamOuter: ["hamstrings"], hamInner: ["hamstrings"], gastroc: ["calves"], soleus: ["calves"],
};
