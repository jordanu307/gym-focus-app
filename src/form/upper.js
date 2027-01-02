import {v,phaseAt} from "./poses.js";
import {skeleton,arc,at,hand,reach,leg,stride,plant,relax,PI,sin,cos,step,curve} from "./skeleton.js";
const half=PI/2;

function supported(c,female,r){
  const {has:h}=r,t=phaseAt(c);
  const slope=h("flat")?0:h("ez")?.837:.523;
  const side=h("rotate")&&!h("down");
  const hip=v(0,h("flat")?.918:.741,0);
  const tilt=slope-half;
  return skeleton(c,female,{
    hip,tilt:side?tilt+.154:tilt,slope,head:side?-.341:-slope*.23,twist:side?half:0,
    legs:s=>h("flat")?{...stride(arc(-1.568),arc(-1.55),side?1.5:1.306),...(side&&{roll:half,lying:true})}:leg(plant(.162*s,-.507)),
    arms:(s,sh)=>{
      if(s<0&&h("one"))return hand(v(-.128,.847,.793),v(-1,.25,.14));
      if(h("curl"))return reach(arc(.036,.098*s),arc(.259+2.32*t));
      if(h("rotate")){
        const a=(h("down")?1-t:t)*PI;
        const twist=14+152*(h("down")?t:1-t); // the forearm turns, nothing else
        return {...(h("down")?reach(v(s,-.11,0),v(0,-1,0),v(cos(a),0,s*sin(a))):
          reach(v(0,.1,-1),v(1,0,0),v(0,cos(a),sin(a)))),twist};
      }
      if(h("fly")){
        const a=.187+1.328*t;
        const front=v(s*sin(a),-cos(a),.061);
        const finish=h("external")?v(.162*s,-cos(t*1.849),sin(t*1.849)):v(s*sin(a+.126),-cos(a+.126),.122);
        return reach(front,finish,v(0,0,s));
      }

      // The T-bar handle follows the same fixed-radius arc as the sleeve.
      const a=.222+.259*t;
      const grip=v(sh.x+s*.107,.079+1.342*sin(a),-.836+1.342*cos(a));
      return hand(grip,v(.302*s,.52,-1),v(1));
    }
  });
}

function supine(c,female,r){
  const {has:h}=r,t=phaseAt(c);
  const slope=h("incline")?.591:0;
  const tilt=h("face")?-half:half-slope;
  const flatCurl=h("curl");
  const hip=v(0,flatCurl?.829:h("side")?.636:.538,.112);
  const sign=h("face")?-1:1;
  return skeleton(c,female,{
    hip,tilt,slope,twist:h("side")?-half:0,
    head:h("head")?-.287+.524*t:0,
    legs:s=>{
      if(h("face"))return stride(arc(-1.572),arc(-1.547),1.302);
      if(flatCurl||h("head"))return stride(arc(1.568),arc(1.544),-.943);
      return leg(plant(.213*s,.606));
    },
    arms:(s,sh,{local})=>{
      if(h("head")){
        const a=-.287+.524*t;
        const grip=local(.557+.206*cos(a)+sign*.154*sin(a),sign*.154*cos(a)-.206*sin(a),s*.127);
        return hand(grip,v(s,.65,.126));
      }
      if(h("side")){
        if(s<0)return hand(local(.254,.214,-.033),v(-1,0,0));
        const a=1.47*t;
        return reach(v(-cos(a),sin(a),.046),v(-cos(a+.109),sin(a+.109),.025),v(0,0,1));
      }
      if(h("world")){
        const a=.191+2.758*t;
        return reach(v(s*sin(a),.12,cos(a)),v(s*sin(a),.254,cos(a)),v(cos(a),0,-s*sin(a)));
      }
      if(h("curl"))return reach(arc(1.034,s*.326),arc(1.12+2.133*t,s*.124));
      return hand(at(sh,s*(.051-.112*t),.628-.432*t,.097),v(s,0,.183),v(cos(t*half),s*sin(t*half),0));

    }
  });
}

