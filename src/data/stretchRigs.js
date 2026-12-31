import {library} from "./stretches.js";

// Opening view for the left side, in degrees (mirrored for the right): turn, height, and for arm and neck
// stretches the height the picture is cropped at, so the moving part fills the frame.
const views = {
  neckside:[14,4,1.02],neckdown:[52,6,1.02], shoulders:[-24,7,.86],shelf:[62,9],
  doorway:[24,7],wallchest:[-30,8],clasp:[74,7], wallbiceps:[20,8],triceps:[70,6,.86],palm:[58,10,.86],forearms:[58,10,.86],
  child:[62,20],cat:[78,10],twist:[-8,12],round:[70,7,.7],lower:[66,18], crescent:[14,6],cobra:[62,14],
  glutes:[62,24],hipflexor:[-66,9],chairfour:[32,14],inner:[22,20],shift:[14,9],
  quads:[106,8],sidequad:[112,24], hinge:[66,10],fold:[62,16],hamstrings:[66,15], calves:[104,8],soleus:[106,9],towel:[56,18],
};
const parts=["Neck","Shoulders","Lats","Chest","Front shoulders","Biceps","Triceps","Forearms","Lower back","Upper back","Obliques","Abs","Glutes","Hip flexors","Quads","Inner thighs","Hamstrings","Calves"];
// "Front shoulders" contains "Shoulders", so match the longer names first.
const read=text=>[...parts].sort((a,b)=>b.length-a.length).filter(part=>text.includes(part)&&(text=text.replace(part,""),true));

export function stretchRig(move,side) {
  const {name,glow,both}=library[move];
  const [angle,pitch,crop]=views[move];
  const direction=!both && side==="Right"?-1:1;
  return {id:"stretch-"+move+direction,name,move,motion:"stretch",target:"",glow:read(glow),both,crop,
    angle:angle*direction,pitch,direction,duration:8200,has:()=>false};
}
