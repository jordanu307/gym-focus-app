// How an exercise looks: our own 3D athlete, for every built-in exercise. Nothing here loads from another site.
import { basicRig } from "../form/registry.js";
import Form3D from "./Form3D.jsx";
import Thumb from "./Thumb.jsx";
import "./form-demo.css";

export default function FormDemo({ e }) {
  const rig = basicRig(e);
  // Phones that can't show 3D get a still picture.
  return rig ? <Form3D key={rig.id} rig={rig} fallback={<div className="form-demo still"><Thumb e={e} size={220} /></div>} /> : null;
}
