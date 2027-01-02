import {v,phaseAt} from "./poses.js";
import {skeleton,arc,at,hand,reach,leg,stride,plant,PI,sin,cos,curve,max} from "./skeleton.js";

const cycle=c=>c*2*PI;
const vertical=v(0,1);

// Keep the camera fixed for the cone drill. Rotate all contact points and
// the torso by the same angle, including each shoe's forward direction.
function orbit(p,yaw){
  const turn=point=>point.sub(v(.617)).applyAxisAngle(vertical,yaw).add(v(.617));
  for(const key of ["hip","shoulder","bar"])turn(p[key]);
  for(const limb of p.limbs){
    for(const key of ["socket","knee","ankle","shoulder","elbow","grip"])turn(limb[key]);
    limb.axis.applyAxisAngle(vertical,yaw);
    limb.yaw=yaw;
  }
  p.yaw=yaw;
  return p;
}
function pump(s,w){
  const a=-s*.817*w;
  return reach(arc(a,.207*s),arc(1.637+a,.087*s),v(0,0,1));
}

// The camera travels with the runner. The recovery foot clears the ground
// while the planted foot travels backwards relative to the hips.
function gait(c,s,span=.289,lift=.23,platform=0){
  const back=max(0,-s*sin(cycle(c))),a=back*.831;
  return leg(plant(s*.118,s*span*cos(cycle(c)),a,platform+lift*back*back),a);
}

function drills(c,female,{has:h}){
  const w=cos(cycle(c)),u=sin(cycle(c));
  if(h("bicycle"))return skeleton(c,female,{hip:v(0,.914,-.133),tilt:-.631,
    legs:s=>leg(v(s*.131,.386+.171*w*s,.066+.171*u*s)),
    arms:s=>hand(v(.288*s,.991,.578))});
  if(h("board"))return skeleton(c,female,{hip:v(0,1.009,0),roll:.147*u,
    legs:s=>leg(v(.216*s,.259+.049*u*s,0)),arms:s=>reach(arc(.034,(1.059+.216*u*s)*s),arc(.087,1.157*s))});
  if(h("wall"))return skeleton(c,female,{hip:v(0,.791,-.159),tilt:-.674,
    legs:s=>{
      const k=.5+.5*s*w;
      return leg(plant(.113*s,-.694+.787*k,.791-.646*k,0.359*k),.791-.646*k);
    },arms:s=>({...hand(v(.223*s,1.229,.843)),idle:true,onto:v(0,0,1),point:v(-.12*s,1,0).normalize()})});
  if(h("kneel"))return skeleton(c,female,{hip:v(0,.509,-.099),tilt:-.135,
    legs:s=>s<0?leg(plant(-.128,.414)):stride(arc(-.121),arc(-1.708),.151),
    arms:s=>pump(s,w)});
  if(h("start")){
    const [y,z,angle,lift]=curve(c,[[0,.507,-.243,-1.219,0],[.17,.586,-.203,-1.187,0],
      [.37,.778,.05,-.729,.631],[.541,.821,.036,-.551,1],[.743,.824,.008,-.62,.538],[1,.507,-.243,-1.219,0]]);
    return skeleton(c,female,{hip:v(0,y,z),tilt:angle,
      legs:s=>leg(plant(.147*s,s>0?-.266+.614*lift:.042-.36*lift,s>0?.643:.293,s>0?.346*lift:0),s>0?.643:.293),
      arms:(s,sh)=>s>0?hand(at(sh,.096,-.616+.542*lift,.101-.447*lift),v(s,-1,-.522)):pump(s,2*lift-1)});
  }
  if(h("skate"))return skeleton(c,female,{hip:v(.189*w,.848,-.115),tilt:-.651,twist:.37*w,
    legs:s=>leg(plant(s*.368,-.268+.261*w*s,0,.097+.168*(1-w*s)/2)),
    arms:s=>pump(s,w)});
  if(h("carioca"))return skeleton(c,female,{hip:v(.136*u,.857+.027*w*w,0),twist:.516*w,
    legs:s=>leg(plant((.119+.256*w)*s,.158*u*s,0,.136*max(0,-u*s))),arms:s=>pump(s,-w*.669)});
  if(h("bound"))return skeleton(c,female,{hip:v(.343*w,.791+.274*u*u,0),tilt:-.182,
    legs:s=>{
      const k=(1-w*s)/2;
      return leg(plant(.428*s,.412*k,.209,.388*k+.16*u*u),.209);
    },arms:s=>pump(s,-w)});
  if(h("cone")){
    const angle=cycle(c);
    const pose=skeleton(c,female,{hip:v(0,.846+.022*cos(angle*8),0),tilt:-.197,roll:-.147,
      legs:s=>gait(4*c,s,.218,.314),arms:s=>pump(s,cos(4*angle))});
    return orbit(pose,angle);
  }
  return skeleton(c,female,{hip:v(0,.865+.032*u*u,0),tilt:-.176,
    legs:s=>h("claw")?leg(plant(.141*s,.378*w*s,.741*max(0,-w*s),.332*max(0,-u*s)+.201*max(0,w*s)),.741*max(0,-w*s)):
      gait(c,s,.294,.272),arms:s=>pump(s,w)});
}

