import {TorusGeometry} from "three";
import {v,sides} from "./poses.js";
import {box,rod,mesh,oval,group} from "./shapes.js";
import {shaft,trim,iron,chrome,rubber,pad,accent} from "./gear.js";
import {at,skeleton,leg,hand,stride,arc} from "./skeleton.js";
import {athlete} from "./athlete.js";

export function suspensionGear({motion:m,has:h},{frame,moving,p,updates,link,pulley}){
  function beam(y,z){
    for(const s of sides){
      box(frame,trim,s*.722,y/2,z,.046,y,.058);
      box(frame,rubber,s*.722,.031,z,.097,.062,.591);
    }
    shaft(frame,chrome,0,y,z,1.525,.019);
  }
  if(m==="chins"||h("rack")){
    beam(p.limbs[1].grip.y,p.limbs[1].grip.z);
    if(h("towel")){
      const start=p.limbs[0].grip;
      rod(frame,accent,at(start,0,-.11),at(start,0,.321),.034);
    }
    return;
  }
  if(m==="rings"){
    beam(3.219,0);
    for(const {grip} of p.limbs){
      const ring=mesh(frame,new TorusGeometry(.104,.016,14,42),iron,grip.x,grip.y+.104,0);
      ring.rotation.y=Math.PI/2;
      rod(frame,trim,at(grip,0,.211),v(grip.x,3.219),.013);
    }
    return;
  }
  if(m==="straps"){
    const rear=h("split")||h("knees");
    const z=h("fallout")?1.317:rear?h("knees")?-.564:-.788:p.bar.z;
    beam(2.31,z);
    for(const [i,l] of p.limbs.entries()){
      if(i===1&&h("split"))continue;
      const key=rear?"ankle":"grip";
      const line=pulley(v(l[key].x,2.31,z),.014,trim);
      const handle=rod(moving,accent,v(),v(0,0,.184),.027);
      updates.push(q=>{
        const target=q.limbs[i][key];
        line(target);
        handle.position.copy(at(target,0,0,-.092));
      });
    }
    return;
  }
  if(m==="climbing"){
    const bridge=h("bridge");
    beam(bridge?2.62:3.349,bridge?-.646:.184);
    if(bridge){
      shaft(frame,trim,0,.692,0,1.493,.041);
      for(const s of sides)box(frame,trim,.722*s,.692,-.31,.056,.058,.69);
    }
    const rope=pulley(v(0,bridge?2.62:3.349,bridge?-.646:.184),.024,iron);
    const tail=link(moving,iron,.024);
    updates.push(q=>{
      const point=at(q.bar,0,-.224);
      rope(point);
      tail(point,v(0,.026,point.z));
    });
    return;
  }
  if(m==="bounce"){
    for(const s of sides)box(frame,pad,s*.497,.094,1.312,.277,.188,.428);
    if(h("raised"))box(frame,trim,0,.146,0,.552,.292,.483);
    return;
  }
  if(h("partner")){
    // The assistant kneels behind the athlete and follows the heels.
    const move=athlete(group(moving),"default",false);
    updates.push(q=>move(skeleton(q.c,false,{
      hip:v(0,.508,-1.272),tilt:-.986+.172*q.t,
      legs:()=>stride(arc(-.098),arc(-1.938),1.31),
      arms:(s,sh)=>hand(at(q.limbs[s<0?0:1].ankle,0,.074,-.033),v(s,-.611,-1))})));
  }else if(h("slide")){
    const towel=box(moving,accent,0,0,0,.493,.022,.322);
    updates.push(q=>towel.position.set(0,.011,q.limbs[1].ankle.z));
  }else if(h("donkey")){
    box(frame,pad,0,.067,.14,.547,.134,.189);
    for(const s of sides){
      box(frame,trim,s*.294,.349,.706,.061,.698,.076);
      box(frame,trim,s*.34,.71,-.112,.058,1.42,.079);
    }
    const lever=box(moving,pad,0,0,0,.69,.108,.194);
    updates.push(q=>lever.position.copy(at(q.hip,0,.17)));
  }else if(h("belt")){
    for(const s of sides)box(frame,pad,s*.324,.215,.079,.252,.43,.688);
    const disc=rod(moving,rubber,v(),v(0,.103),.164);
    const chain=link(moving,iron,.016);
    const belt=oval(moving,trim,0,0,0,.194,.069,.147);
    updates.push(q=>{
      belt.position.copy(q.hip);
      disc.position.copy(at(q.hip,0,-.497));
      chain(q.hip,disc.position);
    });
  }else{
    box(frame,pad,.184,.215,.089,.349,.43,.531);
    beam(2.452,.443);
    for(const {grip} of p.limbs)rod(frame,accent,at(grip,0,-.126),v(grip.x,2.452,.443),.017);
  }
}
