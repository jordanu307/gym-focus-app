import {stretchPose3D} from "./stretch.js";
import {warmupPose} from "./warmup.js";
import {variationPose} from "./variationPose.js";
// Movement parameters are in metres and radians. +z is the athlete's front.
// A rep has two clocks: t for a symmetric stroke, c for alternating limbs.
import { pose, phaseAt, joint, lengths, v, sides, LIE } from "./poses.js";
import { keyed, KEYED } from "./sequences.js";
import { settle } from "./hands.js";

const {arm,forearm,thigh,shin,torso}=lengths;
const {sin,cos,sqrt,PI}=Math;
const add=(p,d,r=1)=>p.clone().addScaledVector(d,r);
const at=(p,x,y,z)=>add(p,v(x,y,z));
const arc=a=>v(0,-cos(a),sin(a));
const mix2=(a,b,k)=>a+(b-a)*k;
export const original=["bench","squat","curl","lat","hip"];

export function sample(r,c,female=false) {
  if(r.motion==="stretch")return stretchPose3D(r,c,female);
  if(r.motion==="warmup")return warmupPose(r,c,female);
  return settle(r,drawn(r,c,female),drawn,c,female);
}
function drawn(r,c,female) {
  if(r.variation)return variationPose(r,c,female);
  const t=phaseAt(c);
  if(!r.motion) return pose(r.id,t,female);
  if(KEYED.has(r.motion)) return keyed(r,c,female);
  const {motion:m,has:h,gear}=r;
  if(original.includes(m) && !(m==="lat"&&(h("vee")||h("narrow")||h("single")||h("twin")))) return pose(m,t,female);
  const db=gear==="Dumbbell"||gear==="Kettlebell";
  const width=female?.181:.206, pelvis=female?.107:.096;
  const phase=c*2*PI;
  const floor=h("floor"), incline=h("incline"), seated=h("seated");
  const decline=h("decline")&&m!=="pushup";
  const supported=["machineRow","machineDip","machineCrunch","tricepsMachine","balance"].includes(m);
  const kneeling=m==="kneelingRow"||m==="kneelingTriceps";
  const lying=["press","fly","skull","pullover"].includes(m);
  const bent=h("bent")&&!lying||m==="row"||m==="kick"||m==="tbar";
  let hip=v(0,.953,0), tilt=0, foot=.142, toe=.04, head=0, bar, rise=0;
  let footPitch=0, legMotion, waistTurn=0;
  const legBase=(kneeAngle,hipAngle,stance=.156)=>{
    const shinRun=shin*sin(kneeAngle), legRun=thigh*sin(hipAngle);
    hip.set(0,.087+shin*cos(kneeAngle)+thigh*cos(hipAngle)-.005,shinRun-legRun);
    hip.y-=Math.max(0,(stance-pelvis)**2/.82-.004);foot=stance;toe=0;
  };
  if(seated||supported||m==="preacher"||m==="wrist"||m==="deck"||m==="machinePress"||m==="legs"||incline||m==="spread") {
    hip=v(0,.553,0);foot=.151;toe=.457;
    tilt=incline?.58:0;
    if(m==="wrist"||bent) tilt=-.82;
  }
  if(lying) {
    hip=v(0,floor?LIE:.535,.142);toe=floor?.78:.62;foot=.211;
    tilt=incline?1.03:decline?1.845:PI/2;
    if(decline){hip.y=.787;legMotion=()=>({k:2.012,l:.072});footPitch=-.19;}
  }
  if(m==="knee"){
    const deep=h("box")?.82:.939;
    const a=t*deep;
    legBase(.12+.52*a,.145+1.5*a,h("narrow")?.117:h("wide")||h("plie")?.295:.18);
    tilt=-(h("front")||h("goblet")||h("upright")||h("arms")?.08+.29*a:.22+.33*a);
    if(!h("plie")&&!db&&gear!=="Bodyweight"&&!h("goblet")) tilt=Math.asin((hip.z-.044)/Math.hypot(.548,.085))+(h("front")||h("arms")?1:-1)*Math.atan2(.085,.548);
    if(h("smith")) tilt=Math.asin((hip.z-.044)/Math.hypot(.548,.085))-Math.atan2(.085,.548);
  }
  if(m==="hinge"||m==="machineDead"||m==="swing"||(bent&&!seated)) {
    const a=m==="swing"?1-t:bent?1:h("rack")?.76*t:t;
    if(seated) tilt=-.07-.86*a;
    else {
      const wide=h("sumo")||h("wide");
      legBase(.10+a*(h("dead")?.25:.04),.14+a*(h("dead")?1.139:h("stiff")?.19:.47),wide?.31:.16);
      tilt=-.075-a*(h("sumo")?.778:h("dead")?.984:bent?1.08:.98);
      if(wide) hip.y-=.032;
    }
  }
  if(h("deficit")){hip.y+=.06;tilt-=.122*t;}
  if(m==="machineDead"){legBase(.136+.224*t,.159+.958*t);tilt=-.075-.777*t;}
  if(m==="swing"){foot=.245;hip.y-=.016;}
  if(m==="pull"||m==="hang") {
    const a=m==="hang"?0:h("scapular")?.112*t:t;
    hip=v(0,1.252+.492*a,-.086*a);tilt=.085+.09*a;
    if(h("dip")){hip=v(0,.984,0);tilt=.045;legMotion=()=>({k:.18+t*1.81,l:-.655+t*.939});}
    else if(m==="hang")legMotion=()=>({k:.035+t*1.58,l:t*1.58});
    else legMotion=()=>({k:.22,l:h("assist")?-1.57:h("band")?.05:-.53});
  }
  if(m==="dip") {
    hip=v(0,.99-.26*t,0);
    tilt=h("chest")?-.24-.2*t:-.095;
    legMotion=()=>({k:-.04,l:-1.32});
  }
  if(m==="pushup"||m==="plank"){
    const plank=m==="plank",ankleY=h("decline")?.641:h("ball")?.722:.216,handY=h("elevated")?.472:h("handle")?.089:.045;
    const down=h("change")?phaseAt(2*c):t;
    const angle=Math.asin(((plank?.362:handY+(h("wide")||h("change")?.593:h("elevated")?.62:.637)-.433*(h("climber")?0:down))-ankleY)/1.409);
    tilt=angle-PI/2;
    hip=v(0,ankleY+.864*sin(angle),-.84+.864*cos(angle));
    toe=-.84; foot=.109;
    footPitch=1.12;
    legMotion=()=>({k:angle-PI/2+.072,l:angle-PI/2-.072});
    if(h("plyo"))hip.y+=.098*Math.max(0,1-3*t);
    if(h("climber"))hip.y+=.005;
  }
  if(m==="bridge"||m==="abs"||m==="twist"||m==="heel"){
    hip=v(0,m==="abs"?LIE:.128,0);foot=.152;toe=.636;
    if(m==="bridge"){
      tilt=PI/2+.795*t;
      hip=v(0,LIE+.545*sin(.795*t),-.545+.545*cos(.795*t));toe=.313;
      if(gear==="Barbell")bar=at(hip,0,.178,-.067);
    } else if(m==="heel"){
      tilt=1.278;toe=.42;head=-.21;
    } else if(m==="abs"){
      tilt=PI/2-t*(h("sit")?1.38:h("short")?.96:.406);head=-.18*t;
    } else {
      tilt=.69;waistTurn=.83*sin(phase);
    }
  }
  if(m==="abs"&&(h("diagonal")||h("oblique"))){
    waistTurn=(h("diagonal")?.58:.405)*t;toe=.485;
    if(h("diagonal"))legMotion=s=>s===1?{k:2.842,l:1.489}:{k:2.455,l:.52};
  }
  if(m==="lat"){ hip=v(0,.556,0); tilt=.181; foot=.139;toe=.478; }
  if(m==="shrug"||m==="machineShrug")rise=.064*t;
  if(m==="calf"&&h("shrug"))rise=.067*t;
  if(m==="calf"&&!h("shrug")) {
    footPitch=.51*t;
    if(!seated)hip.y+=.071*t;
  }
  if(m==="cableRow"||m==="erg") {
    hip=v(0,.399,m==="erg"?.365*(1-t):0);
    toe=.797;foot=.132;tilt=m==="erg"?-.44+.68*t:.045;
    footPitch=-.53;
  }
  if(m==="split"||m==="walk"){
    const moving=h("step")||h("reverse")||m==="walk";
    hip=v(0,.95-.409*(m==="walk"?phaseAt(c*2):t),0);
    if(h("rear"))hip.y-=.012*(1-t);
    tilt=-.136-.116*t;
    if(!moving)hip.y-=.083*(1-t);
  }
  if(m==="back"){
    hip=v(0,.764,0); tilt=-1.58+.89*t;
    legMotion=()=>({k:-.74,l:-.76});
  }
  if(m==="sled"){ hip=v(0,.628,0);tilt=.84; }
  if(m==="hack"){ hip=v(0,.761-.32*t,-.376+.32*t);tilt=.76; }
  if(m==="kneel"||m==="rollout"){
    tilt=m==="kneel"?-.27-.94*t:-.66-.77*t;
    const a=m==="rollout"?-.27+1.48*t:-.29;
    hip=v(0,.073+thigh*cos(a),thigh*sin(a));
    if(m==="rollout")tilt=-1.052-.414*t;
  }
  if(m==="run"||m==="stairs")hip.y= (m==="stairs"?1.05:.89)+.019*sin(phase*2);
  if(m==="bike"){hip=v(0,.893,-.137);tilt=-.49;}
  if(m==="leglift"||m==="deadbug"){
    tilt=PI/2+(h("reverse")?.23*t:0);
    hip=v(0,(h("bench")?.539:LIE)+(h("reverse")?.545*sin(.23*t):0),h("bench")?.338:0);
    legMotion=s=>{
      const lift=h("flutter")?.369+.236*s*sin(phase):.145+1.379*t;
      const k=m==="deadbug"?1.6-1.394*phaseAt(c+(s===1?0:.5)):
        h("tuck")?.387+1.923*t:h("reverse")?1.57+.797*t:lift;
      const l=m==="deadbug"?0:h("reverse")?k-1.33:h("tuck")?.133+.688*t:k-.081;
      return {k:PI/2+k,l:PI/2+l};
    };
    footPitch=-1.17;
  }
  if(h("cocoon"))tilt-=.607*t;
  if(h("vertical")){tilt+=.285*t;hip.y+=.545*sin(.285*t);legMotion=()=>({k:1.698+1.441*t,l:1.661+1.451*t});}
  if(h("bicycle")){tilt=1.29;waistTurn=.48*cos(phase);}
  if(m==="abs"&&(h("ball")||h("tuck"))){
    legMotion=()=>({k:3.08,l:1.567});footPitch=-1.38;
  }
  if(m==="abs"&&h("frog")){foot=.066;toe=.43;}
  if(m==="benchdip"){
    hip=v(0,.494-.222*t,.198);tilt=.136;
    toe=.951;footPitch=-.92;
  }
  if(m==="balance"){hip.z=.201;tilt=.804-.579*t;legMotion=()=>({k:1.584+1.206*t,l:1.368-.844*t});}
  if(m==="concentration"||h("concentration")){
    foot=.324;toe=seated?.51:.096;
    tilt=seated?-.661:-1.369;
    if(!seated)hip.y=.867;
  }
  if(m==="superman"){
    hip=v(0,female?.168:.148,0);tilt=-PI/2+.315*t;legMotion=()=>({k:-PI/2-.225*t,l:-PI/2-.261*t});footPitch=2.237;
  }
  if(m==="proneCurl"||h("prone")){
    hip=v(0,.714,0);tilt=-PI/2+(h("prone")?.521:.105);footPitch=1.49;
    legMotion=()=>({k:-1.425,l:-1.456-1.691*t});
    // Lying face down on an incline bench: feet on the floor behind, knees bent toward the floor.
    if(h("prone")){legMotion=undefined;toe=-.6;footPitch=.42;}
  }
  if(m==="standingCurl"){hip.y=.944;tilt=-.14;}
  if(m==="machineCrunch"||m==="cableAbs"){tilt=.106-.752*t;head=-.311*t;}
  if(m==="machineRow"){tilt=-.169;}
  if(m==="kneel"&&h("oblique"))waistTurn=.576*t;
  if(kneeling){hip=v(0,.511,0);tilt=m==="kneelingRow"?.096:-1.22;}
  if(m==="jacks"){
    hip.y=.961+.101*sin(PI*t)-.069*t;
    legMotion=s=>({k:.055,l:-.066});
  }
  if(m==="nordic"){
    tilt=-.024-.95*t;
    hip=v(0,.075+thigh*cos(tilt),-thigh*sin(tilt));
  }
  if(m==="elliptical"){hip.y=1.068+.016*sin(2*phase);tilt=-.15;}
  if(h("recline")){hip=v(0,.547,0);tilt=.287;}
  if(m==="rope"){ hip.y+=.119*t;footPitch=.29*t; }
  if(m==="overhead"&&!seated)tilt=.105*(1-t);
  if(m==="extension")tilt=-.085;
  if(m==="cross")tilt=-.145;
  head=head||(incline||m==="sled"?0:-tilt*.29);
  if(lying||m==="deadbug"||m==="leglift"||m==="bridge"||m==="abs"||m==="pushup"||m==="plank")head=m==="abs"?-.04-.14*t:hip.y<.13?-.04:0;
  if(m==="bridge"||m==="leglift"&&(h("reverse")||h("vertical")))head=PI/2-tilt-.04;
  const up=v(0,cos(tilt),-sin(tilt)),front=v(0,sin(tilt),cos(tilt));
  const local=(y,z=0)=>add(add(hip,up,y),front,z);
  const shoulder=local(torso+rise);
  const across=v(cos(waistTurn),-sin(tilt)*sin(waistTurn),-cos(tilt)*sin(waistTurn));
  const limbs=sides.map(s=>{
    const socket=at(hip,pelvis*s,0,0);
    let ankle=v(foot*s,.087,toe),knee,shoe=footPitch;
    const a=phase+(s===1?0:PI);
    const one=h("one")&&s<0;
    const u=h("alternate")?((s===1)===(c<.5)?phaseAt(c*2):0):t;
    if(legMotion) {
      const {k,l}=legMotion(s);
      knee=add(socket,arc(k),thigh);
      ankle=add(knee,arc(l),shin);
      if(m==="pull"||m==="dip")shoe=.41;
      if(m==="hang")shoe=.56-t*1.26;
      if(m==="leglift")shoe=footPitch-(l-PI/2); // the foot turns with the shin, so raised soles face the ceiling
      if(m==="proneCurl")shoe=footPitch+1.691*t;
    }
    if(m==="calf"&&!h("shrug")||h("prone")) ankle=v(s*foot,.087*cos(shoe)+.192*sin(shoe),toe+.192-.192*cos(shoe)+.087*sin(shoe));
    if(m==="rope")ankle.y+=.119*t;
    if(h("deficit"))ankle.y+=.06;
    if(m==="standingCurl"&&s===1){
      knee=add(socket,arc(.084),thigh);
      ankle=add(knee,arc(-.239-1.733*t),shin);shoe=1.618*t;
    }
    if(h("climber")){
      const step=phaseAt(c+(s===1?0:.5));
      knee=add(socket,arc(-1.245+2.46*step),thigh);
      ankle=add(knee,arc(-1.282-.177*step-.51*sin(PI*step)),shin);
      shoe=.695;
    }
    if(h("bicycle")){
      const step=phaseAt(c+(s===1?0:.5));
      knee=add(socket,arc(1.792+1.664*step),thigh);
      ankle=add(knee,arc(1.716-.437*step),shin);
    }
    if(["cableRow","erg","benchdip"].includes(m))ankle.y=.087*cos(shoe)-.076*sin(shoe);
    if(m==="legs"){
      knee=at(socket,0,-.03,sqrt(thigh**2-.03**2));
      const f=h("single")&&s===-1?0:h("ham")?1-t:t;
      ankle=add(knee,arc(1.58*f-.056),shin);shoe=-1.27*f;
    }
    if(m==="bridge"&&h("single")&&s===-1) {
      knee=add(socket,arc(2.44),thigh);ankle=add(knee,arc(2.36),shin);shoe=-1.8;
    }
    if(m==="split"||m==="walk"){
      const frontLeg=m==="walk"?(c<.5?1:-1):1;
      const fixed=h("rear")||!(h("step")||h("reverse")||m==="walk");
      const gap=fixed?1:m==="walk"?phaseAt(c*2):Math.min(1,t*2);
      if(s===frontLeg)ankle=v(.123*s,.087+(h("reverse")?0:.064*sin(PI*gap)),.334*gap);
      else {
        shoe=1.16*gap;
        ankle=v(.123*s,.087*cos(shoe)+.196*sin(shoe)+(h("reverse")?.064*sin(PI*gap):0),-.46*gap);
        if(h("rear")){shoe=2.9;ankle.y=.503;ankle.z=-.41;} // laces down on the bench
      }
    }
    if(m==="rollout"||m==="kneel"||kneeling){
      knee=v(socket.x,.073,0); ankle=add(knee,arc(-1.879),shin);shoe=1.58;
    }
    if(m==="jacks"){
      const a=.41*t;
      const d=v(s*sin(a),-cos(a),0);
      knee=add(socket,d,thigh);ankle=add(knee,d,shin);
    }
    if(m==="nordic"){
      knee=v(socket.x,.075,0);ankle=add(knee,arc(-2.04),shin);shoe=1.64;
    }
    if(m==="spread"){
      const a=.117+.858*(h("adduct")?1-t:t);
      knee=add(socket,v(s*sin(a),0,cos(a)),thigh);
      ankle=at(knee,0,-shin,0);
    }
    if(m==="hipband"&&s===1){
      const a=.126+.446*t;
      const dir=h("adduct")?v(sin(.49-.64*t),-cos(.49-.64*t),.14).normalize():arc(h("back")?-a:a);
      knee=add(socket,dir,thigh);ankle=add(knee,dir,shin);shoe=h("back")?.13*a:0;
    }
    if(m==="elliptical"){ankle=v(s*.123,.346+.093*cos(a),.069+.298*sin(a));}
    if(m==="bike"){
      ankle=h("recline")?v(s*.15,.369+.15*cos(a),.667+.15*sin(a)):v(s*.151,.317+.166*cos(a),.164+.166*sin(a));
    }
    if(m==="stairs")ankle=v(s*.121,.318+.108*cos(a),.236+.127*cos(a));
    if(m==="run"){
      ankle=v(s*.107,.107+Math.max(0,-sin(a))*(h("walk")?.098:.315),.35*cos(a));
      shoe=.8*Math.max(0,-sin(a));
    }
    if(m==="sled"&&h("calf")){ankle=v(s*.196,1.222,.594);shoe=-2.56+.68*t;} // soles against the plate, toes up
    else if(m==="sled"){ankle=v(s*(h("narrow")?.12:.195),.628+(.60-.267*t),.60-.267*t);shoe=-3*PI/4;}
    if(m==="hack"){ankle=v(s*(h("narrow")?.134:.195),.118,.142);shoe=-.43;}
    const legPole=v(s*(foot>.2?.38:.14),.62,1);
    if(m==="sled")legPole.set(.14*s,1,-.55);
    if(m==="split"&&h("rear")&&s!==1)legPole.set(.14*s,-1,.3);
    if(m==="abs"&&h("frog"))legPole.set(s,.32,.2);
    if(m==="hack")legPole.set(.14*s,1,1);
    if(m==="cableRow"||m==="erg"||m==="bike"||m==="twist")legPole.set(.16*s,1,.5);
    if(m==="calf"&&seated)legPole.set(0,1,1);
    knee??=joint(socket,ankle,thigh,shin,legPole);
    const sh=add(shoulder,across,s*width);
    let elbow,grip,axis=v(1),pole=v(s*.23,-1,-.33),neutral=0,twist,flat,idle,point,flex;
    const hand=(x,y,z)=>at(sh,x*s,y,z);
    const fixed=(x,y,z)=>v(x*s,y,z);
    const sweep=(angle,spread=0)=>v(s*sin(spread),-cos(angle)*cos(spread),sin(angle)*cos(spread));
    const bend=(dir,fore)=>{elbow=add(sh,dir.normalize(),arm);grip=add(elbow,fore.normalize(),forearm);};
    const rest=()=>{bend(sweep(.03,.117),sweep(.123,.171));axis=v(0,0,s);neutral=1;};
    const horizontal=()=>{axis=v(0,0,s);neutral=1;}; // palms facing each other
    const turn=a=>{axis=v(cos(a),0,-s*sin(a));};
    if(m==="machineDip"){
      grip=hand(.081,-.33-.291*t,.07);pole=v(s*.18,-.21,-1);horizontal();
    }else if(m==="machineRow"||m==="kneelingRow"){
      const rear=h("rear"),high=h("high")||m==="kneelingRow";
      const b=1.506*t;
      grip=rear?hand(.622*sin(b),0,.622*cos(b)):hand(.042,high?.306-.44*t:-.072,.551-.374*t);
      pole=v(s*.372,-1,-1);horizontal();
    }else if(m==="machineCrunch"||m==="cableAbs"||m==="kneelingTriceps"){
      if(m==="kneelingTriceps"){
        elbow=hand(-.057,-.219,.211);
        elbow=add(sh,elbow.sub(sh).normalize(),arm);
        grip=add(elbow,arc(4.153-2.481*t),forearm);
      }else {grip=local(.583,.117);grip.x=s*.173;horizontal();}
    }else if(m==="machineShrug"||m==="machineDead"){
      grip=hand(.105,-.625,m==="machineDead"?-.135*t:.101);horizontal();
    }else if(m==="proneCurl"){grip=hand(.041,-.398,.32);horizontal();}
    else if(m==="standingCurl"){grip=fixed(.246,1.347,.451);}
    else if(m==="rotator"){
      if(h("prone")){
        elbow=hand(.308,-.055,0);elbow=add(sh,elbow.sub(sh).normalize(),arm);
        grip=add(elbow,arc(.145+1.686*t),forearm);
      }else if(s===1){
        const a=(h("external")?t:1-t)*1.696-.765;
        bend(sweep(.08,.046),v(sin(a),.036,cos(a)));horizontal();
      }else {rest();idle=true;}
    }else if(m==="highCurl"){
      bend(v(s,-.032,0),v(s*cos(.051+2.25*t),sin(.051+2.25*t),.064));twist=8;
    }else if(m==="pinch"){rest();}
    else if(m==="squeeze"){
      grip=hand(.047-width,-.13,.229+(h("plate")?.382*t:0));pole=v(s,-1,-.221);horizontal();
    }else if(m==="tricepsMachine"){
      bend(sweep(.738,.057),sweep(2.831-1.927*t));horizontal();
    }else if(m==="balance"){
      grip=h("seated")?v(.176*s,.47,-.12):at(hip,.193*s,-.061,-.269);flat=true;point=v(0,0,1); // palms on the bench behind
    }else if(m==="superman"){
      bend(sweep(1.566+.324*t,.139),sweep(1.544+.324*t,.139));
    }else if(m==="heel"){
      const f=s*sin(phase);
      grip=hand(.098,-.152+.102*f,.478+.092*f);pole=v(s,0,-1);
    }else if(m==="concentration"){
      if(s===1){
        elbow=hand(-.026,-.302,-.072);elbow=add(sh,elbow.sub(sh).normalize(),arm);
        grip=add(elbow,arc(.168+2.448*t),forearm);twist=10;
      }else {grip=at(knee,0,.075,0);flat=true;}
    }else if(m==="lat"&&h("twin")){
      grip=hand(-.293+.548*t,.528-.664*t,.203);pole=v(s,-.311,-.065);horizontal();
    }else if(m==="lat"){
      grip=hand((h("vee")?.078:.195)-width,.601-.656*t,.149+.061*t+.05*sin(PI*t));
      if(h("vee")||h("single"))horizontal();
      pole=v(s*.4,-1,-.11);
      if(h("reverse")){axis.negate();pole.set(s*.08,-1,.55);} // palms toward you, elbows in front
    } else if(m==="press") {
      const span=h("squeeze")?.086:h("close")?.238:h("wide")?.497:db?.181+.223*u:.383;
      const y=.628-Math.max(0,span-width)*.156-(floor?.302:h("pins")?.337:h("board")?.34:decline?.402:.441)*u;
      grip=hand(span-width,y,(incline?.107:.012)+(h("smith")?0:.132*u));
      if(h("smith"))grip.z=sh.z+.119;
      pole=h("squeeze")?v(.72*s,-.4,1):v(.183*s,-1,.23);
      if(h("neutral"))horizontal();
      if(h("reverse")){axis.negate();pole=v(.03*s,-1,1.1);} // elbows tucked beside the ribs
      if(one) {idle=true;grip=local(.217,.145);grip.x=s*.089;pole=v(s,.12,.35);}
    } else if(m==="fly"||m==="deck"||m==="cross") {
      const f=m==="fly"?t:1-t, b=-.21+1.71*f;
      const side=sin(b), straight=cos(b);
      const height=m==="fly"?(incline?.16:0):m==="cross"?h("high")?-.58+.78*f:h("low")?.31-.96*f:-.18:0;
      const dir=m==="fly"?v(side*s,straight,height):v(side*s,height,straight);
      grip=add(sh,dir.normalize(),.635);
      pole=m==="fly"?v(.2*s,-.16,1):v(s*.18,-1,-.09);
      if(m!=="fly"){axis=v(0,-s,0);neutral=1;} // upright handles, palms facing each other
      else turn(h("twist")?t*PI/2:PI/2);
      if(one) {idle=true;grip=local(.22,.145);grip.x=s*.11;}
    } else if(m==="machinePress"||m==="cablePress") {
      grip=h("overhead")?hand(.164-.108*t,.145+.488*t,.116-.083*t):hand(.104-.06*t,(h("high")?.275:h("low")?-.23:0)*t,.18+(h("high")||h("low")?.401:.469)*t);
      pole=v(.43*s,-1,-.22);
    } else if(m==="skull"||m==="pullover"){
      const start=m==="skull"?PI+(h("chin")?-.282:.115):PI;
      const angle=m==="skull"?start:start+(h("bent")?1.183:1.46)*t;
      const angle2=angle+(m==="skull"?.147+(h("behind")?1.86:1.385)*t:h("bent")?.64:.22);
      bend(sweep(angle,db&&m==="pullover"?-.26:0),sweep(angle2,db&&m==="pullover"?-.216:0));
      if(db&&h("over"))twist=168;
      else if(db&&h("reverse"))twist=14;
      else if(db||h("rope")) horizontal();
      if(h("reverse"))axis.negate();
      if(one) {idle=true;twist=undefined;grip=local(.21,.145);grip.x=s*.081;elbow=null;}
    } else if(m==="pushup"||m==="plank"){
      if(h("reverse"))axis.negate();
      const wide=h("change")?.141+.26*Math.min(1,Math.max(0,(t-.283)*2.31)):h("handle")?.054:h("wide")?.427:h("close")?.128:.289;
      const height=h("elevated")?.472:h("handle")?.089:.045;
      point=v(0,0,h("reverse")?-1:1);
      if(m==="plank") {
        elbow=at(sh,0,-arm,0);
        grip=at(elbow,0,0,forearm);flat=true;
      } else {
        grip=fixed(wide,height+(h("plyo")?.098*Math.max(0,1-3*t):0),h("elevated")?.432:.529);
        pole=v(s*(h("reverse")?.08:.7),0,-1);
      }
    } else if(m==="benchdip"){
      grip=fixed(.268,.452,.022);pole=v(s*.313,0,-1);flat=true;point=v(0,0,1);
    } else if(m==="dip"||m==="hang"&&h("dip")){
      grip=fixed(.308,.892,.094);pole=v(s*.06,0,-1);
    } else if(m==="pull"||m==="hang"){
      const span=h("vee")?.087:h("chin")?.199:.36;
      if(h("chin")&&(!h("mixed")||s>0))axis.negate();
      if(h("vee"))horizontal();
      grip=fixed(span,2.411,.085);
      pole=h("chin")&&(!h("mixed")||s>0)?v(s*.06,-1,.9):v(s*.62,-1,-.2); // palms toward you: elbows in front
    } else if(m==="overhead"){
      const span=h("arnold")?.143+.217*sin(t*PI):db?.388-.203*u:.294;
      grip=hand(span-width,.108+.529*u,.207*(1-u)+.049+.062*sin(PI*u));
      if(h("smith")){grip.z=.169;grip.y-=.018;}
      pole=v(.46*s,-1,-.29);
      if(h("arnold"))turn(-PI*(1-t)); // palms toward you, then facing each other, then forward
      if(h("neutral"))horizontal();
      if(h("reverse"))axis.negate();
    } else if(m==="upright"){
      grip=hand(mix2(-.047,db?.05:.01,u),-.623+.45*u,h("smith")?.19:.17+.03*u+.02*sin(PI*u));
      pole=v(s,.62,-.12);
    } else if(m==="shrug"){
      if(db)rest();
      else {grip=hand(h("snatch")?.272:.08,h("snatch")?-.555:-.627,h("behind")?-.154:.159);pole=v(s,0,-.3);}
    } else if(m==="biceps"||m==="preacher"){
      const alpha=h("concentration")?.149:m==="preacher"?.782:h("drag")?-.75*t:.018;
      const spread=h("wide")?.187:h("close")?-.06:.071;
      const start=h("concentration")?.551:m==="preacher"?.9:db?.14:.391;
      const end=m==="preacher"?2.97:h("drag")?1.86:2.38;
      const side=h("cross")?-1.087*u:h("wide")?.41:h("close")?-.119:0;
      bend(sweep(alpha,spread),sweep(start+(end-start)*u,side));
      if(h("plate")){bend(sweep(.021,-.16),sweep(.464+1.866*t,-.166));}
      // Palms up. Dumbbells start beside the legs with the thumbs forward and turn up on the way.
      axis=v(-1);
      if(h("zottman")){const over=sin(PI/2*(Math.min(1,Math.max(0,(c-.42)*6.25))-Math.max(0,(c-.9)*10)))**2;twist=8+165*over;}
      else if(h("hammer")) horizontal();
      else if(db&&!h("reverse")) twist=8+72*Math.max(0,1-u*2.2)**2;
      if(h("reverse"))axis.negate();
    } else if(m==="pushdown"){
      bend(sweep(.11,.029),sweep(1.68-1.613*t,h("rope")?-.223+.318*t:-.198));
      if(h("rope")||one)horizontal();
      if(h("reverse"))axis.negate();
    } else if(m==="extension"){
      const together=h("shared")||h("rope");
      bend(sweep(3.302,-.077),sweep(5.242-1.874*t,together?-.373:.075));
      if(together||db)horizontal();
    } else if(m==="kick"){
      bend(sweep(-1.27,.13),sweep(.34-1.49*t,.075));
      horizontal();
    } else if(m==="wrist"){
      elbow=hand(-.046,-.221,-.223);
      elbow=add(sh,elbow.sub(sh).normalize(),arm);
      const wrist=at(elbow,0,0,.264);
      grip=add(elbow,at(wrist,0,.082*sin(-.82+1.63*t),.082*cos(-.82+1.63*t)).sub(elbow).normalize(),forearm);
      // Palms up, or palms down for "reverse". Only the wrist works.
      if(!h("reverse"))axis.negate();
      flex=(h("reverse")?-1:1)*(-.5+1.05*t);
    } else if(m==="lateral"||m==="raise"){
      const angle=.16+u*(h("full")?2.94:h("partial")?1.098:1.378);
      const plane=m==="lateral"?1.46:h("scaption")?.74:0;
      const dir=a=>v(s*sin(a)*sin(plane),-cos(a),sin(a)*cos(plane));
      bend(dir(angle),dir(angle+.146));
      if(bent) {
        const rotated=a=>v(s*sin(a),-cos(a),.108);
        bend(rotated(angle),rotated(angle+.14));
      }
      if(h("plate")){bend(sweep(angle,-.021),sweep(angle+.146,-.015));horizontal();}else turn(plane);
    } else if(m==="hinge"&&!h("good")){
      const span=h("sumo")?.175:h("snatch")?.47:h("trap")?.343:.275;
      if(h("trap"))horizontal();
      const z=h("trap")?.045:h("dead")?.204:.185;
      const y=sh.y-sqrt(.656**2-(span-width)**2-(sh.z-z)**2);
      grip=fixed(span,y,z);pole=v(s*.28,0,-1);
    } else if(m==="row"||m==="tbar"){
      const offset=gear==="Kettlebell"?.354-width:m==="tbar"?-.102:h("high")?.218:.053;
      grip=hand(offset,-.615+.444*u,h("smith")?-.12:-.066-.309*u);
      pole=v(s*(h("high")?1:.144),.6,-1);
      if(m==="tbar")grip.z=-1.19+sqrt(1.484**2-(grip.y-.067)**2);
      if(h("neutral")||h("one")||m==="tbar")horizontal();
      if(h("reverse"))axis.negate();
      if(one&&h("supported")){grip=fixed(.25,.452,.43);flat=true;} // the other hand leans on the bench
      else if(one){rest();idle=true;}
    } else if(m==="cableRow"||m==="erg"||m==="face"){
      const mask=m==="face";
      const pull=m==="erg"?Math.max(0,(t-.45)/.55):t;
      grip=hand((mask?.082+.21*t:h("one")||h("high")?.228:m==="erg"?.193:.077)-width,mask?.097+.055*t:h("high")?.039:-.207,.598-(mask?.441:.382)*pull);
      pole=mask?v(s,.2,-.5):v(s*.32,-1,-1);
      if(m!=="erg")horizontal();
    } else if(m==="straight"){
      bend(sweep(1.68-1.521*t,.07),sweep(1.87-1.526*t,0));
      if(h("rope"))horizontal();
    } else if(m==="swing"){
      const angle=1.604*t-.557*(1-t);
      grip=hand(-width+(h("one")?0:.056),-.613*cos(angle),.613*sin(angle));
    } else if(m==="knee"||m==="calf"||h("good")){
      if(h("overhead")){grip=hand(.291,.563,.044-sh.z);pole=v(s,-1,-.12);}
      else if(h("zercher")){bend(sweep(.312),sweep(2.721,-.313));bar=at(elbow,-elbow.x,.034,.025);}
      else if(h("goblet")){grip=hand(.068-width,-.106,.247);horizontal();}
      else if(h("front")){grip=hand(.039,.026,.097);pole=front.clone().add(v(s*.29,0,0));}
      else if(h("arms")){bend(sweep(PI/2),sweep(1.62));if(gear==="Barbell")bar=local(.562,.101);}
      else if(h("plie"))grip=hand(.056-width,-.615,.138);
      else if(db)rest();
      else if(gear==="Machine"&&seated)grip=at(hip,.167*s,.187,.419);
      else if(gear==="Machine")grip=hand(.083,-.194,.227);
      else {
        grip=local(.548,-.085);grip.x=s*.395;
        pole=up.clone().negate().addScaledVector(front,-.44).add(v(s*.54));
      }
    } else if(m==="bridge"){
      if(gear==="Barbell"){grip=at(bar,s*.239,0,0);pole=v(s*.69,-1,0);}
      else {grip=fixed(.312,.055,-.016);pole=v(s,0,0);}
    } else if(m==="run"||m==="stairs") {
      const swing=.68*cos(a);
      bend(sweep(-swing,.213),sweep(1.285-swing,.121));
    } else if(m==="bike"||m==="elliptical"){
      grip=h("recline")?hand(.079,-.435,.171):m==="elliptical"||h("fan")?hand(.073,-.104,.389-.174*sin(a)):fixed(.279,1.12,.546);
    } else if(m==="spread"){grip=at(hip,.264*s,.052,-.073);}
    else if(m==="apart"){bend(sweep(1.57,.146+1.315*t),sweep(1.636,.146+1.315*t));horizontal();}
    else if(m==="hipband") {grip=hand(.106,-.232,.432);}
    else if(m==="jacks"){const a=.14+2.78*t,b=a+.06;bend(v(s*sin(a),-cos(a),.03),v(s*sin(b),-cos(b),.16));}
    else if(m==="deadbug"&&h("bicycle")){grip=local(.69,.017);grip.x=s*.116;pole=v(s,0,.15);}
    else if(m==="deadbug"){const a=PI+1.48*phaseAt(c+(s===1?.5:0));bend(sweep(a),sweep(a+.055));}
    else if(m==="leglift"&&h("cocoon")){const b=4.596-2.156*t;bend(sweep(b),sweep(b+.136));}
    else if(m==="leglift"){
      // Support the lift with the arms flat beside the body. Point the elbow
      // outwards so the bent arm cannot fold underneath the floor or pad.
      grip=at(sh,.085*s,-.087,.607);
      pole=v(s,0,0);
    }
    else if(m==="nordic"){grip=hand(.069,-.244,.374);}
    else if(m==="rope"){bend(sweep(-.113,.202),sweep(.34+.12*sin(phase),.46)); horizontal();}
    else if(m==="kneel"){grip=local(.694,.11);grip.x=s*.128;}
    else if(m==="rollout"){grip=fixed(.164,gear==="Barbell"?.221:.125,sh.z+sqrt(Math.max(0,.641**2-(sh.y-(gear==="Barbell"?.221:.125))**2)));}
    else if(m==="twist"){grip=local(.32,.388).addScaledVector(across,s*.044).add(v(.43*sin(waistTurn),0,0));}
    else if(m==="abs"||m==="back"){
      if(h("diagonal")||h("oblique")){grip=add(local(.66,.018),across,s*.132);pole=v(s,.16,.18);}
      else if(h("medicine")){grip=local(.437,.277);grip.x=s*.121;}
      else if(h("overhead"))bend(up,up);
      else {grip=local(.498,.148);grip.x=-s*.061;pole=v(s,-1,.4);}
    } else if(m==="legs"||m==="hack"||m==="sled"){
      grip=at(hip,.264*s,.052,.125);
    } else if(m==="walk"||m==="split"){
      if(db)rest();
      else if(gear==="Barbell"){grip=local(.548,-.085);grip.x=s*.394;pole=v(.44*s,-1,-.63);}
      else {grip=at(hip,.163*s,.153,.054);pole=v(s*.4,0,-1);}
    } else throw new Error("Unknown motion "+m);
    if(one&&!["row","skull","fly","press"].includes(m)){rest();idle=true;}
    let fold;
    if(!elbow){pole=pole.clone();elbow=joint(sh,grip,arm,forearm,pole);fold=pole.negate();}
    return {s,ankle,knee,socket,shoulder:sh,elbow,grip,axis,shoe,fold,neutral,twist,flat,idle,point,flex};
  });
  if(!bar)bar=h("one")||m==="concentration"?limbs[1].grip.clone():limbs[0].grip.clone().lerp(limbs[1].grip,.5);
  return {id:r.id,hip,tilt,head,bar,limbs,up,front,shoulder,local,waistTurn,t,c};
}
