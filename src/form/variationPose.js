import {events} from "./events.js";
import {athletics} from "./athletics.js";
import {suspension} from "./suspension.js";
import {resistance} from "./resistance.js";
import {lower} from "./lower.js";
import {upper} from "./upper.js";
import {weightlifting} from "./weightlifting.js";

const motions={...upper,...lower,...resistance,...suspension,...athletics,...events};

export function variationPose(r,c,female) {
  if(r.motion==="olympic")return weightlifting(r,c,female);
  const pose=motions[r.motion];
  if(!pose)throw Error("Unmapped exercise "+r.id);
  return pose(c,female,r);
}
