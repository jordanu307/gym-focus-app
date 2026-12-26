import { KEYED, timing, neededDuration } from "./sequences.js";
import { basicRig } from "./registry.js";

export function rigFor(e) {
  const rig=basicRig(e);
  if(!rig)return;
  return resolveTiming(rig);
}

export function resolveTiming(rig){
  const {motion}=rig;
  // Keyed families set their own camera and pace.
  if(KEYED.has(motion)){
    const seq=timing(rig);
    for(const k of ["angle","pitch","duration","speed"])if(seq[k])rig[k]=seq[k];
    // Never shorter than the joints need to stay under the speed cap.
    rig.duration=Math.max(rig.duration,neededDuration(rig));
  }
  return rig;
}
