import {v,phaseAt,LIE} from "./poses.js";
import {skeleton,arc,at,along,hand,reach,leg,stride,plant,relax,PI,sin,cos,step} from "./skeleton.js";

const half=PI/2;
const chest=(s,sh,{local})=>hand(local(.493,.208,.131*s),v(s,-1,-1));
const fixedLegs=(x,z)=>s=>leg(plant(x*s,z));

function ball(c,female,{has:h}){
  const t=phaseAt(c),tuck=h("tuck"),side=h("side"),balance=h("balance");
  const radius=.293;
  if(h("curl")){
    const a=.62+.209*t,hip=v(0,.156+.545*sin(a),-.545+.545*cos(a));
    const ball=v(0,radius,.72-.424*t);
    return skeleton(c,female,{hip,tilt:half+a,head:-a,ball,
      legs:s=>leg(at(ball,.116*s,.384),-1.23,v(0,1,.069)),
      arms:(s,sh)=>hand(at(sh,s*.243,-.054,.608),v(s,.01,-1))});
  }
  if(tuck){
    const hip=v(0,.708+.184*t,.079*t);
    const ball=v(0,radius,-.804+.369*t);
    return skeleton(c,female,{hip,tilt:-half-.31*t,ball,
      legs:s=>leg(at(ball,.094*s,.387+.003*t,-.061+.196*t),2.54+.21*t,v(.099*s,-1,0)),
      arms:s=>hand(v(.222*s,.069,.559),v(s,-.151,-1))});
  }
  if(balance||side||h("hyper")){
    const tilt=balance?-half+.046*t:-half+(side?.071:.013)+(side?.41:.476)*t;
    const hip=balance?v(0,.706,-.063):v(0,.757,-.128),ball=v(0,radius,0);
    return skeleton(c,female,{hip,tilt,twist:side?-half:0,ball,
      legs:s=>balance?stride(arc(-1.274-.307*t,.157*s),arc(-1.233-.287*t,.152*s),1.292):
        leg(plant(.158*s,-.799,1.202,.005),1.202,v(.12*s,1,-.428)),
      arms:(s,sh,{local})=>balance?hand(v(.239*s,.081,.576),v(s,0,-1)):
        side?s>0?hand(local(.756,.002,.178),v(.17,1,.042)):hand(local(.287,.143),v(1,-1,.3)):
        hand(local(.41,.18,s*.102),v(s,-.05,-1))});
  }
  const russian=h("russian"),crunch=h("crunch"),a=crunch?-.178+.637*t:russian?0:.597*(1-t);
  const hip=crunch?v(0,.718,.11):v(0,(russian ? .739+.118*t : .735+.08*(1-t))-.545*sin(a),-.545+.545*cos(a));
  const ball=v(0,radius,crunch?0:-.528);
  return skeleton(c,female,{hip,tilt:half-a,head:crunch?-.208*t:a,ball,twist:russian?-1.069*t:0,
    legs:fixedLegs(.203,russian?.327:.443),
    arms:(s,sh,{local})=>russian?hand(local(.549,.621,.056*s),v(s,-.31,1)):
      crunch?hand(local(.689,.049,.156*s),v(s,.35,-1)):hand(at(sh,.337*s,-.127,.492),v(s,1,0))});
}

function elastic(c,female,{has:h}){
  const t=phaseAt(c);
  if(h("morning"))return skeleton(c,female,{tilt:-1.339*t,hip:v(0,.937-.108*t,-.231*t),
    arms:(s,sh,{local})=>hand(local(.539,.086,s*.142),v(s,-1,0))});
  if(h("hip")){
    const a=.591*t;
    return skeleton(c,female,{hip:v(0,LIE+.545*sin(a),-.545+.545*cos(a)),tilt:half+a,head:-a-.07,
      legs:fixedLegs(.176,.436),arms:(s,sh)=>hand(at(sh,s*.096,-.06,.642),v(s,-1,0))});
  }
  if(h("seated"))return skeleton(c,female,{hip:v(0,.573,0),
    legs:()=>stride(arc(1.527),arc(1.246-1.689*t),-.87+.847*t),
    arms:s=>hand(v(.197*s,.474,-.045),v(s,-1,-1))});
  if(h("monster")){
    const wave=sin(2*PI*c);
    return skeleton(c,female,{hip:v(.104*wave,.836+.017*wave*wave,-.127),tilt:-.314,
      legs:s=>leg(plant(.266*s+.069*wave,.204*s*wave,0,.104*Math.max(0,s*cos(c*2*PI))**2)),arms:chest});
  }
  const decline=h("decline");
  return skeleton(c,female,{hip:v(0,decline?.543:LIE,0),tilt:half+(decline?.273:0)-1.393*t,head:-.097,
    legs:s=>leg(v(.132*s,decline?.575:.087,decline?.592:.627)),
    arms:(s,sh,o)=>decline?chest(s,sh,o):hand(at(sh,-sh.x+.119*s,.209+.405*t,.058+.089*t),v(s,-1,.109))});
}

