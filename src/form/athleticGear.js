import {ConeGeometry,TorusGeometry} from "three";
import {v,sides} from "./poses.js";
import {box,rod,mesh,oval,group} from "./shapes.js";
import {shaft,trim,iron,chrome,rubber,pad,accent} from "./gear.js";
import {at,PI,sin,cos} from "./skeleton.js";

function wheels(frame,moving,{p,updates,link}){
  const crank=v(0,.299,.066);
  for(const z of [-.47,.654]){
    const hub=v(0,.31,z);
    mesh(frame,new TorusGeometry(.289,.021,12,56),rubber,0,.31,z).rotation.y=PI/2;
    const spokes=group(moving,0,.31,z);
    for(let i=0;i<10;i++){
      const a=i*PI/5;
      rod(spokes,iron,v(),v(0,.284*cos(a),.284*sin(a)),.005);
    }
    updates.push(q=>spokes.rotation.x=q.c*4*PI);
    rod(frame,trim,crank,hub,.023);
    rod(frame,trim,hub,z<0?v(0,.765,-.123):v(0,.991,.578),.026);
  }
  rod(frame,accent,crank,v(0,.803,-.133),.027);
  rod(frame,accent,v(0,.758,-.12),v(0,.762,.591),.026);
  shaft(frame,rubber,0,.991,.578,.725,.019);
  box(frame,pad,0,.776,-.133,.18,.051,.293);
  for(const [i,s] of sides.entries()){
    const arm=link(moving,chrome,.012);
    const pedal=box(moving,rubber,0,0,0,.113,.027,.089);
    updates.push(q=>{
      pedal.position.copy(at(q.limbs[i].ankle,0,-.098,.039));
      arm(at(crank,s*.073),pedal.position);
    });
  }
}

function sled({has:h},{frame,moving,p,updates,link}){
  const push=h("push")||h("prowler"),belt=h("belt")||h("crawl");
  const rear=belt||h("extend")||h("chest");
  const z=push?1.372:rear?-1.827:2.086;
  const g=group(frame,0,0,z);
  for(const s of sides){
    box(g,trim,.294*s,.054,0,.09,.099,.927);
    if(push)rod(g,iron,v(s*.294,.053,-.388),v(s*.294,1.271,-.388),.024);
  }
  box(g,trim,0,.112,0,.659,.078,.391);
  rod(g,chrome,v(0,.141),v(0,.566),.026);
  for(let i=0;i<3;i++)rod(g,rubber,v(0,.152+.067*i),v(0,.215+.067*i),.199);
  if(push)return;
  if(belt){
    const harness=oval(moving,pad,0,0,0,.189,.064,.148);
    updates.push(q=>harness.position.copy(q.hip));
  }
  for(const [i,s] of sides.entries()){
    const cord=link(moving,accent,.01);
    updates.push(q=>cord(v(.294*s,.112,z+(rear?.399:-.399)),belt?at(q.hip,.102*s):q.limbs[i].grip));
  }
}

function carry({has:h},{frame,moving,p,updates,link}){
  if(h("wheel")){
    const start=v(-1.844,1.165,.199);
    box(frame,trim,start.x,.58,.199,.111,1.16,.168);
    box(frame,rubber,start.x,.061,.199,.72,.121,.864);
    shaft(frame,iron,-.674,1.164,.199,2.342,.04);
    rod(frame,rubber,v(-.958,1.182,.199),v(-.958,1.419,.199),.207);
    return;
  }
  if(h("yoke")){
    const rack=group(frame,0,p.hip.y+.518,-.078);
    shaft(rack,chrome,0,0,0,1.133,.033);
    for(const s of sides){
      box(rack,trim,.481*s,-.52,0,.056,1.416,.073);
      box(rack,rubber,.481*s,-1.171,0,.217,.098,.665);
      for(const d of sides)rod(rack,iron,v(.481*s,-1.127,.19*d),v(.481*s,-.886,.19*d),.103);
    }
    return;
  }
  const frameLift=group(moving);
  for(const s of sides){
    const x=s*p.limbs[1].grip.x;
    rod(frameLift,chrome,v(x,0,-.174),v(x,0,.174),.019);
    for(const d of sides)box(frameLift,iron,x,-.089,.166*d,.046,.188,.052);
    box(frameLift,trim,x,-.17,0,.069,.074,1.103);
    if(h("farmer"))for(const d of sides)box(frameLift,rubber,x,-.141,.415*d,.202,.35,.247);
    else shaft(frameLift,rubber,x+.134*s,-.103,0,.137,.148);
  }
  if(h("rack")||h("car")){
    for(const d of sides)shaft(frameLift,trim,0,-.171,.512*d,1.051,.041);
  }
  if(h("car")){
    // Rear axle and the two beams that lift it.
    const axle=group(moving);
    box(axle,iron,0,.284,0,1.429,.35,.791,.073);
    box(axle,pad,0,.533,.103,1.244,.329,.578,.083);
    for(const s of sides){
      shaft(axle,rubber,.675*s,0,0,.21,.266);
      box(axle,accent,s*.528,.321,-.404,.214,.083,.029);
      const beam=link(moving,trim,.034);
      updates.push(q=>beam(at(q.bar,.369*s,-.162,.453),at(q.bar,.369*s,-.063,1.194)));
    }
    updates.push(q=>axle.position.copy(at(q.bar,0,-.012,1.194)));
  }
  updates.push(q=>frameLift.position.copy(q.bar));
}

export function athleticGear(r,tools){
  const {has:h,motion:m}=r;
  const {frame,moving,updates}=tools;
  if(m==="hauling")return carry(r,tools);
  if(m==="drag")return sled(r,tools);
  if(m==="boxJump"){
    box(frame,pad,0,.147,-.982,.743,.294,.627);
    const y=h("skip")?.341:.558;
    box(frame,trim,0,y/2,.957,.734,y,.721);
  }
  if(h("board")){
    oval(frame,rubber,0,.069,0,.115,.087,.115);
    const board=box(moving,accent,0,.152,0,.704,.039,.472);
    updates.push(q=>board.rotation.z=.223*sin(q.c*2*PI));
  }
  if(h("wall"))box(frame,trim,0,.794,.903,.91,1.588,.072);
  if(h("cone")){
    mesh(frame,new ConeGeometry(.119,.344,18),accent,.617,.172,0);
    box(frame,rubber,.617,.018,0,.277,.036,.277);
  }
  if(h("bicycle"))return wheels(frame,moving,tools);
  if(h("skate"))for(let i=0;i<2;i++){
    const skate=group(moving);
    box(skate,iron,0,-.105,.056,.059,.042,.322);
    for(let j=0;j<4;j++)shaft(skate,rubber,0,-.142,-.074+.087*j,.044,.042);
    updates.push(q=>skate.position.copy(q.limbs[i].ankle));
  }
}
