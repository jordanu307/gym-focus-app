// How far an arm sinks into the body, in metres. The torso is the same stack of ovals athlete.js draws.
import {Vector3} from "three";
const rows=[[-.08,.125,.09],[-.04,.149,.109],[.025,.15,.111],[.1,.138,.1],[.18,.118,.086],[.257,.13,.099],[.343,.161,.118],[.433,.184,.122],[.509,.19,.1],[.551,.15,.08],[.6,.07,.055],[.66,.05,.045]];
const oval=(x,z,rx,rz,r)=>{const k=Math.hypot(x/(rx+r),z/(rz+r));return k>=1?0:(1-k)*Math.min(rx+r,rz+r);};
function torso(p,local,r,female){
  const {x,y,z}=local;
  if(y<rows[0][0]||y>rows.at(-1)[0])return 0;
  const i=rows.findIndex(row=>row[0]>=y)||1,a=rows[Math.max(0,i-1)],b=rows[i],u=(y-a[0])/(b[0]-a[0]||1);
  const bend=(p.arch||0)*Math.sin(Math.PI*Math.max(0,Math.min(.634,y))/.634)**2;
  return oval(x,z+bend,(a[1]+(b[1]-a[1])*u)*(female&&y>.12?.9:1),a[2]+(b[2]-a[2])*u,r);
}
function head(p,local,r){
  const q=local.clone().sub(new Vector3(0,.557,0));
  q.applyAxisAngle(new Vector3(0,0,1),-(p.headRoll||0)).applyAxisAngle(new Vector3(0,1,0),-(p.headTurn||0)).applyAxisAngle(new Vector3(1,0,0),p.head||0);
  const k=Math.hypot(q.x/(.094+r),(q.y-.2)/(.138+r),(q.z+.012)/(.118+r));
  return k>=1?0:(1-k)*(.094+r);
}
function capsule(p,a,b,ra,rb,r){
  const ab=b.clone().sub(a),t=Math.max(0,Math.min(1,p.clone().sub(a).dot(ab)/ab.lengthSq()));
  return Math.max(0,ra+(rb-ra)*t+r-p.distanceTo(a.clone().addScaledVector(ab,t)));
}
export function sink(p,female){
  const turn=p.orientation.clone().invert(),worst={depth:0};
  const hit=(depth,what)=>{if(depth>worst.depth)Object.assign(worst,{depth,what});};
  p.limbs.forEach((limb,i)=>{
    const mine=limb.s<0?"R":"L",other=p.limbs[1-i],bulk=female?.84:1;
    const spots=[["elbow",limb.elbow,.045*bulk]];
    for(const u of [.2,.4,.6,.8])spots.push(["forearm",limb.elbow.clone().lerp(limb.grip,u),(.047-.02*u)*bulk]);
    spots.push(["wrist",limb.grip,.024]);
    spots.push(["fingers",limb.grip.clone().addScaledVector(limb.fingers,.07),.008]);
    for(const u of [.7,.85])spots.push(["upper arm",limb.shoulder.clone().lerp(limb.elbow,u),.05*bulk]);
    for(const [name,point,r] of spots){
      const local=point.clone().sub(p.hip).applyQuaternion(turn);
      hit(torso(p,local,r,female),mine+" "+name+" in torso");
      hit(head(p,local,r),mine+" "+name+" in head");
      for(const leg of p.limbs){
        hit(capsule(point,leg.socket,leg.knee,.09,.066,r)-(name==="elbow"||name==="upper arm"?.01:0),mine+" "+name+" in thigh");
        hit(capsule(point,leg.knee,leg.ankle,.058,.036,r),mine+" "+name+" in shin");
      }
      if(name!=="fingers"&&name!=="wrist"){
        hit(capsule(point,other.elbow,other.grip,.045*bulk,.028*bulk,r),mine+" "+name+" in other forearm");
        hit(capsule(point,other.shoulder,other.elbow,.055*bulk,.045*bulk,r),mine+" "+name+" in other upper arm");
      }
    }
  });
  return worst;
}
