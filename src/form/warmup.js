// Warm-up moves that keep going round: marching, circles, swings and twists. c runs from 0 to 1 once per loop.
import {v} from "./poses.js";
import {skeleton,at,arc,plant,hand,leg,reach,stride,relax,PI,sin,cos,max} from "./skeleton.js";

export function warmupPose({move:id,direction:d},c,female){
  const a=2*PI*c,p={glow:1};
  switch(id){
    case "march":{
      const lift=s=>max(0,sin(a+(s>0?0:PI)))**1.2;
      p.hip=v(0,.945-.012*lift(1)-.012*lift(-1),0);p.tilt=-.03;
      p.legs=s=>{const u=lift(s);return leg(plant(s*.115,.03+.15*u,0,.37*u),-.25*u,v(s*.04,.5,1));};
      p.arms=s=>{const swing=.62*sin(a+(s>0?PI:0));return reach(arc(swing,s*.17),arc(swing+1.45,-s*.05));};
      break;
    }
    case "armcircles":
      p.arms=s=>{const out=v(s,.02+.27*sin(a),.06+.27*cos(a)).normalize();return reach(out,out,v(0,0,s));};
      break;
    case "torsotwist":
      p.hip=v(0,.93,0);p.twist=.72*sin(a);
      p.legs=s=>leg(plant(s*.17,.02),0,v(s*.2,.4,1));
      p.arms=(s,sh,{local,side})=>hand(local(.4,.3,s*.075),side.clone().multiplyScalar(s).add(v(0,-.25,0)));
      break;
    case "legswing":{
      const swing=.2+.72*sin(a);
      p.sidewall=-d*.63;p.tilt=-.05*sin(a);
      p.legs=s=>s===d?stride(arc(swing,d*.03),arc(swing-.32-.3*max(0,-sin(a)),d*.03),.1-.3*sin(a)):leg(plant(-d*.1,.01));
      p.arms=(s,sh)=>s===d?reach(arc(-.35*sin(a),d*.25),arc(-.35*sin(a)+.25,d*.2)):hand(v(-d*.6,1.24,.12),v(s*.2,-1,-.3));
      break;
    }
    case "hipcircle":
      p.hip=v(.075*cos(a),.925,.06*sin(a));p.tilt=.13*sin(a);p.roll=.16*cos(a);
      p.legs=s=>leg(plant(s*.2,.02),0,v(s*.25,.4,1));
      p.arms=(s,sh,{local})=>hand(local(.085,.045,s*.185),v(s,.05,-.35));
      break;
    default:throw Error("Missing warm-up "+id);
  }
  p.arms??=relax;
  const pose=skeleton(c,female,p);
  // Open hands: the wall hand lies flat, the others follow the forearm or rest on the hips.
  for(const limb of pose.limbs){
    const {s,grip,elbow}=limb;
    limb.fingers=grip.clone().sub(elbow).normalize();
    limb.palm=v(-s,0,.08);
    if(id==="legswing"&&s!==d){limb.fingers=v(0,1,.25).normalize();limb.palm=v(s,0,0);}
    if(id==="armcircles"){limb.palm=v(0,-1,0);}
    if(id==="hipcircle"){limb.fingers=v(-s*.35,-.55,1).normalize();limb.palm=v(-s,0,0);}
    if(id==="torsotwist"){limb.fingers=pose.side.clone().multiplyScalar(-s);limb.palm=pose.front.clone().multiplyScalar(-1);}
  }
  return pose;
}
