import {v,phaseAt} from "./poses.js";
import {skeleton,arc,at,along,hand,reach,leg,stride,plant,relax,PI,sin,cos,curve,sqrt} from "./skeleton.js";

function rollers(c,female,{has:h}){
  const t=phaseAt(c),bench=h("bench"),fly=h("fly");
  const a=bench?.039+1.359*t:fly?1.18+.23*t:1.128-.58*t;
  const hip=bench?v(0,.412+.438*cos(a),.438*sin(a)):v(0,.207+.864*cos(a),.864*sin(a));
  const tilt=bench?-1.612-.261*t:fly?-a:-1.07-.93*t;
  return skeleton(c,female,{hip,tilt,
    legs:s=>bench?stride(arc(-a),arc(-PI/2),1.247):leg(plant(.131*s,0,1.569,.011),1.569),
    arms:(s,sh)=>{
      const y=fly?.138:.221;
      const span=sqrt(.648**2-(sh.y-y)**2);
      const x=fly?.049+span*.893:.049;
      return hand(at(sh,x*s,y-sh.y,fly?.019:sqrt(span**2-x**2)),v(s,-.36,-1),fly?v(0,0,1):v(1));
    }
  });
}

function lowPull(c,female,{has:h}){
  const t=phaseAt(c),single=h("one"),straddle=h("straddle");
  const hip=v(0,.923-.459*t,-.204*t),tilt=-(single?.807:straddle?.454:.328)*t;
  return skeleton(c,female,{hip,tilt,twist:straddle?-.696:0,
    legs:s=>leg(plant(s*(straddle?.213:.159),.061+(straddle?.129*s:0))),
    arms:(s,sh)=>{
      if(s<0&&single)return reach(arc(.122,.49*s),arc(.27,.48*s));
      const x=single?.41:straddle?0:.345*s;
      const z=single?.105:straddle?.239*s-.204*t-.545*sin(tilt):-.17-.19*t;
      return hand(v(x,sh.y-sqrt(.659**2-(sh.x-x)**2-(sh.z-z)**2),z),v(.64*s,.1,-1),straddle||single?v(0,0,1):v(1));
    }
  });
}

function jammer(c,female,{has:h}){
  const one=h("one"),turn=h("turn"),t=phaseAt(c);
  const sweep=sin(c*2*PI),pivot=v(one?.219:0,.067,2.029);
  // Both hands follow the end of one rigid shaft, pivoted to the floor.
  const x=turn?.485*sweep:0;
  const y=turn?1.476-.279*sweep**2:1.268+.55*t;
  const end=at(pivot,x,y,-sqrt(2.18**2-x*x-y*y));
  const tilt=turn?-.236:-.08-.32*t;
  return skeleton(c,female,{hip:v(0,turn?.918:.784+.152*t,turn?0:-.115+.245*t),tilt,
    twist:turn?.797*sweep:0,pivot,end,
    legs:s=>leg(plant(.218*s,.082)),
    arms:s=>one&&s<0?relax(s):hand(at(end,h("handles")?.218*s:one?0:.049*s,0,turn?.026*s:0),v(.518*s,-1,-.17),v(0,0,1))
  });
}

function calf(c,female,{has:h}){
  const t=phaseAt(c),seated=h("seated"),reverse=h("reverse"),a=reverse?-.39*t:-.109+.629*t;
  const y=reverse?.157:.173;
  const ankle=v(0,y+.087*cos(a)+(reverse?-.049:.139)*sin(a),reverse?.035:-.139*cos(a)+.087*sin(a));
  const hip=v(0,seated?.583:ankle.y+.857,-(seated?.531:.084));
  return skeleton(c,female,{hip,
    legs:s=>seated&&s<0?leg(plant(-.244,-.132)):leg(at(ankle,.113*s),a),
    arms:(s,sh,{local,knee})=>seated?hand(at(knee,0,.153,-.071),v(s,-1,-1)):
      reverse?hand(local(.526,-.123,.402*s),v(s,-1,-.36)):hand(v(s*.317,1.312,.396))
  });
}