// Drop, absorb, jump, land and step back down. No backwards playback of the jump.
function boxJump(c,female,{has:h}){
  const skip=h("skip"),top=skip?.341:.558;
  const [y,z,foot,ankleZ,load,knee]=curve(c,[
    [0,1.204,-.919,.294,-.916,.071,0],[.094,1.183,-.687,.341,-.659,.16,0],
    [.195,.746,-.212,.002,-.147,.538,0],[.249,.612,-.125,0,-.068,.739,0],
    [.344,1.079,.166,.246,.139,.084,.59],[.427,1.586,.52,top+.341,.623,.038,1],
    [.524,top+.728,.824,top,.887,.473,.332],[.614,top+.928,.874,top,.894,.058,0],
    [.699,top+.927,.623,top+.146,.701,.211,0],[.749,1.189,.369,top+.041,.327,.191,0],[.818,.733,.078,0,.053,.411,0],
    [.87,.859,-.163,0,-.156,.217,0],[.944,1.264,-.693,.394,-.674,.121,0],[1,1.204,-.919,.294,-.916,.071,0]]);
  return skeleton(c,female,{hip:v(0,y,z),tilt:-load,
    legs:s=>leg(plant(.151*s,ankleZ+(skip?.199*s*knee:0),0,foot+(skip&&s>0?.186*knee:0))),
    arms:s=>skip?pump(s,-knee):reach(arc(.481+.991*knee-.857*load,.197*s),arc(.961+.983*knee-.776*load))});
}

function drag(c,female,{has:h}){
  const w=cos(cycle(c)),t=phaseAt(c),push=h("push")||h("prowler"),fast=h("prowler");
  if(h("crawl"))return skeleton(c,female,{hip:v(0,.61,0),tilt:-1.452,
    legs:s=>leg(plant(.159*s,-.462+.24*s*w,1.214,.048*max(0,s*sin(cycle(c)))),1.214),
    arms:s=>hand(v(.239*s,.067+.075*max(0,-s*sin(cycle(c))),.57-.182*s*w),v(s,-1,-1))});
  const pull=h("fly")||h("row")||h("extend");
  return skeleton(c,female,{hip:v(0,push?.767:.855,0),tilt:push?-.774:h("belt")?-.547:h("chest")?-.324:h("backward")?.237:-.086,
    legs:s=>pull?leg(plant(.211*s,.127*s)):gait(c,s,fast?.353:.271,fast?.329:.111),
    arms:(s,sh)=>{
      if(push)return hand(v(.294*s,fast?1.049:.963,.984),v(s,-1,-1),v(0,1));
      if(h("belt"))return pump(s,w);
      if(h("extend"))return reach(arc(3.017,.103*s),arc(5.327-2.234*t,.136*s));
      if(h("fly"))return reach(arc(.975,1.422*t*s),arc(1.176,1.351*t*s));
      if(h("overhead"))return reach(arc(2.854,.109*s),arc(2.93,.112*s));
      if(h("row"))return hand(at(sh,.086*s,-.293,.568-.517*t),v(s,-.307,-1));
      if(h("chest"))return hand(at(sh,.094*s,-.093,.124+.508*t),v(s,-1,-1));
      return reach(arc(1.084),arc(1.114));
    }});
}

function hauling(c,female,{has:h}){
  const t=h("lift")?phaseAt(c):0;
  return skeleton(c,female,{hip:v(0,(h("lift")?.939:.885)-.406*t,-.23*t),tilt:-.075-.71*t,
    legs:s=>h("lift")?leg(plant(s*.149,.073)):gait(c,s,.227,.066),
    arms:(s,sh,{local})=>h("yoke")?hand(local(.41,-.109,.481*s),v(s,-1,0)):
      h("wheel")?reach(arc(.316),arc(2.647,-.18*s)):reach(arc(.001,.268*s),arc(.014,.244*s),v(0,0,1))});
}

export const athletics={drills,boxJump,drag,hauling};
