import {v,sides} from "./poses.js";
import {group,box,rod,oval} from "./shapes.js";
import {barbell,shaft,dumbbell,trim,iron,chrome,rubber,pad,accent} from "./gear.js";
import {at,along,PI} from "./skeleton.js";

export function lowerGear({motion:m,has:h},{frame,moving,p,updates,seat,link,pair,incline,shortBar}){
  if(m==="rollers"){
    if(h("bench"))incline(frame,.308,-.243,.708,0);
    if(h("fly")){
      for(const [i,l] of p.limbs.entries()){
        const g=group(moving);
        g.rotation.y=PI/2;
        shortBar(g,true)({bar:v(-.122,-.029)});
        updates.push(q=>g.position.copy(q.limbs[i].grip));
      }
      return;
    }
  }
  if(m==="lowPull"&&(h("straddle")||h("one"))){
    const g=group(moving);
    g.rotation.y=PI/2;
    const draw=barbell(g,m);
    updates.push(q=>{
      g.position.copy(h("one")?q.limbs[1].grip:q.bar);
      draw({bar:v()},0);
    });
    return;
  }
  if(m==="jammer"){
    box(frame,rubber,p.pivot.x,.037,p.pivot.z,.368,.074,.35);
    const pole=link(moving,chrome,.02),disc=link(moving,rubber,.182);
    const handles=shaft(moving,iron,0,0,0,.587,.023);
    handles.visible=h("handles");
    updates.push(({end,pivot})=>{
      const dir=pivot.clone().sub(end).normalize();
      pole(pivot,along(end,dir,-.115));
      disc(along(end,dir,.169),along(end,dir,.245));
      handles.position.copy(at(end,-.2935));
    });
    return;
  }
  if(m==="calf"){
    if(h("seated")){
      seat(frame,.477,-.563);
      box(frame,rubber,.099,.086,0,.303,.172,.166);
      pair(true);
      return;
    }
    if(h("bell")){
      for(const s of sides)rod(frame,trim,v(.317*s,0,.396),v(.317*s,1.537,.396),.026);
      shaft(frame,chrome,0,.158,0,.547,.017);
      for(const s of sides)shaft(frame,rubber,.226*s,.158,0,.084,.158);
      return;
    }
    box(frame,rubber,0,.078,-.08,.561,.156,.209);
  }
  if(m==="climbStep")box(frame,pad,0,.14,.369,.768,.28,.482,.024);
  if(["climbStep","lean","catchBell"].includes(m))return pair(m==="lean");
  if(m==="guided"&&h("split")){
    const g=group(frame,0,0,-.574);
    g.rotation.y=PI/2;
    incline(g,.305,0,.835,0);
  }
  if(m==="hamBench"){
    const rev=h("reverse");
    seat(frame,rev?.947:.709,rev?.376:0,rev?.554:.34);
    if(rev){
      for(const {grip} of p.limbs)rod(frame,trim,at(grip,0,0,-.223),at(grip,0,0,.089),.021);
      // Side arms leave the space between the thighs clear.
      const levers=sides.map(()=>link(moving,iron,.018));
      shaft(frame,iron,0,.888,.177,.454,.019);
      const axle=shaft(moving,pad,0,0,0,.478,.065);
      updates.push(q=>{
        // Track the back of the lower calf as the leg rotates.
        const {ankle,knee}=q.limbs[1];
        const axis=knee.clone().sub(ankle).normalize();
        const point=along(ankle,axis,.129);
        point.x=0;
        point.addScaledVector(v(0,axis.z,-axis.y),.134);
        axle.position.copy(at(point,-.239));
        levers.forEach((arm,i)=>arm(v(.22*sides[i],.888,.177),at(point,.22*sides[i])));
      });
    }else{
      box(frame,iron,0,.423,-.51,.475,.846,.058);
      for(const y of [.696,.91])shaft(frame,pad,0,y,-.368,.49,.066);
    }
    return;
  }
  if(m==="legDrive"){
    incline(frame,p.hip.y-.154,-.353,1.18,0);
    for(const s of sides)rod(frame,iron,v(.217*s,.294,-.151),v(.217*s,.555,-.151),.02);
    if(h("machine")){
      for(const s of sides){
        box(frame,trim,.403*s,.691,.18,.057,1.382,.073);
        box(frame,rubber,.403*s,.035,.18,.127,.067,1.11);
      }
      const sled=box(moving,pad,0,0,0,.796,.071,.447);
      updates.push(q=>sled.position.copy(at(q.bar,0,.018)));
      return;
    }
  }
  updates.push(barbell(moving,m));
}
