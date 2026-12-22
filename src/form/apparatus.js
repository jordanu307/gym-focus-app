// Static equipment is built once. Only handles, cables and articulated parts
// are updated in the rep loop. All endpoints use the athlete's world coordinates.
import { TorusGeometry, ConeGeometry } from "three";
import {group,box,rod,align,oval,mesh} from "./shapes.js";
import {v,sides,outlet} from "./poses.js";
import {equipment,shaft,barbell,dumbbell,pulldown,bench,rubber,pad,trim,chrome,iron,accent} from "./gear.js";
import {sample,original} from "./movements.js";
import {props} from "./sequences.js";

const at=(p,x,y,z)=>p.clone().add(v(x,y,z));
function link(root,mat,radius){
  const line=rod(root,mat,v(),v(0,1),radius);
  return (a,b)=>{align(line,a,b); line.scale.y=a.distanceTo(b);};
}
function seat(frame,y=.45,z=.05,depth=.39){
  box(frame,pad,0,y-.04,z,.335,.08,depth,.025);
  box(frame,trim,0,y/2-.02,z,.11,y-.06,.11);
  box(frame,rubber,0,.033,z,.53,.064,depth+.05);
}
function support(frame,p){
  const center=p.local(.37,-.145);
  box(frame,pad,0,center.y,center.z,.295,.85,.073,.023).rotation.x=-p.tilt;
  rod(frame,trim,p.local(.64,-.2),v(0,.223,.04),.037);
}
function bell(root){
  const b=group(root);
  shaft(b,iron,0,0,0,.206,.018);
  for(const s of sides) rod(b,iron,v(.097*s,0,0),v(.062*s,-.14,0),.018);
  oval(b,rubber,0,-.173,0,.115,.113,.097);
  shaft(b,accent,0,-.174,0,.235,.039);
  return p=>{
    b.position.copy(p.bar);
    b.rotation.x=p.c==null?0:-1.5*p.t+.49*(1-p.t);
  };
}
function cable(frame,moving,r,start){
  const {motion:m,has:h}=r;
  const dual=["cross","overhead","fly","cablePress","highCurl","lat"].includes(m)||m==="lateral"&&!h("one");
  const back=["extension","skull","pullover","cableAbs","kneelingTriceps"].includes(m)||dual;
  const high=["kneel","pushdown","straight","face","kneelingRow","kneelingTriceps","lat","cableAbs","pullover"].includes(m);
  const height=m==="highCurl"?1.839:m==="cablePress"?1.345:m==="cross"?h("low")?.119:h("high")?1.98:1.36:
    m==="cableRow"?.24:m==="face"?1.696:m==="extension"?.64:high?2.12:.112;
  const z=m==="highCurl"?.182:m==="lat"?.235:m==="skull"||m==="pullover"?-1.649:m==="fly"?-.24:m==="overhead"?0:m==="raise"?1.13:m==="preacher"?1.01:m==="wrist"?1.19:back?-.68:m==="cableRow"?1.18:m==="lateral"?.18:m==="kneel"?.91:high?1.015:.626;
  const rope=h("rope")||["kneel","face","cableAbs"].includes(m)||m==="kneelingRow"&&!h("one");
  const split=rope||dual||h("one")||m==="shrug";
  const drives=(dual&&!h("one")?sides:[1]).map(s=>{
    const x=m==="lat"&&h("one")?.215:dual?1.235*s:m==="lateral"?-.84:0;
    const hub=v(x,height,z);
    const post=group(frame,x,0,z);
    box(post,trim,0,.037,0,.44,.071,.49);
    for(const j of sides)rod(post,iron,v(j*.125,.05,0),v(j*.125,2.18,0),.018);
    box(post,trim,0,2.176,0,.324,.061,.119);
    shaft(post,rubber,0,height,0,.079,.057);
    const stack=group(moving,x,0,z);
    for(let i=0;i<12;i++)box(i<5?post:stack,i===5?accent:rubber,0,.095+i*.033,0,.31,.03,.132);
    const line=link(moving,rubber,.006);
    const end=p=>split&&!rope&&m!=="shrug"?p.limbs[(s>0)!==h("twin")?1:0].grip:p.bar;
    const startLength=hub.distanceTo(end(start));
    const cords=rope||m==="shrug"?sides.map(()=>link(moving,rubber,.013)):[];
    return p=>{
      const point=end(p);
      const dist=hub.distanceTo(point);
      const endPoint=cords.length?point.clone().lerp(hub,Math.min(.32/dist,.9)):point;
      line(hub,endPoint);
      stack.position.y=.5*Math.abs(dist-startLength);
      cords.forEach((connect,i)=>connect(endPoint,p.limbs[i].grip));
    };
  });
  const handle=group(moving);
  if(!split){
    if(h("vee")||m==="cableRow"){
      for(const s of sides){
        const x=s*(m==="cableRow"?.077:.13);
        rod(handle,iron,v(0,.051,.05),v(x,0,0),.018);
        rod(handle,rubber,v(x,0,-.071),v(x,0,.071),.018);
      }
    }else shaft(handle,chrome,0,0,0,.712,.016);
  }else {
    for(const s of sides)if(!h("one")||s===1){
      const handle=group(moving);
      rod(handle,pad,v(0,0,-.066),v(0,0,.066),.018);
      drives.push(p=>handle.position.copy(p.limbs[s===1?1:0].grip));
    }
  }
  return p=>{handle.position.copy(p.bar);for(const drive of drives)drive(p);};
}

// A pulley tower standing at (x, z) with its wheel at height y, for keyed moves.
function tower(frame,moving,start,x,y,z,target,style){
  const hub=v(x,y,z),post=group(frame,x,0,z);
  box(post,trim,0,.037,0,.44,.071,.44);
  for(const j of sides)rod(post,iron,v(j*.125,.05,0),v(j*.125,2.18,0),.018);
  box(post,trim,0,2.176,0,.324,.061,.119);
  shaft(post,rubber,0,y,0,.079,.057);
  const stack=group(moving,x,0,z);
  for(let i=0;i<12;i++)box(i<5?post:stack,i===5?accent:rubber,0,.095+i*.033,0,.31,.03,.132);
  const line=link(moving,rubber,.006),over=target==="drape"?link(moving,rubber,.006):null;
  const hands=target==="left"?[0]:target==="right"?[1]:[0,1],rope=style==="rope";
  const cords=rope||style==="strap"?[0,1].map(()=>link(moving,rubber,.013)):[];
  const grips=style==="handle"?hands.map(()=>link(moving,pad,.018)):[];
  const bar=style==="bar"?link(moving,chrome,.016):null;
  const vee=style==="vee"?sides.map(()=>[link(moving,rubber,.018),link(moving,iron,.012)]):null;
  const goal=q=>target==="ankles"?q.limbs[0].ankle.clone().lerp(q.limbs[1].ankle,.5):hands.length===1?q.limbs[hands[0]].grip:q.bar;
  // Over the left shoulder once the body faces away from the tower.
  const corner=(q,e)=>{const s=q.limbs[0].shoulder.clone().addScaledVector(q.up,.085),d=hub.clone().sub(s).setY(0).normalize(),w=Math.min(1,Math.max(0,.55-d.dot(q.front)*1.6));return hub.clone().lerp(e,.75).lerp(s,w);};
  const reach=q=>over?hub.distanceTo(corner(q,goal(q)))+corner(q,goal(q)).distanceTo(goal(q)):hub.distanceTo(goal(q));
  const rest=reach(start);
  return q=>{
    const e=goal(q),from=over?corner(q,e):hub,d=from.distanceTo(e);
    const end=vee?e.clone().lerp(from,.1/d):cords.length?e.clone().lerp(from,Math.min(over?.12:.28,d*.9)/d):e.clone();
    if(over){line(hub,from);over(from,end);}else line(hub,end);
    stack.position.y=Math.max(0,.5*(reach(q)-rest));
    cords.forEach((c,i)=>c(end,target==="ankles"?q.limbs[i].ankle:q.limbs[i].grip));
    grips.forEach((g,i)=>{const l=q.limbs[hands[i]];g(l.grip.clone().addScaledVector(l.axis,-.066),l.grip.clone().addScaledVector(l.axis,.066));});
    if(bar){const a=q.limbs[0].grip,b=q.limbs[1].grip,w=b.clone().sub(a).normalize();bar(a.clone().addScaledVector(w,-.13),b.clone().addScaledVector(w,.13));}
    if(vee)vee.forEach(([g,arm],i)=>{const l=q.limbs[i];g(l.grip.clone().addScaledVector(l.axis,-.066),l.grip.clone().addScaledVector(l.axis,.066));arm(end,l.grip);});
  };
}

