// Metres. X along the bar, Y up, Z towards the athlete's toes.
import { Vector3 } from "three";

export const v = (x=0,y=0,z=0) => new Vector3(x,y,z);
export const sides = [-1,1];
export const lifts = [
  {id:"bench", name:"Bench press", gear:"Barbell", target:"Chest", angle:42, pitch:21,
    cues:["Lower toward mid-chest. Keep wrists over elbows.", "Press up and slightly back over the shoulders."]},
  {id:"squat", name:"Back squat", gear:"Barbell", target:"Quads", angle:37, pitch:7,
    cues:["Keep the bar over mid-foot as the hips descend.", "Keep the heels down. Lift the chest and hips together."]},
  {id:"curl", name:"Biceps curl", gear:"Dumbbells", target:"Biceps", angle:31, pitch:7,
    cues:["Bend both elbows without swinging the torso.", "Lower slowly, keeping the upper arms still."]},
  {id:"hip", name:"Hip thrust", gear:"Barbell", target:"Glutes", angle:71, pitch:17,
    cues:["Drive through the heels. Finish with the hips level.", "Lower the hips with the upper back supported."]},
  {id:"lat", name:"Lat pulldown", gear:"Cable", target:"Lats", angle:145, pitch:8,
    cues:["Drive the elbows down toward the ribs.", "Let the arms lengthen without lifting off the seat."]},
];

export const benchTop = .425;
// How far the middle of the body is above whatever it lies on, so the back rests on the floor. A bench pad gives a little, so it sits 1 cm closer.
export const LIE = .124;
export const pivot = v(0,benchTop,-.49);
export const outlet = v(0,2.09,.112);
export const lengths = {thigh:.438, shin:.432, arm:.314, forearm:.346, torso:.545};

// Intersect two spheres. The pole chooses which way the joint bends.
// Leave out-of-reach poses visible in the length tests instead of stretching a bone.
export function joint(start,end,a,b,pole) {
  const d = start.distanceTo(end);
  const axis = end.clone().sub(start).normalize();
  const along = (a*a - b*b + d*d)/(2*d);
  const bend = pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  return start.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
}
const {thigh,shin,arm,forearm,torso} = lengths;
const {sin,cos} = Math;
export function pose(id,t,female=false) {
  const width = female ? .181 : .206;
  const pelvis = female ? .107 : .096;
  let hip=v(0,.953,0), tilt=0, bar, foot=.142, toe=.04, head=0;
  if (id==="squat") {
    const shank=.106+.53*t, femur=.146+1.532*t;
    hip=v(0,.087+shin*cos(shank)+thigh*cos(femur),shin*sin(shank)-thigh*sin(femur));
    // High bar stays over the same point on the foot throughout the rep.
    tilt=Math.asin((hip.z-.044)/Math.hypot(.548,.085))-Math.atan2(.085,.548);
    head=-tilt*.66;
    foot=.182; toe=0;
  } else if (id==="bench") {
    hip=v(0,benchTop+.106,.168);
    tilt=1.562; foot=.205; toe=.621;
  } else if (id==="hip") {
    tilt=Math.PI/2-.68*(1-t); foot=.166; toe=.418;
    head=-.29;
  } else if (id==="lat") {
    hip=v(0,.556,0); tilt=.181; foot=.139; toe=.478;
  }
  const up=v(0,cos(tilt),-sin(tilt)), front=v(0,sin(tilt),cos(tilt));
  if(id==="hip") hip=pivot.clone().addScaledVector(up,-.46).addScaledVector(front,.108);
  const local=(height,depth=0)=>hip.clone().addScaledVector(up,height).addScaledVector(front,depth);
  const shoulder=local(torso);
  if(id==="bench") bar=shoulder.clone().add(v(0,.622-.468*t,.009+.151*t));
  // The pad settles between the thighs and torso as the hips flex.
  if(id==="hip") bar=hip.clone().add(v(0,.17+.048*(1-t),.014));
  if(id==="squat") bar=local(.548,-.085);
  let stackLift;
  if(id==="lat") {
    const reach=female?.62:.63;
    const start=shoulder.clone().add(v(0,reach,.135));
    bar=start.clone().add(v(0,-(reach+.011)*t,.051*t+.06*sin(Math.PI*t)));
    stackLift=bar.distanceTo(outlet)-start.distanceTo(outlet);
  }
  const limbs=sides.map(s=>{
    const socket=hip.clone().add(v(pelvis*s)), ankle=v(foot*s,.087,toe);
    const knee=joint(socket,ankle,thigh,shin,v(s*(id==="squat"?.21:.064),.62,1));
    const shoulderJoint=shoulder.clone().add(v(width*s));
    let grip,elbow,pole;
    if(id==="curl") {
      elbow=shoulderJoint.clone().add(v(.056*s,-Math.sqrt(arm*arm-.056**2),0));
      const a=.16+2.22*t;
      const out=.034*(1-t);
      const radius=Math.sqrt(forearm**2-out**2);
      grip=elbow.clone().add(v(s*out,-radius*cos(a),radius*sin(a)));
    } else {
      const half={bench:.394,squat:.394,hip:.336,lat:.455}[id];
      grip=bar.clone().add(v(half*s,id==="lat"?-.042:0,0));
      if(id==="bench") pole=v(s*.22,-1,.19);
      if(id==="hip") pole=v(s*.54,-1,-.15);
      if(id==="lat") pole=v(s*.54,-1,.28);
      if(id==="squat") pole=up.clone().multiplyScalar(-1).addScaledVector(front,-.42).add(v(s*.62));
      elbow=joint(shoulderJoint,grip,arm,forearm,pole);
    }
    const axis=v(1,id==="lat"?-.29*s:0,0).normalize();
    // Curls start with the thumbs forward and finish with the palms up.
    const twist=id==="curl"?8+72*Math.max(0,1-t*2.2)**2:undefined;
    return {s,socket,knee,ankle,shoulder:shoulderJoint,elbow,grip,axis,twist};
  });
  return {id,hip,tilt,head,bar,stackLift,limbs,up,front,shoulder,local};
}

export const phaseAt = cycle => .5-.5*Math.cos(cycle*Math.PI*2);
