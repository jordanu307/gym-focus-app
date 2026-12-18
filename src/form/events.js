import {v,phaseAt} from "./poses.js";
import {skeleton,arc,at,along,hand,reach,leg,plant,relax,PI,sin,cos,curve,step,min} from "./skeleton.js";

function loading(c,female,{has:h}){
  const t=phaseAt(c);
  const [y,z,tilt,height,depth]=curve(t,[
    [0,.458,-.24,-.887,.263,.256],[.24,.603,-.189,-.719,.49,.293],
    [.429,.524,-.212,-.363,.729,.221],[.618,.743,-.127,-.129,1.027,.206],
    [.813,.928,0,.101,1.307,.245],[1,.899,.072,-.266,1.277,.623]
  ]);
  const stairs=h("stairs"),center=v(0,height,depth);
  if(stairs){
    center.y=.226+.52*t;
    center.z=.273+.168*t;
  }
  return skeleton(c,female,{hip:stairs?v(0,.499+.41*t,-.233+.301*t):v(0,y,z),tilt:stairs?-.878+.787*t:tilt,center,
    legs:s=>leg(plant(.289*s,.083),0,v(s*.83,.1,1)),
    arms:s=>hand(at(center,(stairs?.107:h("trainer")?.102:.182)*s,stairs?.244:-.066,.044),
      v(s,-.319,-1),stairs?v(1):v(0,0,1))});
}

function overheadLog(c,female,{has:h}){
  const [y,z,tilt,height,depth]=curve(c,[
    [0,.452,-.213,-.816,.239,.258],[.15,.793,-.13,-.518,.698,.31],
    [.228,.564,-.159,-.26,.764,.256],[.348,.924,0,.152,1.382,.204],
    [.429,.787,-.071,.093,1.261,.271],[.574,.938,.032,.072,2.093,.136],
    [.67,.938,.032,.072,2.093,.136],[.764,.884,-.031,.102,1.341,.288],
    [.897,.804,-.124,-.46,.758,.309],[1,.452,-.213,-.816,.239,.258]
  ]);
  const bell=h("bell"),one=step(height,.83,1.32);
  const center=v(bell?.347*one:0,height,depth);
  return skeleton(c,female,{hip:v(0,y,z),tilt,center,
    legs:s=>leg(plant(.246*s,.062)),
    arms:(s,sh)=>{
      if(bell&&s<0){
        const free=at(sh,-.216,-.547,.129);
        return hand(at(center,-.055).lerp(free,step(height,.584,1.23)),v(s,-1,.31));
      }
      return hand(at(center,bell?.055*(1-one):.318*s),v(1.4*s,-.047,.508),v(0,0,1));
    }});
}

function weightedChain(c,female,{has:h}){
  const t=phaseAt(c);
  if(h("cross"))return skeleton(c,female,{
    arms:s=>reach(arc(.086,s*(.164+1.376*t)),arc(.048,s*(.194+1.377*t)),v(0,0,1))});
  if(h("harness"))return skeleton(c,female,{hip:v(0,.559,0),tilt:-.87,head:-.476+.654*t,
    legs:s=>leg(plant(.279*s,.526)),arms:(s,sh,{knee})=>hand(at(knee,.031*s,.086,.069),v(s,-.468,-1))});
  return skeleton(c,female,{hip:v(0,.546,0),tilt:PI/2,legs:s=>leg(plant(.233*s,.55)),
    arms:(s,sh)=>h("triceps")?reach(arc(3.279,.107*s),arc(5.18-1.852*t),v(0,0,1)):
      hand(at(sh,(.152-.129*t)*s,.217+.419*t,.089),v(s,-1,.477))});
}

function combat(c,female,{has:h}){
  const t=phaseAt(c);
  if(h("ropes"))return skeleton(c,female,{hip:v(0,.749,-.179),tilt:-.548,
    legs:s=>leg(plant(.283*s,0)),arms:s=>{
      const a=.578+.484*s*sin(c*2*PI);
      return reach(arc(a,.211*s),arc(a+.657,.126*s),v(0,0,1));
    }});
  if(h("bag")){
    const angle=.554*t;
    const center=v(.234,2.479-1.187*cos(angle),.514+1.187*sin(angle));
    const drive=step(t,0,.513);
    return skeleton(c,female,{hip:v(0,.858,.068*drive),tilt:-.103-.287*drive,twist:.326-.796*drive,center,angle,
      legs:s=>leg(plant(.243*s,-.217*s)),
      arms:(s,sh,{local})=>s>0?hand(v(.225,1.316,.296+.392*drive),v(.666,-.171,-1)):
        hand(local(.498,.214,-.172),v(-1,-1,-.325))});
  }
  if(h("hammer")){
    const [y,z,tilt,angle,x]=curve(t,[
      [0,.617,-.273,-.754,-.847,0],[.398,.883,0,-.274,.349,.341],
      [.743,.914,0,-.051,1.619,.382],[1,.93,0,.026,2.115,.124]]);
    const base=v(x,.984+.651*t,.532-.173*t);
    const dir=v(-x*.231,sin(angle),cos(angle)).normalize();
    return skeleton(c,female,{hip:v(0,y,z),tilt,base,dir,twist:.496*sin(t*PI),
      legs:s=>leg(plant(.215*s,-.176*s)),
      arms:s=>hand(along(base,dir,s>0?.091+.23*t:-.037),v(s,-1,.321),dir)});
  }
  // Roll about the leading contact patch. Release the tread as it passes vertical.
  const angle=PI*step(t,0,.99),a=min(angle,PI/2);
  const rim=v(0,.036+1.048*sin(a),1.535-1.048*cos(a));
  const z=rim.z-.493;
  const bend=1-sin(a);
  return skeleton(c,female,{hip:v(0,.854-.429*bend,z-.196*bend),tilt:-.18-.887*bend,angle,
    legs:s=>leg(plant(.237*s,z+.036+.17*s*sin(a),0,.166*(s>0?1:0)*sin(2*a)**2)),
    arms:s=>hand(at(rim,.239*s,.053,-.09),v(s,-1,-.763))});
}
export const events={loading,overheadLog,weightedChain,combat};