function catchBell(c,female){
  const [y,z,tilt,upper,lower]=curve(c,[
    [0,.471,-.245,-.953,.016,.077],[.22,.822,-.102,-.472,-.016,.065],
    [.31,.946,.029,.044,.005,.149],[.39,.865,.014,0,.028,1.633],
    [.5,.727,-.091,-.185,.937,2.874],[.651,.942,0,0,1.013,2.911],
    [.741,.942,0,0,1.013,2.911],[.857,.888,-.084,-.231,.022,.46],[1,.471,-.245,-.953,.016,.077]
  ]);
  return skeleton(c,female,{hip:v(0,y,z),tilt,arms:s=>({...reach(arc(upper,.31*s),arc(lower,.2*s),v(0,0,1)),twist:30+60*Math.min(1,(lower-upper)/1.2)})}); // palms in all the way up
}

function climbStep(c,female){
  const [y,z,foot,kick]=curve(c,[[0,.924,-.221,0,-.294],[.22,1.006,.044,.204,-.164],
    [.4,1.197,.23,.419,.107],[.51,1.223,.271,.28,.305],[.62,1.197,.23,.419,.107],
    [.8,1.006,.044,.204,-.164],[1,.924,-.221,0,-.294]]);
  return skeleton(c,female,{hip:v(0,y,z),tilt:-.207*(1-phaseAt(c)),
    legs:s=>leg(s>0?plant(.154,.307,0,.28):plant(-.154,kick,0,foot)),
    arms:s=>reach(arc(.002,.284*s),arc(.061,.266*s),v(0,0,1))});
}

function hamBench(c,female,{has:h}){
  const t=phaseAt(c),rev=h("reverse"),a=1.558*t;
  const hip=rev?v(0,1.113,0):v(0,.807+.438*cos(a),.438*sin(a));
  return skeleton(c,female,{hip,tilt:rev?-PI/2:-a,
    legs:()=>rev?stride(arc(-a),arc(-a-.081),.911):stride(arc(-a),arc(-PI/2),1.447),
    arms:(s,sh,{local})=>rev?hand(at(sh,.078*s,-.241,.205),v(s,-1,-1)):hand(local(.468,.164,-s*.068),v(s,-1,0))});
}

function guided(c,female,{has:h}){
  const t=phaseAt(c),pistol=h("pistol"),split=h("split");
  const tilt=-.137-(pistol?.465:.217)*t;
  const hip=v(0,(pistol?.931:.899)-(pistol?.539:.405)*t,.527*sin(tilt)+.119*cos(tilt));
  return skeleton(c,female,{hip,tilt,
    legs:s=>{
      if(s>0)return leg(plant(.109,pistol?.044:.224));
      if(pistol)return stride(arc(.963+.671*t),arc(.69+.954*t),-.48);
      if(split)return leg(plant(-.132,-.619,1.531,.346),1.531,v(-.1,-1,.38));
      const k=1-t;
      return leg(v(-.129,.213+.345*k,-.683+.852*k),1.336-.981*k,v(-.12,-.29,1));
    },
    arms:(s,sh,{local})=>hand(local(.527,-.119,.388*s),v(s,-1,-.53))});
}

function legDrive(c,female,{has:h}){
  const t=phaseAt(c),lift=h("lift"),machine=h("machine");
  const a=lift?.292*t:0;
  const hip=v(0,(machine?.432:.564)+.545*sin(a),.545*(cos(a)-1));
  const bar=v(0,hip.y+(lift?.943:.644+.291*t),lift?.066:.18);
  return skeleton(c,female,{hip,bar,tilt:PI/2+a,head:-a,
    legs:s=>leg(at(bar,.159*s,-.111,.057),-PI,v(.1*s,0,-1)),
    arms:(s,sh,{local})=>hand(local(.144,-.044,.217*s),v(s,.24,-1))});
}

export const lower={rollers,lowPull,jammer,calf,catchBell,climbStep,hamBench,guided,legDrive,
  lean:(c,female)=>skeleton(c,female,{roll:-.479*phaseAt(c),arms:(s,sh,{local})=>
    s>0?relax(s):hand(local(.74,.04,-.158),v(-1,.12,.14))})};
