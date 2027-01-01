import {v,phaseAt,LIE} from "./poses.js";
import {skeleton,arc,at,along,hand,reach,leg,stride,plant,relax,PI,sin,cos,curve,sqrt} from "./skeleton.js";

function chins(c,female,{has:h}){
  const wave=sin(2*PI*c),t=h("side")||h("rocky")?wave**2:phaseAt(c);
  const tuck=h("tuck"),sternum=h("sternum"),rocky=h("rocky");
  const tilt=tuck?1.36:sternum?.114+.759*t:rocky?.235*wave:.112*t;
  const width=h("side")?.412:rocky?.384:h("towel")?.19:.284;
  const y=2.393-(rocky||h("side")?.566:.612)+(sternum?.546:tuck?.376:.606)*t;
  const z=tuck?.111:rocky?-.19*wave:sternum?-.209+.061*t:-.013-.237*t;
  return skeleton(c,female,{hip:v(h("side")?.205*wave:0,y-.545*cos(tilt),z+.545*sin(tilt)),tilt,
    legs:s=>tuck?stride(arc(2.968),arc(1.014),.32):stride(arc(-.129+tilt*.371),arc(-.521+tilt*.46),.546),
    arms:s=>hand(v(width*s,2.393-(h("towel")&&s<0?.312:0),0),v(s*.953,-1,-.513))});
}

function rings(c,female,{has:h}){
  const t=phaseAt(c);
  const [y,z,tilt,angle]=curve(t,[
    [0,1.613,0,.028,-.29],[.22,1.705,-.097,.211,.017],[.47,1.937,-.181,.232,.227],
    [.636,2.225,-.015,-.036,.027],[.767,2.346,.127,-.427,-.113],[1,2.859,.022,-.067,-.146]
  ]);
  const kip=h("kip")?sin(2*PI*c):0;
  return skeleton(c,female,{hip:v(0,y-.545*cos(tilt),z+.545*sin(tilt)),tilt,
    legs:()=>stride(arc(angle-.897*kip*cos(2*PI*c)),arc(angle-.217-.821*kip*cos(2*PI*c)),.738),
    arms:s=>hand(v(.337*s,2.244,0),v(.07*s,-.094,-1),v(0,0,1))});
}

function straps(c,female,{has:h}){
  const t=phaseAt(c),high=h("high"),fall=h("fallout");
  if(h("knees"))return skeleton(c,female,{hip:v(0,.534+.168*t,.109*t),tilt:-1.267-.273*t,
    legs:s=>leg(v(.118*s,.344+.064*t,-.798+.468*t),1.351,v(.15*s,-1,-.072)),
    arms:s=>hand(v(.244*s,.072,.563),v(s,-.3,-1))});
  if(h("split"))return skeleton(c,female,{hip:v(0,.903-.395*t,-.069-.118*t),tilt:-.131-.222*t,
    legs:s=>s<0?leg(v(-.144,.53,-.788),1.314,v(0,-1,.693)):leg(plant(.136,.195)),
    arms:s=>reach(arc(.126),arc(1.958))});
  if(fall||h("push")){
    const a=fall?.586+.661*t:.783+.338*t;
    const z=fall?.795+1.104*t:1.058;
    const y=fall?2.31-sqrt(1.52**2-(z-1.317)**2):.547;
    return skeleton(c,female,{hip:v(0,.164+.859*cos(a),.859*sin(a)),tilt:-a,
      legs:s=>leg(plant(.137*s,0,.481),.481),
      arms:s=>hand(v(s*.278,y,z),v(s,-.073,-1),v(0,0,1))});
  }
  const a=high?1.063-.326*t:1.441-.395*t;
  return skeleton(c,female,{hip:v(0,.119+.856*cos(a),-.856*sin(a)),tilt:a,
    legs:s=>leg(plant(.131*s,0,-.727),-.727),
    arms:s=>hand(v(.292*s,high?1.247:.893,high?-.754:-1.131),v(s,-1,-.369),h("rack")?v(1):v(0,0,1))});
}

function climbing(c,female,{has:h}){
  const t=phaseAt(c),wave=sin(4*PI*c),bridge=h("bridge");
  const a=bridge?.354+1.049*t:.239;
  const hip=bridge?v(0,.793+.862*cos(a),-.862*sin(a)):v(0,1.042+.681*t,-.077);
  return skeleton(c,female,{hip,tilt:a,
    legs:s=>bridge?leg(v(.097*s,.793,0),-.213):leg(v(.073*s,.48+.731*t,.19),.219),
    arms:(s,sh)=>hand(v(.029*s,sh.y+(bridge?.102:.379)+s*.117*wave,bridge?sh.z+.351:.184),v(.44*s,-1,-.659),v(0,1))});
}

function assisted(c,female,{has:h}){
  const t=phaseAt(c);
  if(h("slide")){
    const a=.207+.394*t;
    return skeleton(c,female,{hip:v(0,LIE+.545*sin(a),.545*(cos(a)-1)),tilt:PI/2+a,head:-a-.07,
      legs:s=>leg(plant(.134*s,.825-.517*t,-.463),-.463),arms:(s,sh)=>hand(at(sh,.231*s,-.058,.61),v(s,.046,0))});
  }
  if(h("partner"))return skeleton(c,female,{hip:v(0,female?.166:.146,0),tilt:-PI/2,
    legs:()=>stride(arc(-1.649),arc(-1.69-1.774*t),1.394-.928*t),
    arms:(s,sh)=>hand(v(sh.x-.077*s,.071,sh.z+.231),v(s,.12,-.069))});
  if(h("donkey")){
    const a=.619*t;
    return skeleton(c,female,{hip:v(0,1.054+.082*t,-.111),tilt:-1.339,
      legs:s=>leg(plant(.134*s,.018,a,.134),a),arms:s=>hand(v(.294*s,.698,.706))});
  }
  const belt=h("belt");
  return skeleton(c,female,{hip:v(0,1.352-.388*t,-.154*t),tilt:-.122-.397*t,
    legs:s=>belt||s>0?leg(plant((belt?.312:.104)*s,.063,0,.431)):stride(arc(.084),arc(-.063)),
    arms:(s,sh)=>belt?hand(at(sh,-.129*s,-.124,.242),v(s,-1,0)):hand(v(.083*s,1.915,.443),v(s,-1,-.183))});
}

function bounce(c,female,{has:h}){
  const raised=h("raised"),t=phaseAt(c);
  const [y,x,z]=curve(raised?t:1-t,[
    [0,.709,.264,.069],[.172,.444,.264,.069],[.379,.698,.286,.126],
    [.579,.897,.365,.324],[.747,.839,.439,.257],[1,.671,.439,.257]]);
  const base=raised?.489:.197;
  const a=Math.acos((y-base)/1.401);
  return skeleton(c,female,{hip:v(0,base+.856*cos(a),.856*sin(a)),tilt:-a,
    legs:s=>leg(plant(.13*s,0,1.531,raised?.292:.01),1.531),
    arms:s=>hand(v(x*s,z,1.315),v(s,-.27,-1))});
}

export const suspension={chins,rings,straps,climbing,assisted,bounce};