export function apparatus(root,r,female=false){
  const {motion:m,has:h,gear}=r;
  if(!m||original.includes(m)&&m!=="lat")return equipment(root,m||r.id);
  const frame=group(root),moving=group(root),updates=[];
  frame.name="stationary";
  const p=sample(r,0,female);
  const base=(z,w=.65)=>box(frame,rubber,0,.035,z,w,.07,.101);
  if(m==="lat"&&!h("single")&&!h("twin")){
    const apply=pulldown(frame,moving,h("vee")?"vee":h("narrow")?"narrow":null);
    return q=>apply({...q,stackLift:q.bar.distanceTo(outlet)-p.bar.distanceTo(outlet)});
  }
  const lying=["press","fly","skull","pullover"].includes(m);
  if(lying&&!h("floor")&&!h("incline")&&!h("decline"))bench(frame,false);
  if(h("incline")||h("seated")||["deck","machinePress","preacher","legs","sled"].includes(m)){
    seat(frame,p.hip.y-.105,p.hip.z+.085,m==="legs"?.538:.37);
    if(h("incline")||["deck","machinePress","legs","sled"].includes(m)||m==="overhead")support(frame,p);
  }
  if(m==="preacher") {
    box(frame,pad,0,.839,.113,.64,.342,.072,.023).rotation.x=-.79;
    rod(frame,trim,v(0,.071,.26),v(0,.823,.093),.039);
  }
  if(h("box"))seat(frame,sample(r,.5,female).hip.y-.103,-.263);
  if(h("supported"))bench(group(frame,-.363,0,.146),false);
  if(m==="pushup"&&(h("elevated")||h("decline"))||m==="split"&&h("rear")){
    const b=group(frame,0,0,h("elevated")?.432:h("rear")?-.463:-.81);
    b.rotation.y=Math.PI/2;
    bench(b,false);
  }
  if((m==="pull"||m==="hang"||m==="dip")&&!h("rings")){
    const high=m!=="dip"&&!h("dip"),top=high?2.411:.892;
    for(const s of sides){
      const x=(high?.617:.308)*s;
      box(frame,trim,x,top/2,.267,.062,top,.064);
      box(frame,trim,x,.036,0,.085,.071,.96);
      rod(frame,rubber,v(x,top,.267),v(x,top,high?.085:-.216),.026);
    }
    if(high)shaft(frame,rubber,0,top,.085,1.28,.018);
    if(h("assist")){
      const padSeat=box(moving,pad,0,0,0,.412,.081,.337);
      const piston=link(moving,iron,.045);
      base(0,1.29);
      updates.push(q=>{
        padSeat.position.copy(q.limbs[0].knee).add(v(.1,-.095,-.071));
        piston(v(0,.047,0),padSeat.position);
      });
    }
  }
  if(m==="back"){
    base(-.589);base(.052);
    box(frame,trim,0,.039,-.265,.094,.072,.671);
    rod(frame,trim,v(0,.055,-.59),v(0,.669,.047),.062);
    box(frame,pad,0,.646,-.022,.39,.096,.356).rotation.x=-.76;
    shaft(frame,rubber,0,.203,-.667,.496,.06);
    box(frame,iron,0,.076,-.589,.437,.063,.295);
  }
  if(m==="rollout"&&gear!=="Barbell"){
    const wheel=group(moving);
    shaft(wheel,rubber,0,0,0,.097,.125);
    shaft(wheel,accent,0,0,0,.105,.093);
    shaft(wheel,chrome,0,0,0,.427,.017);
    updates.push(q=>wheel.position.copy(q.bar));
  }
  if(m==="cableRow"||m==="erg"){
    const rowing=m==="erg";
    base(.86);base(-.18);
    box(frame,trim,0,.152,.399,.109,.115,1.264);
    const stool=group(rowing?moving:frame);
    box(stool,pad,0,.26,0,.369,.079,.325);
    box(stool,iron,0,.213,0,.14,.044,.18);
    for(const s of sides)box(frame,trim,s*.135,.079,.872,.139,.04,.312).rotation.x=-.53;
    if(rowing){
      shaft(frame,trim,0,.353,1.344,.219,.326);
      shaft(frame,rubber,0,.353,1.344,.233,.259);
      const bar=shaft(moving,chrome,0,0,0,.49,.017), cord=link(moving,rubber,.007);
      updates.push(q=>{stool.position.z=q.hip.z;bar.position.copy(q.bar);cord(q.bar,v(0,.598,1.344));});
    }
  }
  if(m==="tbar"){
    const pivot=v(h("one")?p.bar.x:0,.067,-1.19);
    base(pivot.z);
    const lever=link(moving,chrome,.026);
    const plate=rod(moving,rubber,v(),v(0,.104,0),.186);
    const handle=group(moving);
    shaft(handle,iron,0,0,0,.21,.014);
    for(const s of sides)rod(handle,pad,v(.099*s,0,-.073),v(.099*s,0,.073),.017);
    updates.push(q=>{
      const tip=q.bar.clone().lerp(pivot,-.201);
      lever(pivot,tip);align(plate,q.bar.clone().lerp(pivot,-.127),tip);
      handle.position.copy(q.bar);
      if(h("one"))handle.position.x-=.099;
    });
  }
  if(gear==="Cable"&&!p.keyed&&!["hipband","rotator"].includes(m))updates.push(cable(frame,moving,r,p));
  if(gear==="Kettlebell"&&["swing","knee","extension"].includes(m)){
    const draw=bell(moving);
    updates.push(q=>draw(m==="swing"?q:{bar:q.bar}));
  }
  if(gear==="Dumbbell"){
    if(h("goblet")||h("plie")||h("shared")||m==="pullover"){
      const draw=dumbbell(moving);
      // Held by one end in both hands: it hangs down, or ("inLine") swings in line with the forearms.
      if(h("inLine"))updates.push(q=>{const d=v();for(const l of q.limbs)d.add(l.grip).sub(l.elbow);d.normalize();draw({grip:q.bar.clone().addScaledVector(d,.094),axis:d});});
      else updates.push(q=>draw({grip:at(q.bar,0,-.094,0),axis:v(0,1)}));
    }else if(!h("planted"))for(const i of h("one")||m==="concentration"?[1]:[0,1]){
      const draw=dumbbell(moving);
      updates.push(q=>draw(q.limbs[i]));
    }
  }
  // Keyed moves that only hold a plate, or use a landmine, draw their own equipment.
  if((gear==="Barbell"||gear==="Smith Machine"||gear==="EZ bar"||h("axle")||h("smith"))&&m!=="tbar"&&!(p.keyed&&(h("plateHold")||h("landmine")||h("cambered")||h("twoBars")))){
    if(h("smith"))for(const s of sides){
      const z=p.bar.z;
      base(z,1.39);
      rod(frame,chrome,v(s*.592,.06,z),v(s*.592,2,z),.026);
      box(frame,trim,0,2.022,z,1.32,.068,.084);
    }
    if(gear==="EZ bar"||["skull","biceps","upright","wrist","raise","pullover","extension","preacher"].includes(m)||p.keyed&&h("light")){
      const bar=group(moving);
      if(gear==="EZ bar"||h("ez")){
        shaft(bar,chrome,0,0,0,.156,.014);
        for(const s of sides){
          rod(bar,chrome,v(s*.078,0,0),v(s*.207,.042,0),.014);
          rod(bar,chrome,v(s*.207,.042,0),v(s*.368,0,0),.014);
          shaft(bar,chrome,s*.469,0,0,.213,.019);
        }
      }else shaft(bar,chrome,0,0,0,1.346,.014);
      for(const s of sides){
        shaft(bar,rubber,s*.495,0,0,.057,.112);
        shaft(bar,accent,s*.535,0,0,.027,.032);
      }
      updates.push(q=>bar.position.copy(q.bar));
    }else updates.push(barbell(moving,m==="bridge"?"hip":m));
  }
  if(m==="benchdip"){
    const b=group(frame,0,0,-.091);
    b.rotation.y=Math.PI/2;bench(b,false);
    if(h("weighted")){
      const plate=rod(moving,rubber,v(),v(0,.049,0),.153);
      updates.push(q=>plate.position.copy(at(q.hip,0,.098,.126)));
    }
  }
  if(h("rings")){
    for(const s of sides){
      const x=s*.308;
      rod(frame,rubber,v(x,1.094,.094),v(x,2.33,.094),.012);
      for(let k=0;k<20;k++){
        const point=a=>v(x,.995-.103*Math.cos(a),.094+.103*Math.sin(a));
        rod(frame,iron,point(k*Math.PI/10),point((k+1)*Math.PI/10),.016);
      }
    }
  }
  if(m==="nordic"){
    box(frame,trim,0,.036,-.226,.496,.071,.573);
    shaft(frame,pad,0,.328,-.368,.524,.062);
    for(const s of sides)rod(frame,iron,v(.244*s,.04,-.368),v(.244*s,.325,-.368),.018);
  }
  if(m==="leglift"&&h("bench"))bench(frame,false);
  if(m==="abs"&&h("fixed"))shaft(frame,pad,0,.128,.71,.56,.061);
  if(h("ball"))oval(frame,trim,0,.268,m==="abs"?.654:-.806,.271,.268,.271);
  if(h("medicine")){
    const ball=oval(moving,trim,0,0,0,.133,.133,.133);
    updates.push(q=>ball.position.copy(q.bar));
  }
  if(h("plate")){
    const weight=shaft(moving,rubber,0,0,0,.057,.148);
    weight.rotation.set(Math.PI/2,0,0);
    if(m==="squeeze")weight.rotation.set(0,0,-Math.PI/2);
    updates.push(q=>weight.position.copy(q.bar));
  }
  if(h("handle"))dumbbell(frame)({axis:v(1),grip:p.bar});
  if(h("pins")||h("rack")){
    const low=sample(r,.5,female);
    for(const s of sides){
      const x=.538*s;
      box(frame,rubber,x,.032,low.bar.z,.108,.064,.96);
      box(frame,trim,x,.68,low.bar.z-.374,.066,1.33,.073);
      box(frame,chrome,x,low.bar.y-.042,low.bar.z,.047,.047,.77);
    }
  }
  if(m==="pull"){
    if(h("band")){
      for(const s of sides){
        const line=link(moving,accent,.012);
        updates.push(q=>line(v(0,2.411,.085),q.limbs[s===1?1:0].ankle));
      }
    }
    if(h("vee"))for(const s of sides)rod(frame,pad,v(.087*s,2.411,-.012),v(.087*s,2.411,.181),.018);
    if(h("weighted")){
      const chain=link(moving,chrome,.009);
      const plate=shaft(moving,rubber,0,0,0,.061,.188);
      updates.push(q=>{
        plate.position.copy(at(q.hip,0,-.358,.165));
        chain(at(q.hip,0,.04,.105),plate.position);
      });
    }
  }
  if(h("trap")){
    const bar=group(moving);
    for(const s of sides){
      const x=s*.343;
      rod(bar,chrome,v(x,0,-.183),v(x,0,.183),.02);
      shaft(bar,chrome,0,0,s*.183,.686,.019);
      shaft(bar,chrome,s*.55,0,0,.414,.027);
      shaft(bar,rubber,s*.596,0,0,.077,.219);
    }
    updates.push(q=>bar.position.copy(q.bar));
  }
  if(gear==="Kettlebell"&&["press","overhead","row"].includes(m)){
    for(const i of h("one")?[1]:[0,1]){
      const hold=group(moving);
      const update=bell(hold);
      hold.scale.setScalar(.77);
      update({bar:v()});
      updates.push(q=>{
        const l=q.limbs[i];
        hold.position.copy(l.grip);
        hold.rotation.set(.06,0,l.s*(m==="row"?.076:.93));
      });
    }
  }
  if(gear==="Band"&&!p.keyed&&m!=="hipband"&&m!=="rotator"&&!(m==="apart"&&h("band"))){
    if(m==="apart"){
      const band=link(moving,accent,.012);
      updates.push(q=>band(q.limbs[0].grip,q.limbs[1].grip));
    }else for(const s of sides){
      const band=link(moving,accent,.013);
      const origin=m==="extension"?v(.168*s,.011,-.419):m==="cross"?v(1.08*s,1.433,-.737):m==="press"?v(s*.246,.309,-.247):
        m==="skull"?v(.175*s,.067,-1.189):v(.195*s,.017,.07);
      if(["skull","cross"].includes(m))rod(frame,trim,v(origin.x,0,origin.z),origin,.034);
      updates.push(q=>band(origin,q.limbs[s===1?1:0].grip));
    }
  }
  if(m==="hipband"){
    const base=h("adduct")?v(.887,.141,0):v(.11,.141,h("back")?.932:-.932);
    const cord=link(moving,gear==="Band"?accent:rubber,.012);
    box(frame,trim,base.x,.799,base.z,.092,1.598,.089);
    if(gear==="Cable")shaft(frame,rubber,base.x,base.y,base.z,.13,.068);
    else box(frame,rubber,base.x,.034,base.z,.35,.064,.35);
    box(frame,trim,0,1.266,.432,.813,.062,.06);
    for(const s of sides)rod(frame,iron,v(s*.387,0,.432),v(s*.387,1.266,.432),.027);
    updates.push(q=>cord(base,q.limbs[1].ankle));
  }
  if(m==="spread"){
    support(frame,p);seat(frame);
    for(const i of [0,1]){
      const leg=group(moving);
      box(leg,pad,0,0,0,.076,.196,.208,.019);
      const lever=link(moving,trim,.026);
      updates.push(q=>{
        const l=q.limbs[i];
        leg.position.copy(at(l.knee,l.s*(h("adduct")?-.09:.09),-.017,0));
        lever(v(0,.338,0),at(leg.position,0,-.072,0));
      });
    }
  }
  if(h("recline")){
    seat(frame,.44);support(frame,p);
    shaft(frame,trim,0,.267,.722,.184,.218);
    box(frame,rubber,0,.041,.373,.49,.079,1.04);
    for(const i of [0,1]){
      const pedal=box(moving,rubber,0,0,0,.139,.03,.144);
      const crank=link(moving,chrome,.016);
      updates.push(q=>{
        const l=q.limbs[i];
        pedal.position.copy(at(l.ankle,0,-.101,.049));
        crank(v(.1*l.s,.268,.716),pedal.position);
      });
    }
  }
  if(m==="elliptical"||h("fan")){
    if(!h("fan")){
      box(frame,rubber,0,.043,0,.624,.078,1.408);
      shaft(frame,trim,0,.259,-.514,.192,.226);
      for(const s of sides)rod(frame,iron,v(s*.26,.052,.57),v(s*.26,.21,.57),.023);
    }
    for(const i of [0,1]){
      const pole=link(moving,trim,.025);
      const pedal=h("fan")?null:box(moving,pad,0,0,0,.147,.033,.357);
      const wheel=link(moving,chrome,.024);
      updates.push(q=>{
        const l=q.limbs[i],pivot=v(.26*l.s,.21,.57);
        pole(pivot,l.grip);
        if(pedal){
          pedal.position.copy(at(l.ankle,0,-.104,.064));
          wheel(v(.121*l.s,.227,-.514),pedal.position);
        }else wheel(pivot,v(0,.232,.175));
      });
    }
  }
  if(h("board")){
    const rest=p.local(.426,.187);
    box(frame,iron,0,rest.y,rest.z,.264,.109,.186);
  }
  if(h("chains")||h("bands")||h("reverseBands")){
    for(const s of sides){
      const x=(m==="biceps"?.376:.623)*s;
      const z=p.bar.z;
      const high=h("reverseBands");
      const y=high?2.186:.037;
      if(high){
        box(frame,trim,x,1.09,z-.427,.088,2.18,.087);
        box(frame,trim,x,2.163,z-.211,.078,.072,.612);
        box(frame,rubber,x,.034,z-.211,.164,.066,1.155);
      }
      if(!h("chains")){
        const cord=link(moving,accent,.014);
        shaft(frame,rubber,x,y,z,.136,.032);
        updates.push(q=>cord(v(x,y,z),v(x,q.bar.y,q.bar.z)));
      }else{
        const count=Math.ceil(Math.max(sample(r,.5,female).bar.y,p.bar.y)/.055);
        const links=Array.from({length:count},(_,i)=>{
          const item=group(moving);
          const torus=mesh(item,new TorusGeometry(.023,.006,6,12),iron);
          torus.scale.y=1.42;
          item.rotation.y=i%2===0?0:Math.PI/2;
          return item;
        });
        updates.push(q=>links.forEach((item,i)=>{
          const y=q.bar.y-i*.055;
          item.position.set(x,Math.max(.027,y),q.bar.z+Math.max(.027-y,0)*.52);
          item.rotation.x=y<.027?Math.PI/2:0;
        }));
      }
    }
  }
  if(h("deficit"))box(frame,rubber,0,.031,.03,.637,.061,.306);
  if(h("decline")&&lying){
    seat(frame,.651,.164);support(frame,p);
    const knee=p.limbs[1].knee;
    rod(frame,trim,v(0,.353,.132),at(knee,-knee.x,-.098,0),.048);
    shaft(frame,pad,0,knee.y-.11,knee.z,.439,.079);
    shaft(frame,pad,0,knee.y-.322,knee.z+.108,.439,.055);
    rod(frame,trim,at(knee,-knee.x,-.098,0),at(knee,-knee.x,-.322,.108),.029);
  }
  if(m==="lat"&&(h("twin")||h("single")))seat(frame);
  if(m==="balance"&&!h("seated"))seat(frame,.429,0,.534);

  if(m==="proneCurl"||h("prone")){
    const bench=box(frame,pad,0,h("prone")?.638:.588,.144,.318,.079,1.167);
    bench.rotation.x=h("prone")?-.521:-.105;
    for(const z of [-.217,.462])seat(frame,(h("prone")?.608:.557)+(z-.144)*(h("prone")?.58:.105),z,.107);
  }
  if(m==="proneCurl"||m==="standingCurl"){
    const pivot=p.limbs[1].knee;
    const leg=group(moving);
    const standing=m==="standingCurl";
    const x=standing?.137:0;
    shaft(leg,rubber,x,0,0,standing?.228:.49,.061);
    const anchor=v(.295,pivot.y,pivot.z);
    rod(frame,trim,v(.295,0,pivot.z),anchor,.033);
    const arm=link(moving,iron,.023);
    if(!standing){
      for(const {grip} of p.limbs){
        rod(frame,iron,at(grip,0,0,-.087),at(grip,0,0,.087),.018);
        rod(frame,trim,at(grip,0,0,-.087),v(0,.466,.464),.021);
      }
    }
    if(standing){
      shaft(frame,trim,0,1.347,.451,.645,.026);
      rod(frame,trim,v(0,0,.451),v(0,1.347,.451),.042);
      box(frame,pad,0,1.045,.208,.381,.366,.09);
      rod(frame,trim,v(0,1.045,.208),v(0,1.045,.451),.035);
    }
    updates.push(q=>{
      const limb=q.limbs[1];
      const dir=limb.ankle.clone().sub(limb.knee).normalize();
      const point=at(limb.knee,-limb.knee.x,.352*dir.y-.092*dir.z,.352*dir.z+.092*dir.y);
      leg.position.copy(point);
      arm(anchor,at(point,standing?.199:.218,0,0));
    });
  }
  if(m==="kneelingTriceps"){
    seat(frame,p.limbs[1].elbow.y-.046,p.limbs[1].elbow.z);
  }
  if(m==="rotator"&&!h("prone")){
    const start=v(h("external")?-.823:1.083,1.2,.309);
    box(frame,trim,start.x,.84,start.z,.071,1.68,.089);
    box(frame,rubber,start.x,.035,start.z,.399,.069,.46);
    if(gear==="Cable")shaft(frame,rubber,start.x,start.y,start.z,.092,.067);
    const line=link(moving,gear==="Band"?accent:rubber,.009);
    updates.push(q=>line(start,q.limbs[1].grip));
  }
  if(m==="apart"&&h("band")){
    const anchor=v(0,1.498,1.332);
    rod(frame,iron,v(0,0,1.332),anchor,.036);
    for(const i of [0,1]){
      const line=link(moving,accent,.012);
      updates.push(q=>line(anchor,q.limbs[i].grip));
    }
  }
  if(m==="pinch"){
    for(const i of [0,1]){
      const plate=group(moving);
      shaft(plate,rubber,0,0,0,.046,.173);
      if(!h("single"))shaft(plate,trim,.041,0,0,.028,.173);
      updates.push(q=>plate.position.copy(at(q.limbs[i].grip,0,-.159+.005*q.t,0)));
    }
  }
  if(["machineRow","machineDip","machineCrunch","tricepsMachine","machineDead","machineShrug"].includes(m)){
    const row=m==="machineRow",dip=m==="machineDip",press=m==="tricepsMachine",core=m==="machineCrunch";
    const seated=row||dip||press||core;
    if(seated)seat(frame);
    if(dip||core)support(frame,p);
    const z=row?.855:dip||core?-.324:press?.213:.652;
    const y=row?1.641:dip?.677:core?.75:press?.871:.271;
    box(frame,trim,0,y/2,z,.08,y,.09);
    box(frame,rubber,0,.035,z,.913,.069,.243);
    shaft(frame,iron,0,y,z,.923,.028);
    if(row||press){
      box(frame,pad,0,row?.954:.819,.218,row?.233:.648,.267,.079).rotation.x=row?.16:-.79;
      rod(frame,trim,v(0,.324,.215),v(0,.896,.218),.034);
    }
    for(const i of [0,1]){
      const x=i?.438:-.438;
      const arm=link(moving,trim,.024);
      const handle=group(moving);
      if(press)shaft(handle,rubber,0,0,0,.165,.018);
      else rod(handle,rubber,v(0,0,-.095),v(0,0,.095),.017);
      const disc=shaft(moving,rubber,0,0,0,.068,.172);
      updates.push(q=>{
        const grip=q.limbs[i].grip;
        const pivot=v(x,y,z);
        const point=at(grip,press?Math.sign(x)*.079:0,0,press?0:-.077);
        handle.position.copy(grip);
        arm(pivot,point);
        disc.position.copy(pivot).lerp(point,.341);
        disc.position.x+=Math.sign(x)*.057;
      });
    }
  }
  if(m==="knee"&&gear==="Machine"&&h("box")){
    box(frame,pad,0,.729,-.488,.334,.458,.066);
    box(frame,trim,0,.375,-.506,.073,.75,.067);
  }
  if(gear==="Machine"||m==="rope") machine(frame,moving,updates,r,p);
  if(p.keyed)keyedGear(frame,moving,updates,r,p);
  return (q,side)=>{for(const draw of updates)draw(q,side);};
}

