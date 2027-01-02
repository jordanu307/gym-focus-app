// Every stretch starts from a normal resting position, sets up, presses into the stretch, holds and lets go,
// so you can see what is moving and where to push. Two clocks drive it:
//   S  setting up (0 to 1): hands go to the wall, the foot steps back
//   T  the stretch itself (0 to 1)
// Hands and feet that touch something use fixed points in the room. tests/stretch-rigs.test.js checks that
// bones keep their length, nothing goes through the floor or wall, and arms never pass through the body.
import {v,lengths,joint} from "./poses.js";
import {skeleton,at,along,arc,mid,mix,clamp,plant,hand,leg,reach,stride,step,PI,sin,cos,sqrt,min} from "./skeleton.js";
import {library} from "../data/stretches.js";

const SEATED=new Set(["chairfour","twist"]);
const LYING=new Set(["lower","glutes","hamstrings"]);
const SITTING=new Set(["fold","inner","towel"]);
const up=v(0,1),down=v(0,-1),front=v(0,0,1),back=v(0,0,-1);
const {arm:ARM,forearm:FORE,torso:TORSO,thigh:THIGH}=lengths;

export const stretchClock=c=>({
  S:step(c,.03,.25)*(1-step(c,.79,.99)),
  T:step(c,.23,.44)*(1-step(c,.69,.87)),
});
// Turn a direction from a to b. `via` pushes the middle of the turn sideways so it goes around the body.
const swing=(a,b,u,via=v())=>a.clone().multiplyScalar(1-u).addScaledVector(b,u).addScaledVector(via,sin(PI*u)).normalize();
const spin=(p,a)=>p.clone().applyAxisAngle(up,a);
const hang=(s,sh)=>along(along(sh,arc(.025,s*.187),ARM),arc(.158,s*.161),FORE);
const HANG=s=>v(s*.31,-1,-.21);
// Keep a hand within reach so a bone never has to stretch.
function within(sh,p,far=.654,near=.11){
  const d=p.clone().sub(sh),n=d.length();
  return n>far?along(sh,d,far/n):n<near?along(sh,d,near/n):p;
}
// Move a hand from where it rests to a target, bowing out through `via` on the way.
function carry(s,sh,u,target,pole,{from=hang(s,sh),rest=HANG(s),via=v(s*.12,0,0)}={}){
  const grip=from.clone().lerp(target,u).addScaledVector(via,sin(PI*u));
  return hand(within(sh,grip),rest.clone().lerp(pole,u));
}
// Step a foot from standing to (x,z), lifting it on the way.
const footTo=(s,u,x,z,shoe=0,pole)=>leg(plant(mix(s*.151,x,u),mix(.041,z,u),shoe*u,.06*sin(PI*u)),shoe*u,pole);

