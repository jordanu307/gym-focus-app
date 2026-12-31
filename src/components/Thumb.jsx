// The little picture next to an exercise: our 3D model doing it, with the working muscle lit up.
// Exercises people make themselves have no picture, so those show the muscle on a body instead.
import { useState } from "react";
import { Athlete } from "./Targets.jsx";
import { useStore } from "../lib/store.js";
import { movePicture } from "../lib/pictures.js";

export const useFemale = () => useStore((s) => (s.profile.metrics ?? s.profile.coach?.metrics)?.gender === "female");

export default function Thumb({ e, size = 56 }) {
  const src = movePicture(e, useFemale()), [broken, fail] = useState(null);
  return <span className={"thumb-wrap thumb" + (src && broken !== src ? " photo" : " athlete-thumb")} style={{ width: size, height: size }} aria-hidden="true">
    {src && broken !== src ? <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => fail(src)} /> : <Athlete target={e.target} />}
  </span>;
}