// Equipment for keyed families: kettlebells that hang or rest on the forearm,
// thrown balls, and fixed props such as blocks and boxes.
function keyedGear(frame,moving,updates,r,p){
  const {has:h,gear}=r;
  if(gear==="Kettlebell"){
    // "planted": the bell stays on the floor as a prop instead of moving with the hands.
    const hands=h("planted")?[]:h("pair")?[0,1]:h("one")?[1]:["bar"];
    for(const i of hands){
      const hold=group(moving);
      const update=bell(hold);
      hold.scale.setScalar(.77);
      update({bar:v()});
      updates.push(q=>{
        // A single bell sits between the hands, or in whichever hand holds it.
        const h=q.holder??.5, l=i==="bar"?q.limbs[h<.5?0:1]:q.limbs[i];
        hold.position.copy(i==="bar"?q.limbs[0].grip.clone().lerp(q.limbs[1].grip,h):l.grip);
        // 0: hangs from the hand along the forearm; 1: rests on the back of the forearm.
        const along=l.grip.clone().sub(l.elbow).normalize();
        const out=v(l.s*.45,0,0).addScaledVector(along,-.7);
        const dir=along.lerp(out.normalize(),l.kb||0).normalize();
        // Open palm: the ball sits in the hand and the handle points up.
        if(l.palm>0){dir.lerp(v(0,-1,0),l.palm).normalize();hold.position.addScaledVector(v(0,1,0),.133*l.palm);}
        if(l.palm<0)dir.lerp(v(0,-1,0),-l.palm).normalize();
        hold.quaternion.setFromUnitVectors(v(0,-1,0),dir);
      });
    }
  }
  if(h("landmine")){
    // A landmine: the bar pivots in a sleeve on the floor 2.2 m ahead; the free end is in
    // the hands with the plates just below them. "jammer" adds a handle across the end.
    const P=v(0,.05,2.2),X=v(1,0,0),bar=link(moving,chrome,.016),load=group(moving);
    box(frame,trim,0,.03,P.z,.34,.06,.34,.01);rod(frame,trim,v(0,.06,P.z),v(0,.12,P.z-.05),.04);
    shaft(load,rubber,0,0,0,.08,.2);shaft(load,chrome,.2,0,0,.4,.026);
    const handle=h("jammer")?link(moving,trim,.02):null;
    updates.push(q=>{
      const end=q.bar.clone(),d=end.clone().sub(P).normalize();
      bar(P,end.clone().addScaledVector(d,.06));
      load.position.copy(end).addScaledVector(d,-.26);load.quaternion.setFromUnitVectors(X,d);
      if(handle)handle(q.limbs[0].grip,q.limbs[1].grip);
    });
  }
  if(h("cambered")){
    // A cambered bar: the middle drops 18 cm below the hands so it can pass under a bench pad.
    const bar=group(moving),D=.18,X=v(1,0,0);
    shaft(bar,chrome,0,-D,0,.3,.016);
    for(const s of sides){
      rod(bar,chrome,v(s*.15,-D,0),v(s*.32,0,0),.016);rod(bar,chrome,v(s*.32,0,0),v(s*.62,0,0),.016);
      shaft(bar,chrome,s*.86,0,0,.44,.026);shaft(bar,rubber,s*.72,0,0,.07,.2);
    }
    updates.push(q=>{
      bar.position.copy(q.bar);
      const d=q.limbs[1].grip.clone().sub(q.limbs[0].grip).normalize();
      // Along the hands, with the drop toward the floor.
      bar.quaternion.setFromUnitVectors(X,d);
    });
  }
  if(h("plateHold")){
    // A weight plate held in the hands, facing the way the chest faces: between both
    // hands, or against the chest in one hand ("one").
    const disc=group(moving);shaft(disc,rubber,0,0,0,.04,.17);shaft(disc,iron,0,0,0,.045,.03);
    updates.push(q=>{
      const c=h("one")?q.limbs[1].grip.clone().addScaledVector(q.front,.03):q.bar.clone();
      disc.position.copy(c);disc.quaternion.setFromUnitVectors(v(1,0,0),q.front.clone().normalize());
    });
  }
  if(h("bigBall")){const big=group(moving);oval(big,trim,0,0,0,.27,.27,.27);updates.push(q=>big.position.copy(q.ball));}
  if(h("twoBars"))for(const i of [0,1]){
    // Short loaded bars lying front to back, one under each hand.
    const g=group(moving);shaft(g,chrome,0,0,0,.95,.014);
    for(const s of sides){shaft(g,rubber,s*.36,0,0,.05,.112);shaft(g,accent,s*.392,0,0,.02,.032);}
    g.rotation.y=Math.PI/2;updates.push(q=>g.position.copy(q.limbs[i].grip));
  }
  if(h("slidePlate")){
    // A weight plate lying flat on the floor, pushed along by a foot (its spot is "ball").
    const disc=group(moving);shaft(disc,rubber,0,0,0,.045,.225);disc.rotation.z=Math.PI/2;
    updates.push(q=>{if(q.ball)disc.position.copy(q.ball);});
  }
  if(h("towel")){
    // A towel from the hands to a partner's hand behind, pulled taut.
    const towel=link(moving,chrome,.022),anchor=v(0,.95,-.8);
    updates.push(q=>towel(q.bar,anchor));
  }
  if(gear==="Medicine ball"||h("ball")&&p.ball!==undefined){
    const ball=group(moving);
    oval(ball,rubber,0,0,0,.115,.115,.115);
    shaft(ball,accent,0,0,0,.232,.012);
    updates.push(q=>{
      if(q.ball){ball.position.copy(q.ball);return;}
      // Held in one hand, the ball sits in the palm, just past the end of the forearm.
      if(q.keyed&&h("one")){const l=q.limbs[1];ball.position.copy(l.grip).addScaledVector(l.grip.clone().sub(l.elbow).normalize(),.1);return;}
      ball.position.copy(q.bar);
    });
  }
  for(const [type,...a] of props(r)){
    if(type==="blocks")for(const s of sides)box(frame,pad,s*.717,.14,.12,.3,.28,.42,.02);
    if(type==="box"){const [z,y,w=.6,d=.5]=a;box(frame,pad,0,y/2,z,w,y,d,.02);}
    if(type==="kettlebell"){const [x,z]=a;const g=group(frame,x,.233,z);g.scale.setScalar(.77);bell(g)({bar:v()});}
    if(type==="pad"){
      // A pad along the torso, on the chest side (1) or the back side (-1), with posts.
      const [from,to,side]=a,up=p.up,f=p.front.clone().multiplyScalar(side);
      const c=p.hip.clone().addScaledVector(up,(from+to)/2).addScaledVector(f,.15);
      box(frame,pad,0,c.y,c.z,.3,.08,to-from,.02).rotation.x=Math.atan2(-up.y,up.z);
      // Supports sit under the hips and mid-pad, clear of anything hanging from the shoulders.
      for(const end of [from+.08,Math.min(to-.1,.26)]){
        const top=p.hip.clone().addScaledVector(up,end).addScaledVector(f,.19);
        if(top.y>.06){rod(frame,trim,v(0,top.y,top.z),v(0,.06,top.z),.032);box(frame,rubber,0,.03,top.z,.42,.06,.09);}
      }
    }
    if(type==="flat"){
      const [z0,z1,top]=a;
      box(frame,pad,0,top-.04,(z0+z1)/2,.26,.08,z1-z0,.02);
      for(const z of [z0+.12,z1-.12]){rod(frame,trim,v(0,top-.08,z),v(0,.06,z),.034);box(frame,rubber,0,.03,z,.4,.06,.09);}
    }
    if(type==="seat"){const [y,z]=a;seat(frame,y,z);}
    if(type==="rebounder"){
      // A medicine ball rebounder: an open net of cords in a square frame that leans back,
      // on two short front feet and two back legs. z is where the middle of the net
      // stands, y its height, lean its tilt from upright.
      const [z,y=1.2,lean=.18]=a,c=v(0,y,z),up=v(0,Math.cos(lean),Math.sin(lean)),half=.45;
      const at=(x,u)=>c.clone().add(v(x,0,0)).addScaledVector(up,u);
      for(const [a0,b0] of [[[-1,-1],[1,-1]],[[-1,1],[1,1]],[[-1,-1],[-1,1]],[[1,-1],[1,1]]])
        rod(frame,trim,at(a0[0]*half,a0[1]*half),at(b0[0]*half,b0[1]*half),.02);
      for(let i=1;i<8;i++){const f=-half+i*2*half/8;rod(frame,chrome,at(f,-half),at(f,half),.004);rod(frame,chrome,at(-half,f),at(half,f),.004);}
      for(const side of sides){
        const low=at(side*half,-half),top=at(side*half,half);
        rod(frame,trim,low,v(low.x,0,low.z),.02);
        rod(frame,trim,top,v(top.x,0,top.z+.45),.02);
        box(frame,rubber,side*half,.012,low.z+.25,.06,.024,.62,.005);
      }
    }
    if(type==="rail"){
      // A bar across two posts: [z, height, width].
      const [z,h,w=.9]=a;
      for(const side of sides){rod(frame,trim,v(side*w/2,0,z),v(side*w/2,h,z),.025);box(frame,rubber,side*w/2,.015,z,.08,.03,.4,.005);}
      rod(frame,chrome,v(-w/2-.05,h,z),v(w/2+.05,h,z),.016);
    }
    if(type==="wall"){const [z,h=2.4,w=1.8]=a;box(frame,trim,0,h/2,z,w,h,.06,.004);}
    if(type==="pullbar"){
      // A pull-up bar on two uprights: [z, height, width].
      const [z,h=2.3,w=1.3]=a;
      for(const side of sides){rod(frame,trim,v(side*w/2,0,z),v(side*w/2,h+.06,z),.03);box(frame,rubber,side*w/2,.015,z,.1,.03,.9,.005);}
      rod(frame,chrome,v(-w/2,h,z),v(w/2,h,z),.016);
    }
    if(type==="decline"){
      // A decline bench: the pad's top surface runs from the high end [zTop, yTop] down to
      // [zLow, yLow]; beyond the high end a knee roll and a lower ankle roller.
      const [zt,yt,zl,yl,knee=[.55,.86],ankle=[.74,.61]]=a,len=Math.hypot(zt-zl,yt-yl),ang=Math.atan2(yt-yl,zt-zl);
      const p=box(frame,pad,0,(yt+yl)/2-.04*Math.cos(ang),(zt+zl)/2+.04*Math.sin(ang),.3,.08,len,.02);p.rotation.x=-ang;
      for(const [z,y] of [[zt-.12,yt-.04-.12*Math.tan(ang)],[zl+.12,yl-.04+.12*Math.tan(ang)]]){rod(frame,trim,v(0,y,z),v(0,.03,z),.03);box(frame,rubber,0,.015,z,.46,.03,.08,.005);}
      rod(frame,trim,v(0,yt-.04,zt),v(0,knee[1],knee[0]),.025);rod(frame,trim,v(0,knee[1],knee[0]),v(0,ankle[1]-.06,ankle[0]),.025);
      rod(frame,pad,v(-.17,knee[1],knee[0]),v(.17,knee[1],knee[0]),.05);
      rod(frame,pad,v(-.17,ankle[1],ankle[0]),v(.17,ankle[1],ankle[0]),.045);
    }
    if(type==="chains"){
      // A rack with two chains hanging to where they hold the bar: [z, x, top, bottom].
      const [z,x,top,low]=a;
      for(const side of sides){rod(frame,trim,v(side*(x+.25),0,z),v(side*(x+.25),top,z),.03);rod(frame,iron,v(side*x,top,z),v(side*x,low,z),.009);}
      rod(frame,trim,v(-x-.25,top,z),v(x+.25,top,z),.03);
    }
    if(type==="post"){const [x,z,h]=a;rod(frame,trim,v(x,0,z),v(x,h,z),.03);box(frame,rubber,x,.015,z,.1,.03,.4,.005);}
    if(type==="pulley")updates.push(tower(frame,moving,p,...a));
    if(type==="latmachine"){const wide=q=>({bar:at(q.bar,0,.042,0)}),start=wide(p).bar.distanceTo(outlet),apply=pulldown(frame,moving,null);updates.push(q=>{const w=wide(q);apply({...w,stackLift:w.bar.distanceTo(outlet)-start});});}
    if(type==="neckBand"){
      // From a low post behind, between the legs, up in front of the body and round the neck.
      const [y,z]=a,A=v(0,y,z);rod(frame,trim,v(0,0,z),v(0,.7,z),.035);box(frame,rubber,0,.02,z,.4,.04,.4,.005);
      const strands=sides.map(()=>[0,1,2].map(()=>link(moving,accent,.011))),side=sides.map(()=>link(moving,accent,.011)),loop=link(moving,accent,.011);
      updates.push(q=>{const w=x=>v(x,0,0),N=[];strands.forEach((l,i)=>{const s=sides[i];
        const legs=q.limbs[0].knee.clone().lerp(q.limbs[1].knee,.5).sub(q.hip).normalize(),under=q.hip.clone().addScaledVector(legs,.2).add(w(s*.012)),belly=q.hip.clone().addScaledVector(q.up,.02).addScaledVector(q.front,.17).add(w(s*.03));
        const neck=q.shoulder.clone().addScaledVector(q.up,.075).addScaledVector(q.front,.075).add(w(s*.075));
        l[0](A.clone().add(w(s*.02)),under);l[1](under,belly);N.push(neck.clone().addScaledVector(q.front,-.15).addScaledVector(q.up,.015));l[2](belly,neck);side[i](neck,N[i]);});loop(N[0],N[1]);});
    }
    if(type==="lapBand"){
      // Across the hips, held down on each side by a heavy dumbbell.
      const [x,z]=a,parts=[0,1,2].map(()=>link(moving,accent,.016));
      for(const s of sides){const g=group(frame);dumbbell(g)({grip:v(s*x,.085,z),axis:v(0,0,1)});}
      updates.push(q=>{const top=sides.map(s=>q.limbs[s>0?1:0].socket.clone().addScaledVector(q.front,.115).add(v(s*.05,0,0)));
        parts[0](v(-x,.085,z),top[0]);parts[1](top[0],top[1]);parts[2](top[1],v(x,.085,z));});
    }
    if(type==="legBands"){
      const parts=[0,1,2,3].map(()=>link(moving,accent,.012));
      updates.push(q=>{const [l,m]=q.limbs,F=q.front,o=v(.055,0,0);
        for(const [i,j] of [[0,"ankle"],[2,"knee"]])for(const k of [0,1]){const d=(k?-1:1)*(j==="knee"?.075:.055),up=j==="knee"?.09:.06;
          const p=x=>x[j].clone().lerp(j==="knee"?x.socket:x.knee,up/.43).add(v(0,0,d));parts[i+k](p(l).sub(o),p(m).add(o));}});
    }
    if(type==="ankleBand"){
      const [y,z]=a,A=v(0,y,z),parts=[0,1,2].map(()=>link(moving,accent,.011));rod(frame,trim,v(0,0,z),v(0,.7,z),.035);box(frame,rubber,0,.02,z,.4,.04,.4,.005);
      updates.push(q=>{const p=q.limbs.map((l,i)=>{const d=l.ankle.clone().sub(l.knee).normalize();const b=v(0,d.z,-d.y).multiplyScalar(-1);return l.ankle.clone().addScaledVector(d,-.05).addScaledVector(b,.055).add(v(sides[i]*.05,0,0));});
        parts[0](A,p[0]);parts[1](p[0],p[1]);parts[2](p[1],A);});
    }
    if(type==="ghd"){
      const [y,z]=a;
      for(const s of sides){oval(frame,pad,s*.12,y-.13,z+.13,.13,.1,.15);shaft(frame,pad,s*.12,y+.075,z-.4,.2,.045);shaft(frame,pad,s*.12,y-.085,z-.39,.2,.045);rod(frame,trim,v(s*.27,.05,z+.13),v(s*.27,y-.15,z+.13),.03);rod(frame,trim,v(s*.27,.05,z-.56),v(s*.27,y+.1,z-.5),.03);rod(frame,trim,v(s*.27,.05,z+.4),v(s*.27,.05,z-.75),.035);}
      shaft(frame,iron,0,y-.15,z+.13,.56,.022);shaft(frame,iron,0,y+.075,z-.4,.56,.016);shaft(frame,iron,0,y-.085,z-.39,.56,.016);
      box(frame,trim,0,y-.02,z-.585,.5,.34,.03,.01);
      for(const e of [z+.35,z-.7])box(frame,rubber,0,.03,e,.7,.06,.08,.01);
    }
    if(type==="reverseHyper"){
      const [y,z]=a,P=y-.42,Z=z+.2;
      box(frame,pad,0,y-.165,z+.36,.36,.09,.66,.03);
      for(const s of sides){for(const e of [z+.2,z+.66])rod(frame,trim,v(s*.3,.05,e),v(s*.3,y-.2,e),.032);rod(frame,trim,v(s*.3,y-.2,z+.08),v(s*.3,y-.2,z+.7),.03);rod(frame,trim,v(s*.3,.05,z-.1),v(s*.3,.05,z+.95),.035);
        rod(frame,trim,v(s*.3,y-.2,z+.66),v(s*.23,.72,z+.68),.02);rod(frame,rubber,v(s*.23,.72,z+.62),v(s*.23,.84,z+.7),.02);}
      for(const e of [z+.2,z+.6])shaft(frame,iron,0,y-.215,e,.6,.022);
      for(const e of [z-.05,z+.9])box(frame,rubber,0,.03,e,.76,.06,.08,.01);
      const arms=sides.map(()=>link(moving,trim,.022)),cuff=link(moving,pad,.04),plates=sides.map(()=>link(moving,rubber,.14));
      const pivot=v(0,y-.21,z+.06);
      updates.push(q=>{const A=q.limbs[0].ankle.clone().lerp(q.limbs[1].ankle,.5),d=A.clone().sub(q.hip).setX(0).normalize(),n=v(0,d.z,-d.y).multiplyScalar(-1);
        const c=A.clone().addScaledVector(d,-.06).addScaledVector(n,.09);
        cuff(c.clone().setX(-.22),c.clone().setX(.22));sides.forEach((s,i)=>{arms[i](pivot.clone().setX(s*.24),c.clone().setX(s*.24));const w=pivot.clone().lerp(c,.72);plates[i](w.clone().setX(s*.262),w.clone().setX(s*.31));});});
    }
    if(type==="lieSled"){
      const [z,y]=a,car=group(moving),H=p.hip.z;
      box(frame,trim,0,y,z+.09,.75,.6,.05,.015);
      for(const s of sides){rod(frame,iron,v(s*.24,.33,-1.15),v(s*.24,.33,z+.07),.025);rod(frame,trim,v(s*.24,.05,z+.09),v(s*.24,y,z+.11),.035);rod(frame,trim,v(s*.24,.05,-1.1),v(s*.24,.33,-1.1),.035);
        const S=q=>q.shoulder;rod(car,rubber,v(s*.3,.5,-.19),v(s*.3,.64,-.11),.018);rod(car,trim,v(s*.24,.375,-.2),v(s*.3,.5,-.19),.016);const pads=box(moving,pad,0,0,0,.11,.17,.08,.025);updates.push(q=>pads.position.copy(S(q)).addScaledVector(q.up,.105).addScaledVector(q.front,.0).add(v(s*.16,0,0)));}
      for(const e of [z+.09,-1.1])box(frame,rubber,0,.03,e,.7,.06,.1,.01);
      const back=box(car,pad,0,0,0,.36,.07,.95,.025),deck=box(car,trim,0,.375-.0,-.32,.5,.05,.8,.01);
      const c=p.local(.36,-.16);back.position.copy(c.clone().sub(v(0,0,H)));back.rotation.x=Math.atan2(-p.up.y,p.up.z)+Math.PI;deck.position.y=.375;
      updates.push(q=>{car.position.z=q.hip.z;});
    }
    if(type==="tLever"){
      // Two arms run under the pad from a floor hinge to a crossbar with upright handles.
      const [z]=a,arms=sides.map(()=>link(moving,trim,.02)),cross=link(moving,trim,.02),grips=sides.map(()=>link(moving,rubber,.018)),stems=sides.map(()=>link(moving,trim,.014)),nose=link(moving,chrome,.024),plate=link(moving,rubber,.17);
      box(frame,rubber,0,.03,z,.5,.06,.16,.01);
      updates.push(q=>{const c=q.bar.clone().addScaledVector(q.front,.2),P=v(0,.09,z),d=c.clone().sub(P).normalize();
        sides.forEach((s,i)=>{const g=q.limbs[i].grip,X=v(s*.06,0,0);arms[i](P.clone().add(X),c.clone().add(X));grips[i](g.clone().add(v(0,0,-.065)),g.clone().add(v(0,0,.065)));stems[i](g.clone().add(v(0,0,.065)),v(g.x,c.y,c.z));});
        cross(v(-Math.abs(q.limbs[0].grip.x),c.y,c.z),v(Math.abs(q.limbs[1].grip.x),c.y,c.z));
        nose(c,c.clone().addScaledVector(d,.22));plate(c.clone().addScaledVector(d,.07),c.clone().addScaledVector(d,.15));});
    }
    if(type==="straps"){
      // Straps from an overhead beam: [half spacing, height, z, "hands" | "feet" | "leftFoot", "handle" | "ring"].
      const [x,y,z,target,style]=a;
      rod(frame,trim,v(-.75,y+.03,z),v(.75,y+.03,z),.028);
      for(const s of sides){rod(frame,trim,v(s*.75,0,z),v(s*.75,y+.03,z),.032);box(frame,rubber,s*.75,.015,z,.1,.03,.9,.005);}
      for(const i of target==="leftFoot"?[0]:[0,1]){
        const s=sides[i],feet=target!=="hands",line=link(moving,rubber,.009);
        if(style==="ring"){const hoop=group(moving);mesh(hoop,new TorusGeometry(.105,.015,10,32),iron,0,-0,0).rotation.y=Math.PI/2;updates.push(q=>{const g=q.limbs[i].grip;hoop.position.copy(g).add(v(0,.105,0));line(v(s*x,y,z),g.clone().add(v(0,.21,0)));});}
        else{const bar=link(moving,pad,.018),legs=[link(moving,rubber,.007),link(moving,rubber,.007)];
          updates.push(q=>{const l=q.limbs[i],g=feet?l.ankle.clone():l.grip,ax=feet?v(1,0,0):l.axis.clone().normalize(),A=v(s*x,y,z),d=A.clone().sub(g).normalize(),n=g.clone().addScaledVector(d,feet?.2:.16);
            if(feet)g.addScaledVector(d,-.075);const e=[g.clone().addScaledVector(ax,-.07),g.clone().addScaledVector(ax,.07)];
            bar(e[0],e[1]);legs[0](e[0],n);legs[1](e[1],n);line(n,A);});}
      }
    }
    if(type==="towelLoop"){const [x,y]=a,strands=[link(moving,chrome,.018),link(moving,chrome,.018),link(moving,chrome,.02)];updates.push(q=>{const g=q.limbs[0].grip;strands[0](v(x,y+.02,-.02),g);strands[1](v(x,y+.02,.02),g);strands[2](g,g.clone().add(v(0,-.16,0)));});}
    if(type==="climbRope"){
      // The rope runs down past the climber; its marks are 0.25 m apart so the loop joins up.
      const [z]=a,rope=group(moving);rod(frame,trim,v(0,.3,z),v(0,3.05,z),.017);box(frame,trim,0,3.07,z,1.2,.06,.06,.01);
      for(let i=0;i<10;i++)rod(rope,accent,v(0,.55+i*.25,z),v(0,.575+i*.25,z),.0185);
      updates.push(q=>{rope.position.y=-(((q.ball.y)%.25)+.25)%.25;});
    }
    if(type==="handRope"){
      const [y,z]=a,parts=[0,1,2].map(()=>link(moving,trim,.017));box(frame,trim,0,y+.03,z,1.0,.06,.06,.01);
      updates.push(q=>{const [l,m]=q.limbs.map(b=>b.grip.clone().setX(0)).sort((g,k)=>k.y-g.y);parts[0](v(0,y,z),l);parts[1](l,m);parts[2](m,v(0,Math.max(.03,m.y-(.12+.5*Math.max(0,1-q.tilt))),m.z));});
    }
    if(type==="track"){
      // Marks on the floor sliding under someone moving in place, once round per rep.
      const [dist,way]=a,gap=Math.abs(dist)/Math.max(2,Math.ceil(Math.abs(dist)/.42)),marks=group(moving);
      for(let i=-2;i<=2;i++)if(way==="side")box(marks,trim,i*gap,.002,-.42,.03,.004,.22,.001);else for(const s of sides)box(marks,trim,s*.42,.002,i*gap,.22,.004,.03,.001);
      updates.push(q=>{const o=((-q.c*dist)%gap);if(way==="side")marks.position.x=o;else marks.position.z=o;});
    }
    if(type==="trail"){
      const [dist]=a,gap=dist/2,g=group(moving);
      for(let i=-1;i<=1;i++){for(const [x,z,k] of [[-.36,.1,.07],[.4,.3,.09],[-.5,.5,.05],[.3,.62,.04]])oval(g,trim,x,.0,i*gap+z,k*1.4,k*.7,k);}
      updates.push(q=>{g.position.z=(-q.c*dist)%gap;});
    }
    if(type==="farmerBars")for(const i of [0,1]){
      const g=group(moving);rod(g,rubber,v(0,0,-.09),v(0,0,.09),.017);
      for(const e of [-.12,.12])rod(g,trim,v(0,0,e),v(0,-.17,e*1.6),.014);
      rod(g,trim,v(0,-.17,-.68),v(0,-.17,.68),.026);
      for(const e of [-.5,.5]){rod(g,rubber,v(0,-.17,e-.05),v(0,-.17,e+.05),.17);rod(g,accent,v(0,-.17,e-.056),v(0,-.17,e+.056),.03);}
      updates.push(q=>g.position.copy(q.limbs[i].grip));
    }
    if(type==="loadFrame"){
      // A rectangular frame held at the sides, with plates on all four corners.
      const g=group(moving),X=.36;
      for(const s of sides){rod(g,trim,v(s*X,-.06,-.72),v(s*X,-.06,.72),.022);rod(g,rubber,v(s*X,0,-.09),v(s*X,0,.09),.017);for(const e of [-.1,.1])rod(g,trim,v(s*X,0,e),v(s*X,-.06,e),.013);
        for(const e of [-.72,.72]){shaft(g,iron,s*(X+.1),-.06,e,.24,.022);shaft(g,rubber,s*(X+.12),-.06,e,.1,.17);shaft(g,accent,s*(X+.12),-.06,e,.112,.03);}}
      for(const e of [-.72,.72])shaft(g,trim,0,-.06,e,2*X,.022);
      updates.push(q=>g.position.set(0,q.bar.y,q.bar.z));
    }
    if(type==="yoke"){
      const g=group(moving),X=.62,H=1.24;shaft(g,pad,0,0,0,2*X,.045);
      for(const s of sides){rod(g,trim,v(s*X,.12,0),v(s*X,-H,0),.032);rod(g,trim,v(s*X,-H,-.5),v(s*X,-H,.5),.032);rod(g,trim,v(s*X,-.4,0),v(s*X,-H,.4),.018);rod(g,trim,v(s*X,-.4,0),v(s*X,-H,-.4),.018);
        for(const e of [-.42,.42]){shaft(g,rubber,s*(X+.09),-H+.17,e,.1,.17);rod(g,iron,v(s*X,-H+.17,e),v(s*(X+.18),-H+.17,e),.02);}}
      updates.push(q=>g.position.copy(q.shoulder).addScaledVector(q.up,.075).addScaledVector(q.front,-.115));
    }
    if(type==="conansWheel"){
      const [x]=a,bar=link(moving,trim,.03),load=group(moving);rod(frame,trim,v(x,0,.12),v(x,1.3,.12),.05);shaft(frame,rubber,x,.03,.12,.5,.03);box(frame,rubber,x,.02,.12,.6,.04,.6,.01);
      for(const e of [0,.12,.24])shaft(load,rubber,e,0,0,.09,.2);
      updates.push(q=>{const e=q.limbs[0].elbow.clone().lerp(q.limbs[1].elbow,.5).addScaledVector(q.front,.085).add(v(0,.045,0));bar(v(x,1.12,.12),v(.9,e.y,e.z));load.position.set(.62,e.y,e.z);});
    }
    if(type==="sled"){
      // A loaded sled at z, pushed by its posts or dragged on a line from the "waist" or "hands".
      const [z,how,moves]=a,g=group(moves?moving:frame,0,0,z);if(moves)updates.push(q=>{g.position.z=z+q.ball.z;});
      for(const s of sides){box(g,trim,s*.27,.035,0,.05,.07,1.0,.01);rod(g,trim,v(s*.27,.07,0),v(-s*.27,.07,0),.02);}
      box(g,trim,0,.09,0,.56,.03,.5,.005);rod(g,iron,v(0,.1,0),v(0,.55,0),.025);
      for(let i=0;i<4;i++)rod(g,i===3?pad:rubber,v(0,.108+i*.055,0),v(0,.155+i*.055,0),.21);
      if(how==="push")for(const s of sides){rod(g,trim,v(s*.24,.07,-.42),v(s*.24,1.15,-.5),.024);rod(g,trim,v(s*.24,.07,.42),v(s*.24,.62,.46),.024);rod(g,trim,v(s*.24,.45,-.45),v(s*.24,.1,-.05),.016);}
      else{const lines=[0,1].map(()=>link(moving,rubber,.01)),belt=how==="waist"?[0,1,2,3].map(()=>link(moving,rubber,.022)):null,near=z-Math.sign(z)*.5,grips=belt?null:[0,1].map(()=>link(moving,pad,.017));
        updates.push(q=>sides.forEach((s,i)=>{const l=q.limbs[i];
          const from=belt?q.hip.clone().addScaledVector(q.up,.1).addScaledVector(q.front,-.13).add(v(s*.05,0,0)):l.grip;
          lines[i](from,v(s*.2,.09,near+(moves?q.ball.z:0)));
          if(belt){const c=q.hip.clone().addScaledVector(q.up,.1),A=v(s*.165,0,0);belt[i*2](from,c.clone().add(A));belt[i*2+1](c.clone().add(A),c.clone().addScaledVector(q.front,.135).add(v(s*.02,0,0)));}
          else grips[i](l.grip.clone().addScaledVector(l.axis,-.065),l.grip.clone().addScaledVector(l.axis,.065));}));}
    }
    if(type==="skates")for(const i of [0,1]){
      const g=group(moving);for(const e of [-.055,.03,.115,.2])shaft(g,accent,0,-.13,e,.03,.036);box(g,trim,0,-.1,.07,.035,.03,.27,.005);
      updates.push(q=>{const l=q.limbs[i];g.position.copy(l.ankle);g.rotation.set(l.shoe||0,0,0);});
    }
    if(type==="bicycle"){
      const [cy,cz,R]=a,W=.335,rear=cz-.42,front=cz+.62,g=group(frame),C=v(0,cy,cz),S=v(0,.86,cz-.27),H=v(0,.84,cz+.42),crank=group(moving,0,cy,cz),wheels=[rear,front].map(z=>group(moving,0,W,z));
      wheels.forEach(w=>{mesh(w,new TorusGeometry(W-.018,.018,10,40),rubber,0,0,0).rotation.y=Math.PI/2;for(let i=0;i<8;i++){const t=i*Math.PI/4;rod(w,iron,v(0,0,0),v(0,Math.cos(t)*(W-.03),Math.sin(t)*(W-.03)),.003);}shaft(w,iron,0,0,0,.09,.02);});
      for(const [p1,p2] of [[C,S],[C,v(0,.76,cz+.45)],[v(0,.8,cz-.25),v(0,.82,cz+.43)]])rod(g,accent,p1,p2,.018);
      for(const s of sides){rod(g,accent,C.clone().add(v(s*.03,0,0)),v(s*.05,W,rear),.01);rod(g,accent,v(s*.02,.8,cz-.25),v(s*.05,W,rear),.009);rod(g,accent,v(s*.035,.7,cz+.47),v(s*.05,W,front),.012);}
      rod(g,trim,v(0,.68,cz+.47),v(0,1.0,cz+.38),.016);rod(g,trim,v(0,1.0,cz+.38),v(0,1.02,.5),.014);shaft(g,trim,0,1.02,.55,.56,.013);rod(g,trim,v(0,1.02,.5),v(0,1.02,.55),.014);
      rod(g,trim,S,v(0,.925,cz-.29),.014);oval(g,rubber,0,.935,cz-.27,.07,.03,.13);
      shaft(crank,iron,.045,0,0,.012,.085);
      const pedals=sides.map(()=>group(moving));
      for(const s of sides)rod(crank,iron,v(s*.06,0,0),v(s*.07,s*R,0),.011);
      pedals.forEach(p=>box(p,rubber,0,0,0,.09,.02,.07,.004));
      updates.push(q=>{const t=q.c*Math.PI*2;crank.rotation.x=t;wheels.forEach(w=>{w.rotation.x=t*2;});pedals.forEach((p,i)=>{const s=sides[i];p.position.set(s*.12,cy+s*R*Math.cos(t),cz+s*R*Math.sin(t));});});
    }
    if(type==="startLine"){const [z]=a;box(frame,accent,0,.003,z,1.0,.006,.05,.002);}
    if(type==="load"){
      const [kind,R]=a,g=group(moving);
      if(kind==="stone")oval(g,trim,0,0,0,R,R,R);
      else if(kind==="trainer"){shaft(g,iron,0,0,0,.52,.03);for(const x of [-.12,-.04,.04,.12])shaft(g,rubber,x,0,0,.07,R);}
      else if(kind==="keg"){shaft(g,chrome,0,0,0,.36,R*.92);for(const x of [-.18,-.07,.07,.18])shaft(g,chrome,x,0,0,.022,R);for(const s of sides)shaft(g,trim,s*.182,0,0,.012,R*.8);}
      else if(kind==="bag"){oval(g,pad,0,0,0,.28,R,R);for(const x of [-.12,.12])shaft(g,trim,x,0,0,.03,R*.96);}
      else{ // a stack of plates with a tall handle; its spot is the bottom of the stack
        for(let i=0;i<4;i++)rod(g,rubber,v(0,.01+i*.055,0),v(0,.058+i*.055,0),R);rod(g,iron,v(0,.2,0),v(0,.47,0),.02);shaft(g,rubber,0,.47,0,.3,.018);}
      updates.push(q=>g.position.copy(q.ball));
    }
    if(type==="carLift"){
      // A car on a long lever hinged behind; the handles are at its front end.
      const [y]=a,Z=-2.75,g=group(moving,0,.12,Z),X=.36;
      for(const s of sides){rod(g,trim,v(s*.62,0,0),v(s*.62,.06,2.0),.03);rod(g,trim,v(s*.62,.06,2.0),v(s*X,y-.12,2.62),.026);rod(g,rubber,v(s*X,y-.12,2.6),v(s*X,y-.12,2.94),.018);
        rod(g,trim,v(s*.62,0,0),v(-s*.62,0,0),.03);for(const z of [.32,1.55])shaft(g,rubber,s*.52,.2,z,.14,.17);}
      for(const z of [.32,1.55])box(g,trim,0,.05,z,1.3,.03,.26,.005);
      box(g,accent,0,.38,.94,1.0,.3,1.9,.1);box(g,rubber,0,.63,.82,.84,.28,1.0,.12);
      box(frame,rubber,0,.03,Z,1.5,.06,.2,.01);
      const start=p.bar.y;updates.push(q=>{g.rotation.x=-Math.asin(Math.max(0,(q.bar.y-start)/2.85));});
    }
    if(type==="bigBell"){
      const g=group(moving);rod(g,iron,v(0,0,-.14),v(0,0,.14),.032);for(const s of sides){rod(g,rubber,v(0,0,s*.1),v(0,0,s*.13),.07);oval(g,rubber,0,0,s*.2,.125,.125,.1);}
      updates.push(q=>g.position.copy(q.limbs[1].grip));
    }
    if(type==="hammers")for(const i of [0,1]){
      const g=group(moving);rod(g,pad,v(0,0,-.1),v(0,0,.42),.016);box(g,iron,0,0,.44,.07,.17,.07,.01);updates.push(q=>g.position.copy(q.limbs[i].grip));
    }
    if(type==="log"){
      // A log with cut-outs for the hands.
      const g=group(moving);shaft(g,trim,0,0,0,.32,.15);for(const s of sides){shaft(g,trim,s*.61,0,0,.46,.15);shaft(g,iron,s*.27,.13,0,.24,.018);shaft(g,iron,s*.27,-.13,0,.24,.018);rod(g,rubber,v(s*.27,0,-.08),v(s*.27,0,.08),.017);for(const e of [-.08,.08])rod(g,iron,v(s*.27,-.13,e*.3),v(s*.27,.13,e*.3),.008);
        shaft(g,rubber,s*.88,0,0,.07,.17);shaft(g,accent,s*.92,0,0,.02,.03);}
      updates.push(q=>g.position.copy(q.bar));
    }
    if(type==="tire"){
      const [D]=a,H=.28,g=group(moving),t=group(g,0,H/2,-D/2);
      const ring=mesh(t,new TorusGeometry(D/2-.135,.135,14,44),rubber,0,0,0);ring.rotation.x=Math.PI/2;
      for(let i=0;i<20;i++){const w=i*Math.PI/10,b=box(t,rubber,(D/2-.03)*Math.sin(w),0,(D/2-.03)*Math.cos(w),.07,.22,.05,.008);b.rotation.y=w;}
      updates.push(q=>{const w=Math.min(Math.PI,Math.max(0,q.ball.x));g.position.set(0,(1-Math.cos(w))/2*H,q.ball.z);g.rotation.x=w;});
    }
    if(type==="floorTire"){
      const [z,y]=a;const ring=mesh(frame,new TorusGeometry(.33,.13,14,44),rubber,0,y/2,z);ring.rotation.x=Math.PI/2;
    }
    if(type==="sledgehammer"){
      const shaftLine=link(moving,pad,.015),head=group(moving);box(head,iron,0,0,0,.075,.2,.075,.012);
      updates.push(q=>{const g=q.limbs[0].grip,d=q.ball.clone().sub(g).normalize(),e=g.clone().addScaledVector(d,.82);shaftLine(g.clone().addScaledVector(d,-.05),e);head.position.copy(e);
        // The head lies across the handle, in the plane of the swing.
        const n=v(0,d.z,-d.y).normalize();head.quaternion.setFromUnitVectors(v(0,1,0),n);});
    }
    if(type==="battleRopes"){
      const [z]=a,N=14;box(frame,trim,0,.09,z,.34,.18,.12,.02);
      const ropes=[0,1].map(()=>Array.from({length:N},()=>link(moving,rubber,.021)));
      updates.push(q=>ropes.forEach((segs,i)=>{const g=q.limbs[i].grip,E=v(sides[i]*.08,.1,z-.06);
        const at=u=>{const o=g.clone().lerp(E,u),sag=.045+(o.y-.045)*Math.max(0,1-u*1.6)**1.3;o.y=Math.max(.03,sag+Math.sin(u*13-q.c*Math.PI*2+(i?Math.PI/2:-Math.PI/2))*.13*Math.sin(Math.PI*Math.min(1,u*1.05))*(1-u*.6)+.1*Math.sin(Math.PI*u));return o;};
        segs.forEach((s,j)=>s(at(j/N),at((j+1)/N)));}));
    }
    if(type==="heavyBag"){
      const [z,top,R]=a,g=group(moving,0,top,z+R);rod(g,rubber,v(0,-1.75,0),v(0,-.75,0),R);rod(g,accent,v(0,-.86,0),v(0,-.83,0),R+.002);for(const s of sides)rod(g,iron,v(0,0,0),v(s*R*.8,-.75,0),.007);
      rod(frame,trim,v(-.85,top+.03,z+R),v(.85,top+.03,z+R),.035);for(const s of sides){rod(frame,trim,v(s*.85,0,z+R),v(s*.85,top+.03,z+R),.035);box(frame,rubber,s*.85,.02,z+R,.12,.04,.9,.005);}
      updates.push(q=>{g.rotation.x=-q.ball.x;});
    }
    if(type==="mat"){const [z,len]=a;box(frame,pad,0,.006,z,.6,.012,len,.004);}
    if(type==="stand"){
      // An open platform to load onto: [z, height].
      const [z,y]=a;box(frame,pad,0,y-.03,z,.8,.06,.46,.01);
      for(const s of sides)for(const e of [-.2,.2])rod(frame,trim,v(s*.36,0,z+e),v(s*.36,y-.05,z+e),.025);
    }
    if(type==="headPlate"||type==="headWeight"){
      // The head tips by q.head; hU points to its crown, hF out of its face.
      const face=q=>{const w=-(q.head||0),U=q.up,F=q.front,hU=U.clone().multiplyScalar(Math.cos(w)).addScaledVector(F,Math.sin(w)),hF=F.clone().multiplyScalar(Math.cos(w)).addScaledVector(U,-Math.sin(w));return {hU,hF,c:q.hip.clone().addScaledVector(U,.557).addScaledVector(hU,.21)};};
      if(type==="headPlate"){const disc=link(moving,rubber,.15),hub=link(moving,accent,.03);updates.push(q=>{const {hF}=face(q);disc(q.bar.clone().addScaledVector(hF,-.016),q.bar.clone().addScaledVector(hF,.016));hub(q.bar.clone().addScaledVector(hF,-.02),q.bar.clone().addScaledVector(hF,.02));});}
      else{const straps=[0,1].map(()=>link(moving,trim,.012)),crown=link(moving,trim,.012),chain=link(moving,iron,.007),plate=link(moving,rubber,.13);
        updates.push(q=>{const {hU,hF,c}=face(q),S=sides.map(s=>c.clone().addScaledVector(hU,.05).add(v(s*.105,0,0))),J=c.clone().addScaledVector(hF,.13).add(v(0,-.12,0)),W=v(0,J.y-.24,J.z);
          straps.forEach((l,i)=>l(S[i],J));crown(S[0].clone().addScaledVector(hU,.075),S[1].clone().addScaledVector(hU,.075));chain(J,W);plate(W.clone().add(v(0,-.13,-.03)),W.clone().add(v(0,-.13,.03)));});}
    }
    if(type==="handChains")for(const i of [0,1]){
      const grip=link(moving,pad,.018),yoke=[link(moving,rubber,.008),link(moving,rubber,.008)],g=group(moving),N=36;
      for(let j=0;j<N;j++){const t=mesh(g,new TorusGeometry(.021,.006,6,12),iron,0,-.02-j*.036,0);t.rotation.y=j%2?Math.PI/2:0;t.scale.y=1.25;}
      const pile=group(moving);for(let j=0;j<9;j++){const t=mesh(pile,new TorusGeometry(.021,.006,6,12),iron,.045*Math.cos(j*2.4)*(j/6),.01+(j%3)*.008,.045*Math.sin(j*2.4)*(j/6));t.rotation.x=Math.PI/2;}
      updates.push(q=>{const l=q.limbs[i],a=l.axis.clone().normalize(),n=l.grip.clone().add(v(0,-.1,0)),e=[l.grip.clone().addScaledVector(a,-.06),l.grip.clone().addScaledVector(a,.06)];grip(e[0],e[1]);yoke[0](e[0],n);yoke[1](e[1],n);
        g.position.copy(n);g.children.forEach((t,j)=>{t.visible=n.y-.02-j*.036>.02;});pile.position.set(n.x,0,n.z);const k=1+Math.max(0,1.1-n.y)*.9;pile.scale.set(k,k,k);});
    }
    if(type==="footRoll"){const [z]=a;shaft(frame,pad,0,.205,z+.07,.5,.045);for(const s of sides)rod(frame,trim,v(s*.27,0,z+.07),v(s*.27,.22,z+.07),.018);box(frame,rubber,0,.01,z+.07,.62,.02,.2,.004);}
    if(type==="shoulderBands"){const [x,y,z]=a;for(const s of sides){const l=link(moving,accent,.011),g=link(moving,pad,.017),i=s>0?1:0;updates.push(q=>{const m=q.limbs[i];l(v(s*x,y,z),m.grip);g(m.grip.clone().addScaledVector(m.axis,-.06),m.grip.clone().addScaledVector(m.axis,.06));});}}
    if(type==="heelTowels")for(const i of [0,1]){const t=box(moving,accent,0,0,0,.17,.012,.24,.003);updates.push(q=>t.position.set(q.limbs[i].ankle.x,.006,q.limbs[i].ankle.z+.0));}
    if(type==="partnerHand"){
      // A partner's hand on the heel and the forearm behind it.
      const palm=oval(moving,trim,0,0,0,.05,.03,.06),arm=link(moving,trim,.034),cuff=link(moving,rubber,.038);
      updates.push(q=>{const l=q.limbs[1],d=l.ankle.clone().sub(l.knee).normalize(),n=v(0,-d.z,d.y);if(n.y<0&&d.y<.2)n.negate();const c=l.ankle.clone().addScaledVector(d,-.03).addScaledVector(v(0,-d.z,d.y),.085);palm.position.copy(c);
        const E=v(.34,.92,-1.05),w=E.clone().sub(c).normalize();arm(c.clone().addScaledVector(w,.02),c.clone().addScaledVector(w,.3));cuff(c.clone().addScaledVector(w,.09),c.clone().addScaledVector(w,.12));});
    }
    if(type==="balanceBoard"){const [T]=a,g=group(moving,0,T-.02,0);box(g,accent,0,0,0,.72,.03,.27,.012);const roll=group(moving);rod(roll,trim,v(0,.065,-.2),v(0,.065,.2),.065);updates.push(q=>{g.rotation.z=q.ball.x;roll.position.x=q.ball.x*.35;});}
    if(type==="donkey"){
      const [B]=a;box(frame,pad,0,B/2,.24,.6,B,.22,.01);
      for(const s of sides){rod(frame,trim,v(s*.36,0,-.95),v(s*.36,1.12,-.95),.032);rod(frame,trim,v(s*.36,.03,-1.0),v(s*.36,.03,.95),.032);rod(frame,trim,v(s*.36,.03,.72),v(s*.36,.8,.72),.028);rod(frame,rubber,v(s*.36,.82,.72),v(s*.16,.82,.66),.018);}
      shaft(frame,trim,0,1.12,-.95,.72,.028);for(const z of [-1.0,.95])box(frame,rubber,0,.025,z,.85,.05,.08,.01);
      const cushion=group(moving);box(cushion,pad,0,0,0,.36,.09,.2,.03);const lever=[0,1].map(()=>link(moving,trim,.022)),stack=[0,1].map(()=>link(moving,rubber,.13));
      updates.push(q=>{const c=q.hip.clone().addScaledVector(q.up,.06).addScaledVector(q.front,-.185);cushion.position.copy(c);cushion.rotation.x=-q.tilt-Math.PI/2+Math.PI;
        sides.forEach((s,i)=>{const e=v(s*.2,c.y+.03,c.z),P=v(s*.3,1.12,-.95),d=e.clone().sub(P).normalize();lever[i](P,e);const m=P.clone().addScaledVector(d,.42);stack[i](m.clone().add(v(s*.03,.0,0)),m.clone().add(v(s*.1,.0,0)));});});
    }
    if(type==="hangBand"){const [y,z]=a,top=link(moving,accent,.013),tail=link(moving,accent,.013);box(frame,trim,0,y+.03,z,.9,.06,.06,.01);updates.push(q=>{const g=v(0,q.bar.y,q.bar.z);top(v(0,y,z),g);tail(g,g.clone().add(v(0,-.22,0)));});}
    if(type==="dipBelt"){
      const [len]=a,belt=[0,1,2,3].map(()=>link(moving,rubber,.024)),chain=[0,1].map(()=>link(moving,iron,.007)),line=link(moving,iron,.009),plates=link(moving,rubber,.15);
      updates.push(q=>{const c=q.hip.clone().addScaledVector(q.up,.09),J=q.hip.clone().addScaledVector(q.front,.17).add(v(0,-.12,0)),W=J.clone().add(v(0,-len,0));
        sides.forEach((s,i)=>{const A=c.clone().add(v(s*.165,0,0)),f=c.clone().addScaledVector(q.front,.12).add(v(s*.09,-.02,0));belt[i*2](c.clone().addScaledVector(q.front,-.135),A);belt[i*2+1](A,f);chain[i](f,J);});line(J,W);plates(W.clone().add(v(0,0,-.05)),W.clone().add(v(0,0,.05)));});
    }
    if(type==="wristRoller"){
      const bar=link(moving,pad,.02),rope=link(moving,rubber,.007),wound=link(moving,rubber,.027),plate=link(moving,rubber,.13),hub=link(moving,accent,.03);
      updates.push(q=>{const c=q.bar,W=v(0,Math.min(c.y-.2,q.ball.y),c.z);bar(c.clone().add(v(-.24,0,0)),c.clone().add(v(.24,0,0)));wound(c.clone().add(v(-.03,0,0)),c.clone().add(v(.03,0,0)));rope(c,W);plate(W.clone().add(v(0,0,-.022)),W.clone().add(v(0,0,.022)));hub(W.clone().add(v(0,0,-.027)),W.clone().add(v(0,0,.027)));});
    }
    if(type==="gymball"){const [x,y,z,R]=a;oval(frame,trim,x,y,z,R,R,R);}
    if(type==="bosu"){const [z]=a;shaft(frame,rubber,0,.03,z,.06,.29).rotation.set(0,0,0);oval(frame,trim,0,.05,z,.27,.17,.27);}
    if(type==="footplate"){const [z,x]=a;for(const s of sides)box(frame,trim,s*x*.65,.29,z,.14,.05,.32,.01).rotation.x=-.85;rod(frame,trim,v(0,0,z+.02),v(0,.26,z+.02),.03);box(frame,rubber,0,.02,z+.02,.5,.04,.12,.005);}
    if(type==="rollbar"){const [z,y]=a;shaft(frame,chrome,0,y,z,.4,.02);for(const s of sides){shaft(frame,rubber,s*.225,y,z,.05,y);shaft(frame,accent,s*.253,y,z,.006,.03);}}
    if(type==="line"){const [x,z]=a;box(frame,accent,x,.003,z,.05,.006,.7,.002);}
    if(type==="block"){const [x,z,h,w=.6,d=.5]=a;box(frame,pad,x,h/2,z,w,h,d,.02);}
    if(type==="cone"){const [x,z]=a;mesh(frame,new ConeGeometry(.085,.3,24),accent,x,.15,z);box(frame,accent,x,.01,z,.2,.02,.2,.005);}
    if(type==="hurdle"){
      const [x,z,h=.45]=a;
      for(const side of sides){rod(frame,trim,v(x+side*.4,0,z),v(x+side*.4,h,z),.012);box(frame,rubber,x+side*.4,.015,z,.05,.03,.3,.005);}
      rod(frame,accent,v(x-.4,h,z),v(x+.4,h,z),.02);
    }
    if(type==="benchX"){
      // A flat bench lying across the athlete's path.
      const [z,top]=a;
      box(frame,pad,0,top-.04,z,1.2,.08,.3,.02);
      for(const side of sides){rod(frame,trim,v(side*.45,top-.08,z),v(side*.45,.06,z),.034);box(frame,rubber,side*.45,.03,z,.09,.06,.4);}
    }
    if(type==="incline"){
      // Free-standing incline pad: top end at (topY, topZ), falling away at angle.
      const [topY,topZ,angle,len]=a,d=v(0,-Math.sin(angle),Math.cos(angle));
      const c=v(0,topY,topZ).addScaledVector(d,len/2).add(v(0,-.04*Math.cos(angle),-.04*Math.sin(angle)));
      box(frame,pad,0,c.y,c.z,.3,.08,len,.02).rotation.x=angle;
      for(const t of [.15,len-.1]){const q=v(0,topY,topZ).addScaledVector(d,t);rod(frame,trim,v(0,q.y-.08,q.z),v(0,.06,q.z),.032);box(frame,rubber,0,.03,q.z,.42,.06,.09);}
    }
  }
}