export function stretchPose3D({move:id,direction:d},c,female){
  const {S,T}=stretchClock(c);
  const pelvis=female?.107:.096,W=female?.181:.206;
  const p={seated:SEATED.has(id),glow:.12*S+.88*T};
  // Where the hands and feet wait before the stretch starts.
  let restArm;
  if(p.seated){
    p.hip=v(0,.545,0);
    p.legs=s=>leg(plant(s*.149,.462));
    restArm=(s,{knee})=>({from:at(knee,-s*.004,.108,-.13),rest:v(s,-1,-.4)});
  }
  if(LYING.has(id)){
    p.hip=v(0,.141,0);p.tilt=PI/2;p.head=-.065;p.mat=[-.02,1.95];
    restArm=(s,{shoulder})=>({from:v(s*.325,.05,shoulder.z+.6),rest:v(s,.1,0)});
  }
  if(SITTING.has(id)){
    p.hip=v(0,.128,0);p.mat=[.36,1.5];
    restArm=(s,{knee})=>({from:at(knee,s*.03,.1,-.16),rest:v(s,-.6,-.3)});
  }
  const to=(s,sh,info,u,target,pole,opt={})=>carry(s,sh,u,target,pole,{...(restArm?.(s,info)||{}),...opt});
  switch(id){
    case "neckside":{
      // Tilt away from the side being stretched. The opposite hand rests on top of the head.
      const a=d*(.06*S+.5*T);
      p.headRoll=a;
      p.arms=(s,sh,info)=>{
        if(s===d)return reach(arc(.02,s*(.187+.06*T)),arc(.09,s*(.161+.1*T)));
        const q=v(d*.012,.358,-.012).applyAxisAngle(front,a).add(info.local(.557));
        return to(s,sh,info,S,q,v(s,.55,-.15),{via:v(s*.36,.2,.12)});
      };
      break;
    }
    case "neckdown":{
      const a=.05*S+.62*T;
      p.head=-a;p.tilt=-.05*T;p.arch=.022*T;
      p.arms=(s,sh,info)=>{
        const q=v(s*.037,.2,-.158).applyAxisAngle(v(1),a+.05*T).add(info.local(.557));
        return to(s,sh,info,S,q,v(s,.12-.3*T,.12+.55*T),{via:v(s*.36,.12,.05)});
      };
      break;
    }
    case "shoulders":{
      const across=v(-d*(.6+.21*T),.05,.8-.2*T).normalize();
      const lift=swing(arc(.025,d*.187),across,S,v(d*.1,0,.85));
      const fore=swing(arc(.158,d*.161),v(-d,.1,.3-.06*T).normalize(),S,v(0,0,.8));
      p.twist=0;
      p.arms=(s,sh,info)=>{
        if(s===d)return reach(lift,fore);
        const elbow=along(at(info.shoulder,d*W),lift,ARM);
        return to(s,sh,info,step(S,.25,1),at(elbow,d*.01,.015,.088),v(-d*.25,-1,.42),{via:v(-d*.07,-.05,.25)});
      };
      break;
    }
    case "shelf":{
      const lean=mix(.3,1.5,T)*S,y=.947-.033*T;
      const sy=y+TORSO*cos(lean),grip=.974;
      const back1=1.065-TORSO*sin(lean)-sqrt(.647**2-(sy-grip)**2);
      p.hip=v(0,y,mix(.46,back1,S));p.tilt=-lean;p.head=-.12*T;
      p.legs=s=>{const u=step(T,s>0?0:.35,s>0?.65:1);return leg(plant(s*.155,mix(.5,.004,u),0,.05*sin(PI*u)));};
      p.arms=(s,sh,info)=>to(s,sh,info,S,v(s*.193,grip,1.065),v(s,-.3,0),{via:v(0,.2,-.08)});
      break;
    }
    case "doorway":{
      const x=W+.284,z=.1;
      p.frame={x:x+.02,z:z+.1};
      p.hip=v(0,.947-.066*T,-.03*S+.27*T);
      p.legs=s=>s>0?footTo(s,T,.12,.47):leg(plant(-.151,mix(.041,-.115,T),.36*T,0),.36*T);
      p.arms=(s,sh)=>{
        const elbow=v(s*x,1.462,z).sub(sh).normalize();
        // The hands go up behind the posts, never through them.
        return reach(swing(arc(.025,s*.187),elbow,S,v(s*.2,0,-.12)),swing(arc(.158,s*.161),v(s*.02,1,0),S,v(s*.9,0,-.25)));
      };
      break;
    }
    case "wallchest":{
      // Like a doorway for one arm: the forearm stays on the edge of a wall in front while the body steps past it and turns away.
      const elbow=v(d*.53,1.462,.075),turn=-d*(.04+.42*T),line=v(d,-.03,-mix(.06,.5,T)).normalize();
      const goal=along(elbow,line,-ARM).sub(spin(v(d*W,TORSO,0),turn));
      p.panel={x:d*.885,z:.166,wide:.82};p.turn=true;p.twist=turn*S;
      p.hip=v(0,.947,0).lerp(v(goal.x,.945-.015*T,goal.z),S);
      p.legs=s=>s===d?footTo(s,S,d*.13,-.04,0,spin(v(.136*s,.5,1),turn*.6)):footTo(s,T,p.hip.x-d*.16,.36,0,spin(v(.136*s,.5,1),turn*.8));
      p.arms=(s,sh)=>{
        if(s!==d)return undefined;
        // The arm comes up out to the side, behind the edge of the wall.
        return reach(swing(arc(.025,s*.187),elbow.clone().sub(sh).normalize(),S,v(s*.25,0,-.15)),swing(arc(.158,s*.161),up,S,v(s*.9,0,-.25)));
      };
      break;
    }
    case "wallbiceps":{
      // The palm stays on a wall beside you, the arm straight and a little behind, while the body turns away.
      const anchor=v(d*.6,1.44,-.36),turn=-d*(.03+.25*T),line=v(d*mix(.9,.68,T),-.06,-mix(.44,.73,T)).normalize();
      const goal=along(anchor,line,-.646).sub(spin(v(d*W,TORSO,0),turn));
      p.sidewall=d*.627;p.turn=true;p.twist=turn*S;
      p.hip=v(0,.947,0).lerp(v(goal.x,.94,goal.z),S);
      p.legs=s=>s===d?footTo(s,S,p.hip.x+d*.13,-.09,0,spin(v(.136*s,.5,1),turn*.6)):footTo(s,T,p.hip.x-d*.15,.2,0,spin(v(.136*s,.5,1),turn*.8));
      p.arms=(s,sh)=>{
        if(s!==d)return undefined;
        const arm=anchor.clone().sub(sh).normalize();
        return reach(swing(arc(.025,s*.187),arm,S,v(-s*.05,0,-.35)),swing(arc(.158,s*.161),arm,S,v(-s*.05,0,-.3)));
      };
      break;
    }
    case "clasp":{
      p.tilt=.05*T;p.head=.1*T;
      p.arms=(s,sh,info)=>{
        const a=.36+.56*T,r=.604;
        return to(s,sh,info,S,v(s*.03,sh.y-r*cos(a),sh.z-r*sin(a)),v(s,.1,-.4),{via:v(s*.17,0,-.05)});
      };
      break;
    }
    case "triceps":{
      // Raise the arm in front, fold it behind the neck, then the other hand eases the elbow back.
      const a=mix(.025,3.03,S)+.17*T,flex=mix(.13,2.42,step(S,.15,1))+.1*T;
      const upper=arc(a,d*mix(.187,.13-.2*T,S)),fore=arc(a+flex,d*mix(.161,-.36+.1*T,S));
      p.head=-.2*S;
      p.arms=(s,sh,info)=>{
        if(s===d)return reach(upper,fore);
        const elbow=along(at(info.shoulder,d*W),upper,ARM);
        // Out to the side and up first, then over behind the head.
        const lift=step(S,.1,.62),hold=step(S,.55,1);
        const side=hang(s,sh).lerp(at(sh,s*.3,.46,-.1),lift).addScaledVector(v(s*.3,0,.02),sin(PI*lift));
        const grip=side.lerp(at(elbow,-d*.035,.012,-.082),hold).addScaledVector(v(0,.085,-.145),sin(PI*hold));
        return hand(within(sh,grip),HANG(s).lerp(v(s*.8,.7,-.4),lift).lerp(v(s*.5,.8,-.75),hold));
      };
      break;
    }
    case "forearms":case "palm":{
      const bend=.1*S+1.35*T,grip=v(d*.03,1.43,.568);
      p.twist=d*.33*S;p.wrist=bend;p.grab=S;
      p.arms=(s,sh,info)=>s===d?to(s,sh,info,S,grip,v(d,-1,0),{via:v(0,0,.14)}):
        to(s,sh,info,step(S,.3,1),at(grip,-d*.012,.036*cos(bend)-.062*sin(bend),.062*cos(bend)+.036*sin(bend)),v(-d,-1,.04),{via:v(0,-.04,.12)});
      break;
    }
    case "child":{
      // Hands and knees, then sit back onto the heels while the hands stay long in front.
      const spread=.215-pelvis,z=-.352*T,drop=sqrt(THIGH**2-spread**2-z*z);
      p.hip=v(0,.058+drop,z);p.tilt=-mix(1.33,1.632,T);p.head=-mix(.1,.3,T);p.mat=[.14,1.75];
      p.legs=s=>stride(v(s*spread,-drop,-z),arc(-1.56,-s*.16),2.97);
      p.arms=s=>hand(v(s*.2,.027,mix(.545,.775,T)),v(s,.25,-.35));
      break;
    }
    case "cat":
      p.hip=v(0,.509,0);p.tilt=-1.31;p.head=mix(.16,-.82,T);p.arch=mix(-.035,.115,T);p.mat=[.1,1.6];
      p.legs=()=>stride(arc(0),arc(-1.69),2.97);
      p.arms=s=>hand(v(s*.195,.026,.556),v(s,0,-1));
      break;
    case "twist":{
      p.twist=d*(.34*S+.5*T);p.headTurn=d*.42*T;
      p.arms=(s,sh,info)=>s===d?to(s,sh,info,S,v(d*.262,.464,-.1),v(s*.9,.1,-.6),{via:v(s*.16,.08,-.04)}):
        to(s,sh,info,S,v(d*.205,.668,.33),v(s*.9,-.5,.9),{via:v(0,.12,.1)});
      break;
    }
    case "round":
      p.tilt=-.03*S-.2*T;p.head=-.08*S-.52*T;p.arch=.085*T;
      p.arms=(s,sh,info)=>to(s,sh,info,S,at(sh,-s*(W-.026),-.05-.03*T,.535+.075*T),v(s,-.35+.3*T,0),{via:v(0,0,.12)});
      break;
    case "lower":{
      const draw=u=>({upper:arc(mix(1.6,3.86,u)),lower:arc(mix(1.54,1.24,u)-.75*sin(PI*u))});
      const pull=draw(T);
      p.legs=s=>s===d?stride(pull.upper,pull.lower,sole(pull.lower)):leg(v(s*.121,.126,.869),-1.43);
      p.arms=(s,sh,info)=>{
        const knee=along(at(p.hip,d*pelvis),pull.upper,THIGH),shin=along(knee,pull.lower,.075);
        return to(s,sh,info,step(T,.3,.92),at(shin,s*.06,.062,.045),v(s,-.5,.2),{via:v(s*.05,.16,0)});
      };
      break;
    }
    case "crescent":{
      p.roll=d*.4*T;p.hip=v(d*.055*T,.945,0);p.headRoll=d*.06*T;
      const b=mix(.187,2.86,S)+.26*T,f=mix(.161,3.0,S)+.42*T;
      p.arms=(s,sh,info)=>s===d?reach(v(s*sin(b),-cos(b),.03),v(s*sin(f),-cos(f),.06)):
        to(s,sh,info,S,v(s*(.245+.05*T),sh.y-.585,.075),v(s,-.1,-.8));
      break;
    }
    case "cobra":
      p.hip=v(0,female?.166:.151,0);p.tilt=-PI/2+.8*T;p.arch=-.05*T;p.head=.05+.2*T;p.mat=[-.1,1.95];
      p.legs=s=>leg(v(s*.115,.077,-.862),2.9,v(0,-1,.1));
      p.arms=s=>hand(v(s*(W+.05),.027,.37),v(s*.55,1,-.75));
      break;
    case "glutes":{
      const footA=v(-d*.115,.087,.43),end=along(along(at(p.hip,-d*pelvis),arc(3.42),THIGH),arc(1.08),lengths.shin);
      const ankle=footA.clone().lerp(end,T).addScaledVector(up,.07*sin(PI*T)),pole=v(0,1,-.25*T);
      const socket=at(p.hip,-d*pelvis),knee=joint(socket,ankle,THIGH,lengths.shin,pole.clone());
      const cross=at(mid(socket,knee,.8),-d*.035,.055+.02*(1-T),.115);
      const own=v(d*.13,.087,.43);
      p.legs=s=>s===d?leg(own.clone().lerp(cross,S).addScaledVector(up,.14*sin(PI*S)),-.36*S,v(d*S,1,.2*S)):leg(ankle,-.94*T,pole);
      // One hand pulls behind the bottom thigh, the other eases the crossed knee away.
      p.arms=(s,sh,info)=>s===d?to(s,sh,info,step(S,.4,1),at(info.knee,s*.01,.062,-.075),v(s*1.4,-.1,.2),{via:v(s*.04,.16,0)}):
        to(s,sh,info,step(T,.0,.7),at(mid(socket,knee,.58),s*.094,-.03,.03),v(s*1.5,-.5,.3),{via:v(s*.09,.03,0)});
      break;
    }
    case "chairfour":{
      p.tilt=-.02-.42*T;p.head=.1*T;
      const support=leg(plant(-d*.129,.45)),socket=at(p.hip,-d*pelvis);
      const knee=joint(socket,support.ankle,THIGH,lengths.shin,front.clone());
      const cross=at(mid(socket,knee,.8),-d*.05,.134,0);
      p.legs=s=>s===d?leg(plant(d*.149,.462).lerp(cross,S).addScaledVector(v(d*.03,.1,.08),sin(PI*S)),-.36*S,v(d*S,mix(.5,1,S),mix(1,.2,S))):support;
      p.arms=(s,sh,info)=>to(s,sh,info,S,s===d?at(info.knee,-s*.03,.1,.02):at(cross,s*.05,.082,.01),v(s,s===d?1:.45,s===d?-.35:-.7),{from:at(info.knee,-s*.004,.108,-.13)});
      break;
    }
    case "hipflexor":{
      const a=mix(.02,.55,T),knee=v(d*.1,.056,-.06);
      p.hip=v(0,knee.y+THIGH*cos(a),knee.z+THIGH*sin(a));p.roll=d*.15*T;p.tilt=.05*T;p.mat=[.02,1.5];
      p.legs=s=>s===d?stride(arc(-a),arc(-1.54),2.97):leg(plant(s*.125,.5));
      p.arms=(s,sh,info)=>{
        if(s!==d)return hand(at(info.knee,s*.012,.094,-.075),v(s,-.5,-.5));
        const f=mix(.55,3.02,S)+.12*T;
        return reach(arc(f,s*(.12-.2*T)),arc(f+mix(.75,.06,S),s*(.02-.25*T)));
      };
      break;
    }
    case "inner":
      p.tilt=-.06-.46*T;p.head=.06*T;
      p.legs=s=>leg(v(s*.09,.093,.43-.03*T),-.97,v(s,.95-.88*T,0));
      p.arms=(s,sh,{ankle})=>hand(within(sh,at(ankle,s*.012,.075,.062)),v(s,-.1+.5*T,-.15));
      break;
    case "shift":{
      const wide=.53,x=-d*.2*T,z=-.1*T,out=mix(.151,wide,S);
      const reachX=out-pelvis+.2*T;
      p.hip=v(x,min(.947,.087+sqrt(.866**2-reachX**2-z*z)),z);p.tilt=-.42*T;p.head=.2*T;
      p.legs=s=>leg(plant(s*out,.006,0,.03*sin(PI*S)),0,v(s*(.5+.3*T),0,1));
      p.arms=(s,sh,info)=>to(s,sh,info,S,info.local(.36,.27,s*.03),v(s,-.8,-.1),{via:v(s*.05,0,.1)});
      break;
    }
    case "quads":{
      p.wall=.543;
      const thigh=arc(-.14*T+.1*sin(PI*S)*(1-T)),shin=arc(mix(.0,-2.5,S)-.24*T);
      p.legs=s=>s===d?stride(thigh,shin,turnBack(shin)+.9*S*S):leg(plant(s*.117,.036));
      p.arms=(s,sh,info)=>s===d?to(s,sh,info,step(S,.4,1),at(info.ankle,s*.056,.052,-.02),v(s,.05,-1),{via:v(s*.1,0,-.06)}):
        to(s,sh,info,step(S,0,.6),v(s*.24,1.379,.519),v(s,-1,0),{via:v(0,.06,.02)});
      break;
    }
    case "sidequad":{
      p.hip=v(0,.224,0);p.sideLying=true;p.headRoll=d*.44;p.tilt=-PI/2;p.roll=d*PI/2;p.mat=[.02,1.95];
      const u=.72*S+.28*T;
      p.legs=(s,socket)=>s!==d?leg(at(socket,.044*d,-.025,-.858),1.39,v(d,0,0)):
        leg(at(socket,-d*mix(.0,.3,u)-d*.12*sin(PI*u),.01,mix(-.855,-.012,u)),mix(1.39,-.95,u),v(d*.35*(1-u),0,-1));
      p.arms=(s,sh,info)=>s!==d?hand(v(.337*d,.072,.985),v(-d,.04,1)):
        to(s,sh,info,step(S,.4,1),at(info.ankle,0,.074,.05),v(-d,1,0),{from:at(info.hip,d*.03,.205,-.05),rest:v(-d*.5,1,.2),via:v(-d*.13,.1,.02)});
      break;
    }
    case "hinge":{
      p.tilt=-.06*S-.92*T;p.head=.3*T;p.hip=v(0,.947-.03*S-.1*T,-.17*T);
      p.legs=s=>s!==d?leg(plant(s*.146,.01)):footTo(s,S,s*.142,.32,-.7);
      p.arms=(s,sh,info)=>to(s,sh,info,S,at(mid(info.socket,info.knee,.55),s*.025,.05,.105),v(s,-.2,-.6),{via:v(s*.05,0,.05)});
      break;
    }
    case "fold":
      p.tilt=.02-1.02*T;p.head=-.1*T;p.arch=.04*T;
      p.legs=s=>leg(v(s*.1,.128,.866),-1.36,v(0,1,.1));
      p.arms=(s,sh,info)=>{
        const from=at(info.knee,s*.02,.085,-.14);
        return hand(within(sh,from.lerp(v(s*.1,.275,.925),T).addScaledVector(up,.05*sin(PI*T))),v(s,-.25,-.1));
      };
      break;
    case "hamstrings":{
      const upper=arc(mix(1.6,3.2,S)),lower=arc(mix(1.54,2.1,S)-.5*sin(PI*S)+1.0*T);
      p.legs=s=>s===d?stride(upper,lower,sole(lower)):leg(v(s*.121,.126,.869),-1.43);
      p.arms=(s,sh,info)=>to(s,sh,info,step(S,.45,1),at(along(at(p.hip,d*pelvis),upper,.31),s*.08,-.03,.052),v(s*1.6,-.4,.2),{via:v(s*.07,.13,0)});
      break;
    }
    case "calves":case "soleus":{
      const bent=id==="soleus",behind=bent?-.2:-.34,z=.02*S+.12*T;
      p.wall=.725;
      const foot=mix(.041,behind,S);
      p.hip=v(0,min(.947,bent?.947-.045*S-.1*T:.087+sqrt(.866**2-(z-foot)**2)),z);
      p.tilt=-.2*S-.24*T;
      p.legs=s=>footTo(s,S,s*.126,s===d?behind:.33);
      p.arms=(s,sh,info)=>to(s,sh,info,S,v(s*.212,1.344,.702),v(s,-1,0),{via:v(0,.05,0)});
      break;
    }
    case "towel":
      p.tilt=-.12*S+.14*T;
      p.legs=s=>leg(v(s*.13,.128,.866),-1.3-(s===d?.42*T:0),v(0,1,.1));
      p.arms=(s,sh,info)=>to(s,sh,info,S,v(d*.13+s*.1,.42+.03*T,.5-.1*T),v(s,-.7,-.2));
      p.toes=v(d*.13,.262,.982-.075*T);p.strap=S;
      break;
    default:throw Error("Missing stretch "+id);
  }
  // A foot at the end of its reach lifts its heel. It never pulls the leg longer.
  if(p.legs){
    const legs=p.legs;
    p.legs=(s,socket,info)=>{
      const l=legs(s,socket,info),far=THIGH+lengths.shin-.0005;
      if(!l.ankle||l.ankle.distanceTo(socket)<=far)return l;
      return {...l,ankle:along(socket,l.ankle.clone().sub(socket).normalize(),far)};
    };
  }
  const pose=skeleton(c,female,p);
  finish(pose,id,d,S,T);
  return pose;
}