function wire(c,female,{has:h}){
  const t=phaseAt(c),wave=sin(2*PI*c);
  if(h("bosu"))return skeleton(c,female,{hip:v(0,.325,0),tilt:1.433-.738*wave**2,roll:.36*wave,
    legs:fixedLegs(.219,.612),arms:chest});
  if(h("deadlift")||h("through")){
    const through=h("through");
    return skeleton(c,female,{hip:v(0,.927-(through?.193:.442)*t,-.262*t),tilt:-(through?1.074:.792)*t,
      legs:fixedLegs(.254,.063),
      arms:s=>through?reach(arc(.231-1.09*t,-.231*s),arc(.279-1.07*t,-.195*s),v(0,0,1)):
        reach(arc(.029,.232*s),arc(.038,.241*s),v(0,0,1))});
  }
  if(h("elevated"))return skeleton(c,female,{hip:v(0,.474,0),tilt:-.126+.196*t,
    legs:s=>leg(plant(.189*s,.768)),arms:(s,sh)=>hand(at(sh,-sh.x+.071*s,-.231-.184*t,.578-.373*t),v(.54*s,-.43,-1),v(0,0,1))});
  if(h("iron")||h("reverse")){
    const a=h("iron")?1.56-1.381*t:.119+1.481*t;
    return skeleton(c,female,{arms:s=>h("iron")?reach(arc(.179,a*s),arc(.392,a*s)):
      reach(v(s*sin(a),.114,cos(a)),v(s*sin(a-.237),.049,cos(a-.237)),v(0,1))});
  }
  if(h("lying")||h("overhead")){
    const high=h("overhead");
    return skeleton(c,female,{hip:v(0,high?.538:LIE,0),tilt:half,
      legs:high?fixedLegs(.216,.612):()=>stride(arc(1.564),arc(1.519),-1.312),
      arms:()=>high?reach(arc(PI-.134),arc(PI-.104+2.187*t)):reach(arc(1.627),arc(1.689+2.282*t))});
  }
  if(h("oblique"))return skeleton(c,female,{roll:-.467*t,
    arms:(s,sh,{local})=>s>0?hand(local(.121,.022,.184),v(1,-1,0)):hand(local(.533,.114,-.296),v(-1,-1,0))});
  if(h("crunch")){
    const a=.389*t;
    return skeleton(c,female,{hip:v(0,LIE+.545*sin(a),.545*(cos(a)-1)),tilt:half+a,head:-a-.07,
      legs:()=>stride(arc(2.023+1.662*t),arc(1.271+.89*t),-.697),
      arms:(s,sh)=>hand(at(sh,s*.075,-.047,.645),v(s,-1,.23))});
  }
  if(h("shotgun"))return skeleton(c,female,{hip:v(0,.868,-.064),tilt:-.41+.236*t,twist:-.483+.864*t,
    legs:s=>leg(plant(.224*s,.229*s)),arms:(s,sh)=>s<0?relax(s):hand(at(sh,.027,-.235-.189*t,.591-.568*t),v(.49,-.16,-1))});
  if(h("behind"))return skeleton(c,female,{hip:v(0,.538,0),tilt:-.161,head:-.216,
    legs:fixedLegs(.158,.481),
    arms:(s,sh)=>hand(v(s*.528,1.598-.467*t,-.106),v(s,-1,-.21))});
  const press=h("press"),flip=h("flip"),rotation=h("rotation");
  const a=press?0:rotation?1.238*t:-.9+1.8*t;
  const height=press||rotation?0:flip?.098-.411*t:(h("low")?1:-1)*(-.394+.742*t);
  const depth=press?.226+.39*t:flip?.263:.584-.984*height**2;
  return skeleton(c,female,{hip:v(0,.906,0),tilt:flip?-.66*t:0,twist:a,
    legs:fixedLegs(.267,.059),
    arms:(s,sh,{local})=>hand(local(.489+height,depth,.048*s),v(s,-1,-.18))});
}

export const resistance={wire,elastic,ball};
