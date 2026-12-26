import {TorusGeometry} from "three";
import {v,sides} from "./poses.js";
import {box,rod,mesh,oval,group} from "./shapes.js";
import {shaft,trim,iron,chrome,rubber,pad,accent} from "./gear.js";
import {at,along,PI,sin,cos,max} from "./skeleton.js";

function load({has:h},{frame,moving,updates}){
  const g=group(moving);
  const stairs=h("stairs"),log=h("bell");
  if(h("stone"))oval(g,iron,0,0,0,.229,.229,.229);
  if(h("trainer")||stairs){
    rod(g,chrome,v(0,-.2),v(0,stairs?.244:.224),.033);
    for(const y of [-.207,-.143,-.079])rod(g,rubber,v(0,y),v(0,y+.062),.148);
    if(stairs)shaft(g,iron,0,.244,0,.351,.019);
    else rod(g,trim,v(0,-.022),v(0,.207),.091);
  }
  if(h("keg")){
    rod(g,iron,v(0,-.218),v(0,.218),.173);
    for(const y of [-.218,-.096,.078,.191])rod(g,chrome,v(0,y),v(0,y+.027),.188);
  }
  if(h("sandbag")){
    box(g,pad,0,0,0,.406,.371,.353,.124);
    for(const s of sides)box(g,trim,s*.115,0,0,.062,.384,.369,.029);
  }
  if(h("stone")||h("keg")||h("sandbag")||h("trainer"))box(frame,trim,0,.517,.856,.784,1.034,.536);
  if(stairs)for(let i=0;i<2;i++){
    const height=.466+i*.361;
    box(frame,trim,0,height/2,.587+i*.393,.714,height,.374);
  }
  if(h("bell")){
    rod(g,chrome,v(0,0,-.244),v(0,0,.244),.029);
    for(const s of sides)rod(g,rubber,v(0,0,.109*s),v(0,0,.251*s),.142);
  }else if(!h("trainer")&&!stairs&&!h("keg")&&!h("sandbag")&&!h("stone")){
    shaft(g,chrome,0,0,0,1.651,.023);
    shaft(g,pad,0,0,0,.411,.142);
    for(const s of sides){
      shaft(g,trim,s*.528,0,0,.207,.142);
      shaft(g,rubber,s*.679,0,0,.067,.228);
      rod(g,iron,v(s*.318,0,-.126),v(s*.318,0,.126),.023);
      for(const d of sides)shaft(g,iron,s*.318,0,d*.109,.238,.017);
    }
  }
  updates.push(q=>{
    g.position.copy(q.center);
    if(h("bell"))g.quaternion.setFromUnitVectors(v(0,0,1),q.limbs[1].axis);
  });
}

function chains({has:h},{frame,moving,p,updates,incline,seat,link}){
  if(h("harness")){
    seat(frame,.449);
    const band=oval(moving,trim,0,0,0,.133,.046,.143);
    const plate=rod(moving,rubber,v(),v(0,.052),.127);
    const cord=link(moving,iron,.008);
    updates.push(q=>{
      const top=q.local(.571);
      const axis=q.up.clone().multiplyScalar(cos(q.head)).addScaledVector(q.front,-sin(q.head));
      band.position.copy(along(top,axis,.201));
      band.quaternion.setFromUnitVectors(v(0,1),axis);
      plate.position.copy(at(band.position,0,-.548,.071));
      cord(at(band.position,0,0,.106),plate.position);
    });
    return;
  }
  if(!h("cross"))incline(frame,.391,-.311,1.264,0);
  for(const [i,s] of sides.entries()){
    const handle=shaft(moving,chrome,0,0,0,.224,.019);
    const chain=Array.from({length:17},(_,j)=>{
      const ring=mesh(moving,new TorusGeometry(.032,.008,7,14),iron);
      ring.rotation.y=j%2?PI/2:0;
      return ring;
    });
    const weight=box(moving,rubber,0,0,0,.151,.198,.155);
    weight.visible=h("cross");
    updates.push(q=>{
      const {grip}=q.limbs[i];
      handle.rotation.y=h("triceps")?PI/2:0;
      handle.position.copy(h("triceps")?at(grip,0,0,.112):at(grip,-.112));
      chain.forEach((ring,j)=>{
        const d=.054*j+.035;
        const pos=at(grip,s*(h("triceps")?.061:.095),-d);
        if(pos.y<.037){pos.z+=.037-pos.y;pos.y=.037;}
        ring.position.copy(pos);
        ring.visible=!h("cross")||j<4;
      });
      weight.position.copy(at(grip,.095*s,-.337));
    });
  }
}

function tire(g){
  for(let i=-2;i<=2;i++){
    const ring=mesh(g,new TorusGeometry(.423,.109,12,48),i%2?pad:rubber,0,.048*i,0);
    ring.rotation.x=PI/2;
  }
  for(let i=0;i<28;i++){
    const a=i*PI/14;
    box(g,trim,.521*sin(a),0,.521*cos(a),.069,.297,.033).rotation.y=a;
  }
}
export function eventGear(r,tools){
  const {has:h,motion:m}=r;
  const {frame,moving,updates,link}=tools;
  if(m==="loading"||m==="overheadLog")return load(r,tools);
  if(m==="weightedChain")return chains(r,tools);
  if(h("flip")){
    const g=group(moving);
    tire(g);
    updates.push(({angle:a})=>{
      g.rotation.x=a;
      g.position.set(0,.534*sin(a)+.206*Math.abs(cos(a)),1.535-.534*cos(a)+.206*sin(a));
    });
  }else if(h("hammer")){
    tire(group(frame,0,.207,1.182));
    const handle=link(moving,iron,.022);
    const head=shaft(moving,rubber,0,0,0,.268,.093);
    updates.push(q=>{
      const point=along(q.base,q.dir,.657);
      handle(along(q.base,q.dir,-.144),point);
      head.position.copy(at(point,-.134));
    });
  }else if(h("bag")){
    const g=group(moving);
    rod(g,pad,v(0,-.606),v(0,.606),.205);
    for(const s of sides)rod(g,accent,v(0,.496*s),v(0,.445*s),.209);
    const strap=link(moving,iron,.013);
    updates.push(q=>{
      g.position.copy(q.center);
      g.rotation.x=-q.angle;
      strap(v(.234,2.479,.514),at(q.center,0,.603*cos(q.angle),-.603*sin(q.angle)));
    });
  }else{
    box(frame,rubber,0,.063,2.576,.473,.126,.238);
    for(const [i,s] of sides.entries()){
      const sections=Array.from({length:25},()=>link(moving,trim,.022));
      updates.push(q=>{
        const start=q.limbs[i].grip;
        let last=start;
        sections.forEach((draw,j)=>{
          const f=(j+1)/sections.length;
          const pt=start.clone().lerp(v(.06*s,.076,2.576),f);
          pt.y=max(.032,pt.y+.316*s*sin(2*PI*(q.c-f*1.38))*sin(f*PI));
          draw(last,pt);last=pt;
        });
      });
    }
  }
}