// Folding a leg up behind: the toes clear the floor first, then the foot turns with the shin.
function turnBack(shin){const a=Math.atan2(-shin.z,-shin.y);return a*step(a,0,1.2);}
// How far to pitch a shoe so the foot sits square on the end of this shin, toes pointed a little (or by `extra`).
function sole(shin,extra=0){const a=Math.atan2(shin.z,-shin.y);return .14-a+extra;}
// Fingers wrapping behind a thigh, for a hand on its left or right side.
const around=(axis,s)=>v(1,0,0).cross(axis).multiplyScalar(-1).normalize().addScaledVector(v(-s,0,0),.12);
// Which way each hand and foot faces.
function finish(pose,id,d,S,T){
  for(const limb of pose.limbs){
    const {s,grip,elbow}=limb,mine=s===d;
    const resting=SEATED.has(id)||SITTING.has(id)||id==="hipflexor"&&!mine,flat=id==="sidequad"&&mine;
    const natural=resting?v(0,-.04,1):flat?v(0,-.02,-1):LYING.has(id)?v(0,.02,1):grip.clone().sub(elbow).normalize();
    const plain=resting||flat?v(0,-1,0):v(-s,0,.08);
    // `over` is where the palm faces halfway, so a hand that turns right around does it smoothly.
    const face=(fingers,palm,u=S,over=back.clone().multiplyScalar(pose.turn?.5:0))=>{
      limb.fingers=natural.clone().lerp(fingers,u).normalize();
      limb.palm=plain.clone().lerp(palm,u).addScaledVector(over,sin(PI*u));
    };
    face(natural,plain);
    switch(id){
      case "neckside":if(!mine){const a=pose.headRoll;face(v(d,-.1,0).applyAxisAngle(front,a),down.clone().applyAxisAngle(front,a));}break;
      case "neckdown":face(v(-s,.25,0),v(0,-.1,1));break;
      case "shoulders":if(!mine)face(v(0,1,-.1),back,step(S,.3,1));break;
      case "shelf":face(front,down);break;
      case "doorway":face(up,front);break;
      case "wallchest":if(mine)face(up,front);break;
      case "wallbiceps":if(mine)face(v(0,.12,-1),v(d,0,0),S,v(0,.8,-.8));break;
      case "clasp":face(v(-s*.3,-.75,-.6),v(-s,.05,.2));break;
      case "triceps":if(!mine)face(v(d,.1,.35),front,step(S,.4,1));break;
      case "forearms":case "palm":{
        const a=pose.wrist,sign=id==="palm"?1:-1;
        if(mine)face(v(0,-sin(a),cos(a)),v(0,cos(a),sin(a)).multiplyScalar(sign));
        else face(v(d*.9,-.2*sin(a),0),v(0,-cos(a),-sin(a)),step(S,.3,1)); // the other palm presses on the fingers
        break;
      }
      case "child":case "cat":face(front,down,1);break;
      case "cobra":face(front,down,1);break;
      case "round":face(v(-s,.1,.4),v(0,0,1),S,v(0,-1,0));break;
      case "twist":mine?face(v(s*.35,-.25,-1),down):face(v(d*.3,-.75,.6),v(d,.2,0));break;
      case "crescent":if(!mine)face(v(0,-1,.1),v(-s,0,0));break;
      case "shift":face(v(-s*.35,.8,.4),v(-s,0,0));break;
      case "hipflexor":if(!mine)face(v(0,-.06,1),down,1);break;
      case "inner":face(v(-s*.6,-.5,.6),v(-s*.4,-.4,-1),1);break;
      case "fold":face(v(0,.25,1),down,1);break;
      case "calves":case "soleus":face(up,front);break;
      case "quads":mine?face(v(-s*.45,-.6,-.25),v(-s*.6,.35,.7),step(S,.4,1)):face(up,front,step(S,0,.6));break;
      case "hinge":face(v(0,-1,.5),v(0,-.4,-1));break;
      case "sidequad":if(mine)face(v(-d*.9,.1,-.3),down,step(S,.4,1));break;
      case "glutes":
        if(mine)face(v(d*.5,-.1,1),down,step(S,.4,1));
        else face(around(limb.knee.clone().sub(limb.socket),s),v(d,0,0),step(T,0,.7));
        break;
      case "hamstrings":{const leg=pose.limbs.find(l=>l.s===d);face(around(leg.knee.clone().sub(leg.socket),s),v(-s,0,0),step(S,.45,1));break;}
      case "lower":face(v(-s,.1,.2),v(0,-.6,-1),step(T,.3,.92));break;
      case "chairfour":face(v(-s*.6,-.4,.6),down);break;
      default:
    }
    if(pose.turn)limb.yaw=(mine?.5:.8)*(pose.twist||0);
    if(id==="sidequad"){limb.roll=d*PI/2;limb.shoe=mine?mix(1.6,4.7,.72*S+.28*T):1.6;limb.lying=true;}
    if(id==="inner")limb.roll=-s*PI/2;
    if((id==="glutes"||id==="chairfour")&&mine)limb.yaw=-d*1.46*S;
  }
  pose.glowing=library[id].glow;
}