function shoulders(c,female,r){
  const {has:h}=r,t=phaseAt(c),wave=sin(c*PI*2);
  const caster=h("caster");
  const hip=h("swing")?v(0,.636+.293*t,-.211*(1-t)):v(0,caster?.91:.942,0);
  const tilt=h("swing")?-.885*(1-t):0;
  return skeleton(c,female,{
    hip,tilt,head:-.19*tilt,twist:caster?.833*wave:0,roll:h("seesaw")?.172*wave:0,
    legs:s=>leg(plant((caster||h("swing")?.251:.153)*s,.033)),
    arms:(s,sh,{local})=>{
      if(h("steer")){
        const angle=wave*1.396;
        return hand(at(hip,.183*s*cos(angle),.523+.183*s*sin(angle),.584),v(s,-1,0),v(-s*sin(angle),s*cos(angle),0));
      }
      if(h("seesaw")){
        const u=.5+.5*wave*s;
        return hand(at(sh,s*(.139-.157*u),.094+.531*u,.189-.117*u),v(s,-1,-.231));
      }
      if(h("cuban")){
        const u=step(t,0,.313),turn=step(t,.297,.712),press=step(t,.712,1);
        return reach(v(s*(.156+u),-.985+u+press,.041),v(.056*s,-cos(.133+2.901*turn),sin(.133+2.901*turn)));
      }
      if(caster)return hand(local(.094,.398,.163*s),v(s,-1,0),v(0,0,s));
      if(h("swing")||h("shared")){
        const a=h("swing")?-.441+2.548*t:.346+1.285*t;
        return hand(at(sh,s*(.064-(female?.181:.206)),-.608*cos(a),.608*sin(a)),v(s,-1,0));
      }
      let a=.182+1.352*t,plane=half;
      if(h("switch")){a=.061+1.48*phaseAt(2*c);plane=half*step(c,.414,.574)*(1-step(c,.906,1));}
      if(h("sweep"))[a,plane]=curve(c,[[0,.134,half],[.314,half,half],[.637,half,0],[.919,.134,0],[1,.134,half]]);
      if(h("high"))return hand(at(sh,s*(.08+.254*t),-.628+.771*t,.116+.041*t),v(s,.898,-.249));
      if(h("iron"))a=.154+1.419*t;
      const dir=b=>v(s*sin(b)*sin(plane),-cos(b),sin(b)*cos(plane));
      return reach(dir(a),dir(a+.092),v(cos(plane),0,-s*sin(plane)));
    }
  });
}

function forearms(c,female,r){
  const {has:h}=r,t=phaseAt(c);
  const kneeling=h("bench"),preacher=h("preacher");
  const hip=kneeling?v(0,.481,-.157):preacher?v(0,.922,-.104):v(0,.943,0);
  return skeleton(c,female,{
    hip,bar:h("upright")?v(0,.906+.605*t,.193):undefined,tilt:kneeling?-.624:preacher?-.435:0,
    legs:s=>kneeling?stride(arc(.365),arc(-1.88),1.589):leg(plant(.132*s,.014)),
    arms:(s,sh,{bar})=>{
      if(h("one")&&s<0)return relax(s);
      if(h("upright"))return hand(bar,v(1,1,-.186));
      // Palms up, or palms down for "reverse". The wrist does the work.
      if(kneeling)return {...reach(arc(.119,.025*s),arc(1.49+.16*t),v(h("reverse")?1:-1)),flex:(h("reverse")?-1:1)*(-.5+1.05*t)};
      if(preacher)return {...reach(arc(.716,.083),arc(.885+2.059*t)),twist:8};
      if(h("roller")||h("wrist")){
        const a=s*sin(c*2*PI);
        return {...hand(at(sh,-.05*s,-.055,.619),v(s*.23,-1,.292+.661*a),v(1)),flex:-.45*a};
      }
      const back=h("behind");
      // Palms away from the body behind the back, palms up in front.
      return {...reach(arc(back?-.42:.192),arc(back?-.39+.06*t:.28+.06*t),v(back?1:-1)),flex:-.4+1*t};
    }
  });
}

export const upper={prone:supported,supine,shoulders,forearms};
