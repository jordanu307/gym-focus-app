import {library} from "./stretches.js";

// Opening view in degrees, mirrored for right-side holds.
const views = {
  chest:[52,9],goalpost:[26,10],clasp:[138,11], shoulders:[-20,10],hug:[28,11],shelf:[66,13],
  biceps:[26,8],palms:[129,10],wide:[26,12], forearms:[52,14],palm:[59,13],prayer:[31,12],
  sides:[12,7],crescent:[15,7],chairsides:[21,10], quads:[106,9],sidequad:[112,24],chairquad:[58,10],
  inner:[15,24],shift:[22,10],widechair:[30,17], tilt:[8,6],upper:[29,16],round:[55,10],chairreach:[26,9],
  lower:[61,26],double:[53,24],cat:[75,12], triceps:[152,8],seatedtri:[143,11],elbowwall:[114,10],
  glutes:[66,39],chairfour:[34,24],glutehug:[33,19], hamstrings:[61,19],chairham:[54,13],hinge:[61,13],
  calves:[107,10],soleus:[109,11],towel:[51,18],
};

export function stretchRig(move,side) {
  const {name,targets,both}=library[move];
  const [angle,pitch]=views[move];
  const direction=!both && side==="Right"?-1:1;
  return {id:"stretch-"+move+direction,name,move,motion:"stretch",target:move==="tilt"?"Traps":move==="chairreach"?"Lats":targets[0],
    angle:angle*direction,pitch,direction,duration:6800,has:()=>false};
}
