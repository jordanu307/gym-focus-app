import * as T from "three";
import { group, oval, box, rod, mesh, material,align } from "./shapes.js";
import { v, sides, benchTop, outlet, pivot } from "./poses.js";

const rubber=material(0x222534), pad=material(0x393c52), trim=material(0x555a72);
const chrome=material(0xb2bacc,.26,.57), iron=material(0x838ba4,.38,.35), accent=material(0x7256ff);
const X=v(1,0,0);

function shaft(g,mat,x,y,z,length,r) {
  return rod(g,mat,v(x-length/2,y,z),v(x+length/2,y,z),r);
}
function bench(g,hip,compression=0) {
  const center=hip?pivot.z-.157:-.123;
  const b=group(g,0,0,center);
  if(hip) b.rotation.y=Math.PI/2;
  // A supported torso sits lower than the unoccupied hip-thrust bench.
  box(b,pad,0,benchTop-.04-compression/2,0,.312,.08-compression,1.21,.02);
  box(b,rubber,0,.337,0,.286,.036,1.18);
  box(b,trim,0,.298,0,.084,.064,1.16);
  for(const s of sides) {
    box(b,trim,0,.166,.462*s,.084,.29,.078);
    box(b,trim,0,.034,.462*s,.47,.057,.089);
    for(const h of sides) {
      box(b,rubber,h*.229,.035,.462*s,.052,.07,.104);
      shaft(b,iron,h*.04,.232,.462*s,.019,.013);
    }
  }
}

function plateLabel() {
  // The headless rig checks only need geometry.
  if(typeof document==="undefined") return trim;
  const c=document.createElement("canvas"); c.width=c.height=512;
  const ctx=c.getContext("2d"); ctx.translate(256,256);
  ctx.fillStyle="#f8f8fe"; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.font="bold 40px Arial";
  for (let j=0;j<2;j++) {
    for(let i=0;i<7;i++){
      ctx.save(); ctx.rotate((i-3)*.199);
      ctx.fillText("SPOTTER"[i],0,-182); ctx.restore();
    }
    ctx.font="bold 30px Arial"; ctx.fillText("20",182,0); ctx.font="bold 40px Arial";
    ctx.rotate(Math.PI);
  }
  const map=new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
}
function barbell(g,id) {
  const bar=group(g);
  shaft(bar,chrome,0,0,0,2.18,.015);
  if(id==="hip") shaft(bar,pad,0,0,0,.49,.064);
  const label=plateLabel();
  const plates=[];
  for(const s of sides) {
    shaft(bar,iron,s*.415,0,0,.27,.0157);
    shaft(bar,chrome,s*.866,0,0,.44,.026);
    shaft(bar,trim,s*.656,0,0,.04,.043);
    const faces=group(bar);
    const disc=shaft(bar,rubber.clone(),s*.717,0,0,.083,.22);
    // Keep transparency enabled so the first side view uses the right shader.
    disc.material.transparent=true;
    plates.push({s,faces,disc});
    for(const d of [-1,1]) {
      const x=s*(.717+.042*d);
      shaft(faces,pad,x,0,0,.011,.21);
      shaft(faces,rubber,x,0,0,.014,.108);
      shaft(faces,iron,x,0,0,.019,.053);
      const rim=mesh(faces,new T.TorusGeometry(.194,.003,8,72),trim,x+.005*d*s,0,0);
      rim.rotation.y=Math.PI/2;
      const text=mesh(faces,new T.PlaneGeometry(.42,.42),label,x+.0065*d*s,0,0);
      text.rotation.y=d*s*Math.PI/2;
      text.castShadow=false;
    }
    shaft(bar,accent,s*.794,0,0,.046,.038);
    shaft(bar,rubber,s*1.087,0,0,.009,.024);
  }
  return (p,side)=>{
    bar.position.copy(p.bar);
    // Keyed moves: the bar lies along the line between the hands (tilting in a side bend,
    // turning lengthwise when held front and back), or along one hand's grip if only one holds it.
    if(p.keyed){const [l,r]=p.limbs,d=r.grip.clone().sub(l.grip);bar.quaternion.setFromUnitVectors(X,d.length()<.12?r.axis.clone().normalize():d.normalize());}
    for(const {s,disc,faces} of plates) {
      const fade=T.MathUtils.smoothstep(side*s,.72,.91);
      faces.visible=fade===0;

      disc.material.opacity=1-.87*fade;
      disc.material.depthWrite=!fade;
    }
  };
}

