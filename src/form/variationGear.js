import {events} from "./events.js";
import {eventGear} from "./eventGear.js";
import {athletics} from "./athletics.js";
import {athleticGear} from "./athleticGear.js";
import {suspension} from "./suspension.js";
import {suspensionGear} from "./suspensionGear.js";
import {resistance} from "./resistance.js";
import {resistanceGear} from "./resistanceGear.js";
import {lower} from "./lower.js";
import {lowerGear} from "./lowerGear.js";
import {v,sides} from "./poses.js";
import {group,box,rod,oval} from "./shapes.js";
import {barbell,shaft,dumbbell,trim,iron,chrome,rubber,pad,accent} from "./gear.js";
import {at,cos,sin,PI} from "./skeleton.js";

function incline(frame,y,z,length,slope,width=.306,open=false){
  const top=box(frame,pad,0,y,z,width,.082,length,.024);
  top.rotation.x=-slope;
  for(const s of sides){
    const d=s*length*.348;
    const h=y+d*sin(slope)-.045;
    const pos=z+d*cos(slope);
    for(const x of open?[-.118,.118]:[0])box(frame,trim,x,h/2,pos,open?.037:.069,h,.076);
    box(frame,rubber,0,.033,pos,.435,.061,.081);
  }
}
function shortBar(parent,ez=false){
  const g=group(parent);
  if(!ez)shaft(g,chrome,0,0,0,1.225,.016);
  else for(const s of sides){
    const pts=[v(),v(s*.122),v(s*.211,.029),v(s*.31),v(s*.624)];
    pts.slice(1).forEach((p,i)=>rod(g,chrome,pts[i],p,.015));
  }
  for(const s of sides){
    shaft(g,rubber,s*.491,0,0,.056,.109);
    shaft(g,accent,s*.534,0,0,.021,.034);
  }
  return q=>g.position.copy(q.bar);
}

export function variationGear(frame,moving,r,p,tools){
  const {motion:m,has:h,gear}=r;
  const {seat,support,link}=tools;
  const updates=[];
  const pair=(single=false)=>{for(const i of single?[1]:[0,1]){
    const draw=dumbbell(moving);updates.push(q=>draw(q.limbs[i]));
  }};
  const pulley=(position,thickness=.006,mat=rubber)=>{
    const line=link(moving,mat,thickness);
    return end=>line(position,end);
  };
  const context={frame,moving,p,updates,seat,support,link,pair,pulley,incline,shortBar};
  if(h("smith")){
    for(const s of sides){
      const x=.587*s,z=p.bar.z;
      box(frame,rubber,x,.036,z,.12,.072,1.13);
      rod(frame,chrome,v(x,.053,z),v(x,2.327,z),.025);
    }
    shaft(frame,trim,0,2.322,p.bar.z,1.317,.046);
  }
  if(m==="olympic")return barbell(moving,m);
  if(m==="prone"){
    const slope=p.slope;
    const center=h("flat")?.018:.158;
    incline(frame,p.hip.y-.168+center*sin(slope),center*cos(slope),h("flat")?1.708:.741,slope,.306,h("tbar"));
    if(h("tbar")){
      const pivot=v(0,.079,-.836);
      box(frame,trim,0,.035,pivot.z,.553,.067,.249);
      const pole=link(moving,iron,.034);
      const weight=link(moving,rubber,.111);
      const handle=shaft(moving,chrome,0,0,0,.742,.018);
      updates.push(q=>{
        const end=q.bar.clone().lerp(pivot,-.301);
        pole(pivot,end);
        weight(q.bar.clone().lerp(pivot,-.209),end);
        handle.position.copy(at(q.bar,-.371));
      });
    }
  }
  if(m==="supine"){
    const slope=-p.slope;
    const off=h("head")?(h("face")?-.141:.141):h("curl")?0:-.281;
    incline(frame,p.hip.y-(h("side")?.225:.153)+off*sin(slope),p.hip.z+off*cos(slope),h("head")?1.42:h("curl")?1.703:1.19,slope);
    if(h("head")){
      const disc=rod(moving,rubber,v(0,-.019),v(0,.019),.149);
      updates.push(q=>{
        disc.position.copy(q.bar);
        disc.rotation.set(0,0,0);
        disc.rotation.x=-q.head;
      });
    }
  }
  if(m==="forearms"){
    if(h("bench")){
      const elbow=p.limbs[1].elbow;
      const b=group(frame,0,0,elbow.z+.089);b.rotation.y=PI/2;
      incline(b,elbow.y-.101,0,1.007,0,.307);
    }
    if(h("preacher")){
      const elbow=p.limbs[1].elbow;
      const b=group(frame,.221,0,elbow.z-.158);
      incline(b,elbow.y-.02,0,.393,-.844);
    }
    if(h("wrist")||h("roller")){
      const stripe=shaft(moving,accent,0,0,0,.16,.005);
      updates.push(q=>{
        const angle=4*PI*q.c;
        stripe.position.copy(at(q.bar,-.08,.021*cos(angle),.021*sin(angle)));
      });
    }
    if(h("roller")){
      const shaftGrip=shaft(moving,chrome,0,0,0,.471,.021);
      const weight=rod(moving,rubber,v(),v(0,.045),.143);
      const cord=link(moving,trim,.006);
      updates.push(q=>{
        shaftGrip.position.copy(at(q.bar,-.2355));
        weight.position.copy(at(q.bar,0,-1.169+.645*q.t,0));
        cord(q.bar,weight.position);
      });
    }
  }
  if(["forearms","prone","supine","shoulders"].includes(m)){
    if(h("steer")){
      const plate=shaft(moving,rubber,0,0,0,.058,.193);
      plate.rotation.set(PI/2,0,0);
      const mark=oval(moving,accent,0,0,0,.031,.031,.009);
      updates.push(q=>{
        plate.position.copy(at(q.bar,0,0,-.029));
        const a=1.396*sin(q.c*2*PI);
        mark.position.copy(at(q.bar,-.123*sin(a),.123*cos(a),.032));
      });
    }else if(gear==="Dumbbell"){
      if(h("shared")||h("swing")){
        const draw=dumbbell(moving);
        updates.push(q=>draw({grip:at(q.bar,0,-.101),axis:v(0,1)}));
      }else pair(h("one"));
    }else if(gear==="Barbell"||gear==="EZ bar")updates.push(shortBar(moving,h("ez")));
    else if(h("smith"))updates.push(barbell(moving,m));
  }else if(lower[m])lowerGear(r,context);
  else if(resistance[m])resistanceGear(r,context);
  else if(suspension[m])suspensionGear(r,context);
  else if(athletics[m])athleticGear(r,context);
  else if(events[m])eventGear(r,context);
  else throw Error("Missing gear "+r.id);
  return (q,side)=>updates.forEach(draw=>draw(q,side));
}
