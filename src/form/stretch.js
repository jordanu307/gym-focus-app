import {v,lengths,joint} from "./poses.js";
import {skeleton,at,along,arc,mid,plant,hand,leg,reach,stride,step,PI,sin,cos,sqrt} from "./skeleton.js";

const seated=new Set(["chest","tilt","chairsides","chairquad","widechair","upper","chairreach","seatedtri","chairfour","chairham"]);
const floor=new Set(["lower","double","glutes","hamstrings"]);
const forward=v(0,0,1),up=v(0,1);
const supported=(s,sh,{knee})=>hand(at(knee,0,.082,-.12),v(s,-1,-.4));

// Enter, settle, then release. The timer samples the middle of the hold.
// Hands and feet touching supports use fixed world anchors.
export function stretchPose3D({move:id,direction:d},c,female){
  const t=step(c,.02,.4)*(1-step(c,.68,.98));
  const pelvis=female?.107:.096;
  const p={seated:seated.has(id)};
  if(p.seated){
    p.hip=v(0,.545,0);
    p.legs=s=>leg(plant(s*.149,.462));
  }
  if(floor.has(id)){
    p.hip=v(0,.141,0);
    p.tilt=PI/2;
    p.head=-.065;
  }
  switch(id){
    case "chest":
      p.arms=s=>reach(arc(-.07-.28*t,s*.18),arc(1.16-.24*t,-s*.21));
      break;
    case "goalpost":
      p.arms=s=>reach(v(s,-.24,.31-.51*t),v(.06*s,1,.13-.26*t));
      break;
    case "clasp":
      p.arms=s=>hand(v(.026*s,.931+.091*t,-.246-.15*t),v(s,-1,-.3));
      break;
    case "shoulders":{
      const across=v(-d*(.66+.66*t),.04,1-.54*t).normalize();
      const elbow=along(v(d*(female?.181:.206),1.492),across,lengths.arm);
      p.arms=s=>s===d?reach(across,v(-d,.15,.23)):
        hand(at(elbow,.035*d,-.03,.077),v(-.12*d,-1,.58));
      break;
    }
    case "hug":
      p.arms=(s,sh,{local})=>hand(local(.46+.047*s,.18,-s*(.122+.084*t)),v(s,-.59+.34*s,1));
      break;
    case "shelf":{
      const z=-.12*t;
      p.hip=v(0,.941-.027*t,z);
      p.tilt=-1.04-.46*t;
      p.legs=s=>leg(plant(s*.155,.004));
      p.arms=s=>hand(v(s*.193,.965,1.065),v(s,-.3,0));
      break;
    }
    case "biceps":
      p.arms=s=>s===d?reach(arc(.055,s*(.22+.4*t)),arc(.1,s*(.23+.45*t))):undefined;
      break;
    case "palms":
      p.arms=s=>reach(arc(-.1-.46*t,s*.17),arc(-.08-.46*t,s*.17));
      break;
    case "wide":
      p.arms=s=>reach(v(s,-.35,.13-.33*t),v(s,-.33,.18-.33*t));
      break;
    case "forearms":case "palm":{
      const angle=.56+1.02*t;
      const grip=v(.06*d,1.46,.532);
      p.arms=s=>s===d?hand(grip,v(d,-1,0)):
        hand(at(grip,-.025*d,-.054*sin(angle),.056*cos(angle)+.03),v(-d,-1,.04));
      p.wrist=angle;
      break;
    }
    case "prayer":
      p.arms=s=>hand(v(s*.024,1.468-.218*t,.244),v(s,-.38,0));
      break;
    case "sides":case "chairsides":case "crescent":
      p.roll=.317*d*t;
      p.arms=(s,sh,{local})=>id==="crescent"&&s===d?
        reach(v(s*(.41-.57*t),1,.03),v(-s*(.09+.34*t),1,.03)):
        hand(v(s*(p.seated?.31:.26),sh.y-.565,.065),v(s,0,-1));
      break;
    case "quads":case "sidequad":{
      const lying=id==="sidequad";
      if(lying){
        p.hip=v(0,.224,0);p.sideLying=true;p.headRoll=d*.49;p.tilt=-PI/2;p.roll=d*PI/2;
      }else p.wall=.543;
      p.legs=(s,socket)=>{
        if(s!==d)return lying?leg(at(socket,.044*d,-.025,-.858),1.39,v(d,0,0)):leg(plant(s*.117,.036));
        return lying?leg(at(socket,-d*(.321-.043*t),.01,-.035+.035*t),-.95,v(0,0,-1)):
          leg(at(socket,s*.025,-.035+.035*t,-.322+.04*t),-2.12,v(0,-1,0));
      };
      p.arms=(s,sh,{ankle})=>s===d?hand(lying?at(ankle,0,.061,.054):at(ankle,s*.054,.058,0),lying?v(-d,1,0):v(s,0,-1)):
        lying?hand(v(.337*d,.072,.985),v(-d,.04,1)):hand(v(s*.24,1.379,.519),v(s,-1,0));
      break;
    }
    case "chairquad":
      p.hip=v(d*.173,.545,0);
      p.legs=s=>s===d?leg(plant(d*.315,-.124-.16*t,1.13),1.13,v(.15*d,0,1)):leg(plant(.03*d,.45));
      p.arms=s=>s===d?hand(v(s*.443,.608,.016),v(s,0,-1)):hand(v(-d*.126,.527,.122),v(-d,0,-1));
      break;
    case "inner":
      p.hip=v(0,.124,0);p.tilt=-.29;
      p.legs=s=>leg(v(s*.09,.093,.48-.056*t),-.97,v(s,.61-.48*t,0));
      p.arms=(s,sh,{ankle})=>hand(at(ankle,0,.119,.019),v(s,-.35,0));
      break;
    case "shift":{
      const x=-d*.139*t, span=.527-pelvis+.139*t;
      p.hip=v(x,.087+sqrt(.866**2-span**2),0);
      p.legs=s=>leg(plant(s*.527,.006),0,v(s*.68,0,1));
      p.arms=s=>hand(at(p.hip,s*.183,.096,.076),v(s,0,-1));
      break;
    }
    case "widechair":
      p.legs=s=>leg(plant(s*.43,.316),0,v(s,0,1));
      p.tilt=-.06-.352*t;p.arms=supported;
      break;
    case "tilt":
      p.headRoll=d*.34*t;
      p.arms=(s,sh,{knee})=>hand(at(knee,0,.08,-.17+.03*t),v(s,-1,-.4));
      break;
    case "upper":
      p.twist=d*.68*t;
      p.arms=(s,sh,{local})=>hand(local(.443+.043*s,.157,-s*.141),local(-.25,.48,s*.56).sub(p.hip));
      break;
    case "round":
      p.tilt=-.133*t;p.head=-.18*t;p.arch=.044*t;
      p.arms=(s,sh,{local})=>hand(local(.456,.442+.175*t,s*.027),v(s,-1,.2));
      break;
    case "chairreach":
      p.arms=s=>reach(arc(2.47+.58*t,s*.22),arc(2.79+.38*t,-s*.13));
      break;
    case "lower":case "double":case "hamstrings":{
      const two=id==="double",straight=id==="hamstrings";
      const flex=s=>two&&s!==d?step(t,.21,1):two?step(t,0,.79):t;
      // Start bent with the foot planted. Reach for each leg as it comes within arm's length.
      const upper=s=>arc(straight?3.48-.213*t:2.46+1.41*flex(s));
      p.legs=(s,socket)=>!two&&s!==d?leg(v(s*.121,.126,.869),-1.43):
        stride(upper(s),arc(straight?2.17+.986*t:.424+.811*flex(s)),straight?-.1:1.02*flex(s));
      p.arms=s=>{
        const side=two?s:d;
        const thigh=along(at(p.hip,side*pelvis),upper(side),straight||two?.323:.424);
        const contact=at(thigh,s*(two?.083:.073),straight||two?-.032:.044,straight?.034:two?.067:-.033);
        const grip=straight?contact:mid(v(.232*s,.314,-.043),contact,step(flex(side),.19,.88));
        return hand(grip,v(s,-.77,.3));
      };
      break;
    }
    case "cat":
      p.hip=v(0,.509,0);p.tilt=-1.292;p.head=-.18-.64*t;p.arch=.104*t;
      p.legs=s=>stride(arc(0),arc(-1.69),2.97);
      p.arms=s=>hand(v(s*.195,.026,.562),v(s,0,-1));
      break;
    case "triceps":case "seatedtri":{
      const upper=v(d*(.49-.54*t),1,.108).normalize();
      const elbow=along(v(d*(female?.181:.206),(p.hip?.y??.947)+.545),upper,.314);
      p.arms=s=>s===d?reach(upper,v(-.14*d,-1,-.69)):
        hand(at(elbow,-d*.061,.038,.012),v(-d,.35,1));
      break;
    }
    case "elbowwall":
      p.wall=.68;p.tilt=-.65-.267*t;
      p.hip=v(0,.941-.023*t,-.104*t);
      p.arms=(s,sh)=>s===d?reach(v(0,sqrt(.314**2-(.625-sh.z)**2),.625-sh.z),v(0,.045+.35*t,-1)):
        hand(v(s*.262,1.32,.657),v(s,-1,0));
      break;
    case "glutes":case "chairfour":{
      const chair=p.seated;
      if(chair)p.tilt=-.05-.24*t;
      const supporting=chair?leg(plant(-d*.129,.45)):stride(arc(3.31+.1*t),arc(.623+.49*t),.74);
      const socket=at(p.hip,-d*pelvis);
      const knee=chair?joint(socket,supporting.ankle,.438,.432,v(0,0,1)):along(socket,supporting.upper,.438);
      const cross=at(mid(socket,knee,.78),-d*.04,chair?.134:.039,chair?0:.132);
      p.legs=s=>s===d?leg(cross,-.36,v(d,1,.2)):supporting;
      p.arms=(s,sh,{knee:own})=>chair?hand(at(s===d?own:cross,s*.029,.081,0),v(s,0,-1)):
        hand(at(mid(socket,knee,.65),s*.084,-.031,.069),v(s,-1,.56));
      break;
    }
    case "glutehug":{
      p.hip=v(0,.128,0);
      const foot=v(d*(.141-.108*t),.087,.401-.087*t);
      const pole=v(-d*.39*t,1,0);
      const knee=joint(at(p.hip,d*pelvis),foot,.438,.432,pole.clone());
      p.legs=s=>s===d?leg(foot,0,pole):leg(v(s*.129,.125,.868),-1.43);
      p.arms=s=>hand(at(knee,s*.07,-.074,.093),v(s,-.62,.12));
      break;
    }
    case "chairham":case "hinge":{
      const chair=p.seated;
      p.tilt=-.12-(chair?.445:.635)*t;
      if(!chair)p.hip=v(0,.886-.045*t,-.091*t);
      p.legs=s=>s!==d?leg(plant(s*.146,chair?.45:.01)):
        leg(plant(s*.142,chair?.749:.309,-.765),-.765);
      p.arms=(s,sh,{knee,socket})=>hand(at(mid(socket,knee,.71),s*.045,chair?.101:.175,.012),v(s,-.5,-.3));
      break;
    }
    case "calves":case "soleus":{
      const bent=id==="soleus";
      p.wall=.725;
      const z=.123*t;
      p.hip=v(0,bent?.886-.088*t:.087+sqrt(.866**2-(.346+z)**2),z);
      p.tilt=-.225-.229*t;
      p.legs=s=>leg(plant(s*.126,s===d?(bent?-.21:-.346):.34));
      p.arms=s=>hand(v(s*.212,1.344,.702),v(s,-1,0));
      break;
    }
    case "towel":
      p.hip=v(0,.128);p.tilt=-.114;
      p.legs=s=>leg(v(s*.151,.128,.866),-1.32-(s===d?.361*t:0));
      p.arms=s=>hand(v(d*.124+s*.129,.484+.029*t,.471-.09*t),v(s,-1,0));
      p.toes=v(d*.151,.264,.982-.059*t);
      break;
    default:throw Error("Missing stretch "+id);
  }
  const pose=skeleton(c,female,p);
  for(const limb of pose.limbs){
    const {s,grip,elbow}=limb;
    limb.fingers=grip.clone().sub(elbow).normalize();
    limb.palm=v(-s,0,.08);
    if(p.wall&&(id!=="quads"&&id!=="elbowwall"||s!==d)||id==="goalpost"){
      limb.fingers=up;limb.palm=forward;
    }else if(id==="cat"||id==="shelf"){
      limb.fingers=forward;limb.palm=v(0,-1);
    }else if(id==="prayer")limb.fingers=up;
    else if(p.wrist){
      const a=p.wrist;
      limb.fingers=v(0,-sin(a),cos(a));
      limb.palm=v(0,cos(a),sin(a)).multiplyScalar((id==="palm"?1:-1)*s*d);
    }else if(id==="wide")limb.palm=up;
    else if(id==="palms"||id==="biceps"){
      limb.palm=v(0,0,-1);
      if(id==="biceps"&&s===d)limb.fingers=v(0,-1,0);
    }
    if(id==="sidequad"){
      limb.roll=d*PI/2;
      limb.shoe=s===d?-1.16:1.6;
      limb.lying=true;
    }
    if(id==="inner")limb.roll=-s*PI/2;
    if((id==="glutes"||id==="chairfour")&&s===d)limb.yaw=-d*1.46;
  }
  return pose;
}