function dumbbell(parent) {
  const g=group(parent);
  shaft(g,chrome,0,0,0,.24,.015);
  for(const s of sides) {
    const head=mesh(g,new T.CylinderGeometry(.082,.082,.081,8),rubber,.103*s,0,0);
    head.rotation.z=Math.PI/2;
    shaft(g,trim,.143*s,0,0,.006,.059);
    shaft(g,accent,.147*s,0,0,.005,.028);
  }
  return ({axis,grip})=>{
    g.position.copy(grip);
    g.quaternion.setFromUnitVectors(v(1),axis);
  };
}

function pulldown(frame,moving,handle) {
  const z=.833;
  box(frame,pad,0,.413,0,.335,.074,.399,.032);
  box(frame,trim,0,.218,0,.093,.381,.092);
  box(frame,trim,0,.04,.439,.119,.069,1.13);
  box(frame,trim,0,.365,.344,.067,.56,.064);
  shaft(frame,iron,0,.686,.316,.524,.022);
  for(const s of sides) {
    shaft(frame,pad,s*.143,.686,.316,.205,.068);
    box(frame,trim,s*.217,1.073,z,.07,2.10,.083);
    box(frame,rubber,0,.032,s<0?0:z,.616,.064,.093);
    rod(frame,chrome,v(s*.119,.077,z),v(s*.119,2.075,z),.014);
  }
  box(frame,trim,0,2.084,z,.493,.082,.105);
  box(frame,trim,0,2.167,.528,.076,.071,.786);
  for(const a of [.171,z-.059]) {
    shaft(frame,rubber,0,outlet.y,a,.048,.059);
    shaft(frame,chrome,0,outlet.y,a,.077,.022);
  }
  rod(frame,rubber,v(0,2.149,.171),v(0,2.149,z-.059),.006);
  const stack=group(moving);
  for(let i=0;i<16;i++) {
    const y=.103+i*.039;
    box(i<8?frame:stack,rubber,0,y,z,.329,.036,.139);
    box(i<8?frame:stack,i===8?accent:trim,0,y,z-.071,.032,.011,.004);
  }
  const bar=group(moving);
  if(handle==="vee") {
    for(const s of sides){
      rod(bar,chrome,v(),v(.078*s,0,0),.014);
      rod(bar,pad,v(.078*s,0,-.07),v(.078*s,0,.07),.016);
    }
  } else if(handle==="narrow") shaft(bar,chrome,0,0,0,.52,.016);
  else {
    shaft(bar,chrome,0,0,0,.62,.015);
    for(const s of sides) {
      rod(bar,pad,v(s*.31,0,0),v(s*.584,-.0795,0),.019);
      oval(bar,iron,s*.584,-.0795,0,.026,.026,.026);
    }
  }
  shaft(bar,trim,0,0,0,.055,.026);
  const line=()=>rod(moving,rubber,v(),v(0,1),.005);
  const front=line(),rear=line();
  const stop=oval(moving,rubber,0,0,0,.028,.028,.028);
  function cable(obj,a,b) {
    align(obj,a,b);
    obj.scale.y=a.distanceTo(b);
  }
  return p=>{
    bar.position.copy(p.bar);
    cable(front,p.bar,outlet);
    stop.position.copy(p.bar).lerp(outlet,.068/front.scale.y);
    stack.position.y=p.stackLift;
    cable(rear,v(0,.701+stack.position.y,z),v(0,2.09,z));
  };
}
export function equipment(parent,id) {
  const frame=group(parent),moving=group(parent);
  frame.name="stationary";
  if(id==="bench"||id==="hip") bench(frame,id==="hip",id==="bench"?.036:0);
  if(id==="curl"){
    const weights=sides.map(()=>dumbbell(moving));
    return p=>p.limbs.forEach((limb,i)=>weights[i](limb));
  }
  return id==="lat"?pulldown(frame,moving):barbell(moving,id);
}

export {shaft,barbell,dumbbell,pulldown,bench,rubber,pad,trim,chrome,iron,accent};