function machine(frame,moving,updates,r,p){
  const {motion:m,has:h}=r;
  const rail=(a,b)=>rod(frame,trim,a,b,.037);
  const foot=(x,z)=>box(frame,rubber,x,.035,z,.115,.068,.89);
  if(m==="deck"||m==="machinePress"||m==="preacher"){
    const deck=m==="deck",curl=m==="preacher";
    const z=curl?.26:-.28;
    const height=curl?.885:deck?1.704:h("overhead")?1.134:1.54;
    box(frame,trim,0,height/2,z,.098,height,.105);
    shaft(frame,iron,0,height,z,.921,.035);
    for(const s of sides){
      const i=s<0?0:1;
      const pivot=v(s*.443,height,z);
      const arm=link(moving,trim,.023);
      const handle=group(moving);
      if(deck)rod(handle,rubber,v(0,-.104,0),v(0,.104,0),.017);
      else shaft(handle,rubber,0,0,0,.223,.017);
      updates.push(q=>{
        const point=q.limbs[i].grip;
        handle.position.copy(point);
        arm(pivot,at(point,deck?0:s*.098,deck?.102:0,0));
      });
    }
  }
  if(m==="legs"){
    const leg=group(moving);
    const x=h("single")?.119:0;
    shaft(leg,pad,x,0,0,h("single")?.191:.48,.057);
    const knee=p.limbs[1].knee;
    const pivot=v(.329,knee.y,knee.z);
    shaft(leg,iron,.273,0,0,.149,.016);
    rail(v(.329,0,.19),pivot);
    foot(.329,.25);
    const arm=link(moving,trim,.026);
    updates.push(q=>{
      const shin=q.limbs[1].ankle.clone().sub(knee).normalize();
      const dir=h("ham")?-1:1;
      const point=at(knee,0,.346*shin.y+.089*shin.z*dir,.346*shin.z-.089*shin.y*dir);
      point.x=0;
      leg.position.copy(point);arm(pivot,at(point,.329,0,0));
    });
  }
  if(m==="sled"||m==="hack"){
    const sled=m==="sled";
    const cart=group(moving);
    const plate=box(sled?cart:frame,trim,0,sled?0:.065,sled?0:.224,.633,.064,.47);
    plate.rotation.x=sled?-.785:-.43;
    if(!sled){
      box(cart,pad,0,.128,-.296,.39,.91,.083).rotation.x=-.76;
      for(const s of sides)box(cart,pad,.155*s,.51,-.35,.125,.114,.29).rotation.x=-.76;
    }
    for(const s of sides){
      const x=.375*s;
      const bottom=sled?v(x,.065,-.436):v(x,.065,.091);
      const top=sled?v(x,1.55,1.049):v(x,1.39,-1.234);
      rail(bottom,top);rail(top,v(x,.046,top.z));foot(x,top.z);foot(x,bottom.z);
      shaft(cart,chrome,s*.379,0,0,.573,.025);
      shaft(cart,rubber,s*.475,0,0,.095,.192);
      shaft(cart,accent,s*.539,0,0,.028,.042);
    }
    updates.push(q=>{
      const ankle=q.limbs[1].ankle;
      if(sled){const d=h("calf")?.061*q.t:0;cart.position.set(0,ankle.y+.015+d,ankle.z+.153+d);}
      else cart.position.copy(q.hip);
    });
  }
  if(m==="calf"){
    const seated=h("seated");
    const lift=group(moving);
    const z=seated?.412:.228;
    for(const s of sides){
      foot(s*.344,z);
      rail(v(.344*s,.037,z),v(.344*s,seated?.965:1.895,z));
      box(lift,pad,s*.158,0,0,.154,.104,.264);
      shaft(lift,iron,s*.328,0,0,.36,.026);
      if(!seated){rod(lift,trim,v(s*.344,0,0),v(s*.344,0,.228),.026);rod(lift,trim,v(s*.29,0,.228),v(s*.29,-.384,.228),.018);}
      shaft(lift,rubber,s*.448,0,0,.077,.16);
    }
    updates.push(q=>lift.position.set(0,seated?q.limbs[0].knee.y+.123:q.shoulder.y+.109,seated?z:0));
  }
  if(m==="bike"&&!h("recline")){
    const pivot=v(0,.23,.164);
    shaft(frame,trim,0,.25,.272,.157,.23);
    shaft(frame,rubber,0,.25,.272,.181,.165);
    rail(pivot,v(0,.766,-.137));rail(pivot,v(0,1.12,.546));
    box(frame,pad,0,.749,-.137,.232,.071,.276,.032);
    if(!h("fan"))shaft(frame,pad,0,1.12,.546,.683,.021);
    for(const s of sides){
      rail(pivot,v(0,.046,.164+.337*s));
      box(frame,rubber,0,.038,.164+.337*s,.5,.074,.121);
      const pedal=box(moving,rubber,0,0,0,.122,.03,.138);
      const crank=link(moving,chrome,.016);
      updates.push(q=>{
        const ankle=q.limbs[s<0?0:1].ankle;
        pedal.position.copy(at(ankle,0,-.102,.051));
        crank(at(pivot,.101*s,-.015,.051),at(pedal.position,-.055*s,0,0));
      });
    }
  }
  if(m==="run"||m==="stairs"){
    const treadmill=m==="run";
    if(treadmill)box(frame,rubber,0,.009,0,.721,.018,1.65);
    for(const s of sides){
      const x=.387*s;
      rail(v(x,.032,.586),v(x,1.364,.802));
      rail(v(x,1.095,.75),v(x,1.095,.336));
      if(treadmill)box(frame,trim,x,.019,0,.049,.038,1.689);
      else{
        foot(x,.346);
        const step=box(moving,pad,0,0,0,.234,.044,.296);
        const stem=link(moving,trim,.032);
        updates.push(q=>{
          const ankle=q.limbs[s<0?0:1].ankle;
          step.position.copy(at(ankle,0,-.109,.069));
          stem(v(x,.044,.584),step.position);
        });
      }
    }
    shaft(frame,iron,0,1.364,.802,.806,.024);
    box(frame,pad,0,1.377,.795,.409,.232,.063).rotation.x=.4;
  }
  if(m==="rope"){
    const segments=Array.from({length:32},()=>link(moving,trim,.0045));
    updates.push(q=>{
      const a=q.c*2*Math.PI;
      const [left,right]=q.limbs;
      let last=left.grip;
      segments.forEach((line,i)=>{
        const f=(i+1)/segments.length;
        const next=left.grip.clone().lerp(right.grip,f);
        const radius=1.015*Math.sin(Math.PI*f);
        next.y+=radius*Math.cos(a);
        next.z+=radius*Math.sin(a);
        line(last,next);last=next;
      });
    });
  }
}
