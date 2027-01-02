import { group, oval, form, patch, box, rod, material, orient } from "./shapes.js";
import { Color, Quaternion } from "three";
import { v, sides, lengths } from "./poses.js";

const porcelain=material(0xc3c8d5), light=material(0xd6dbe4), shadow=material(0x919aad);
const shorts=material(0x252940), seam=material(0x454c6b), sole=material(0xf9f9ff);
const ink=material(0x1c2034), hair=material(0x343950), violet=material(0x6547ff);
const highlight=material(0x8571ff);
// The working muscle. It has its own material so the exercise pictures can make it stand out (scripts/make_pictures.py).
export const working=material(0x6547ff);
const COLD=new Color(0xc3c8d5),WARM=new Color(0x7a62ff),CLOTH=new Color(0x252940);

// During a stretch the muscle being stretched fades from grey to violet. `paint` picks the material for one
// muscle on one side: the fading one, the usual violet for exercises, or plain skin.
function painter(id,glow){
  const parts=glow?.parts||[];
  return (part,s,base,also=part)=>glow?(parts.includes(also)&&(!glow.side||glow.side===s)?glow.mat:base):id===part?working:base;
}

function head(parent,female) {
  const g=group(parent,0,.557,0);
  form(g,porcelain,[[.053,.068,.062],[.117,.058,.056],[.169,.049,.05]]);
  form(g,light,[
    [.105,.022,.035,0,.055],[.115,.048,.058,0,.04],[.144,.073,.083,0,.019],
    [.196,.085,.093,0,.012],[.236,.084,.097,0,.009],[.283,.073,.084],[.318,.025,.041],
  ]);
  for(const s of sides) {
    oval(g,porcelain,.083*s,.184,0,.014,.025,.017);
    oval(g,shadow,.089*s,.188,.003,.009,.015,.009);
    oval(g,hair,.034*s,.207,.099,.019,.003,.004).rotation.z=.11*s;
    oval(g,shadow,.034*s,.195,.099,.011,.003,.004);
    oval(g,hair,.075*s,.245,-.018,.016,.047,.062);
  }
  oval(g,porcelain,0,.178,.106,.015,.03,.015).rotation.x=-.32;
  oval(g,shadow,0,.148,.105,.018,.002,.002);
  oval(g,hair,0,.261,-.018,.094,.074,.113);
  oval(g,hair,0,.217,-.061,.084,.057,.049);
  oval(g,hair,-.007,.285,.054,.078,.043,.063).rotation.z=.2;
  if(female) {
    g.bun=oval(g,hair,0,.313,-.087,.06,.06,.059);
    oval(g,ink,0,.281,-.077,.053,.022,.046).rotation.x=-.64;
  }
  return g;
}

const TORSO=[
    [-.018,.122,.092],[.067,.142,.098],[.18,.118,.086,0,.006],[.257,.13,.099],
    [.343,.161,.118],[.433,.184,.119],[.509,.194,.104],[.551,.198,.085],
    [.579,.163,.074],[.611,.092,.059],[.634,.053,.047],
  ];
function trunk(parent,id,female,paint,glow) {
  const g=group(parent);
  const lit=(part,s)=>glow?.parts.includes(part)&&(!glow.side||glow.side===s);
  const width=female?.898:1;
  // The chest and head twist at the waist (turn); the hips stay square to the legs.
  const upper=group(g);
  const core=group(upper);
  core.scale.x=width;
  const torso=form(core,porcelain,TORSO);
  // Sculpt the abdominal lines into the continuous surface of the torso.
  const vertices=torso.geometry.attributes.position;
  for(let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i), y=vertices.getY(i), z=vertices.getZ(i);
    const bell=(d,r)=>Math.exp(-((d/r)**2));
    if(z>0) {
      const abs=bell(y-.284,.108)*bell(x,.089);
      const ribs=.004*(1+Math.cos((y-.29)*96));
      vertices.setZ(i,z+abs*(.009+ribs-.009*bell(x,.012)));
    }
  }
  torso.geometry.computeVertexNormals();
  const pecs=[];
  for(const s of sides) {
    if(id==="Abs"||lit("Abs",s)) for(let i=0;i<3;i++) oval(core,glow?glow.mat:working,s*.042,.211+i*.058,.09+i*.012,.039,.035,.021);
    if(id==="Lower back"||lit("Lower back",s))oval(core,glow?glow.mat:working,s*.048,.215,-.081,.04,.103,.022);
    if(lit("Upper back",s)){oval(core,glow.mat,s*.05,.42,-.094,.043,.1,.03).rotation.z=s*.12;oval(core,glow.mat,s*.088,.47,-.093,.04,.07,.026).rotation.z=s*.6;}
    if(lit("Obliques",s)){oval(core,glow.mat,s*.108,.2,.028,.033,.082,.062).rotation.z=-s*.08;oval(core,glow.mat,s*.126,.31,.02,.032,.07,.07).rotation.z=-s*.2;}
    if(id==="Neck"||lit("Neck",s)){const m=glow?glow.mat:working;oval(core,m,s*.047,.628,-.004,.023,.075,.036).rotation.z=s*.32;oval(core,m,s*.088,.585,-.012,.024,.062,.045).rotation.z=s*1.08;}
    oval(core,paint("Traps",s,porcelain),s*.104,.565,-.008,.053,.112,.066).rotation.z=1.1*s;
    if(!female) {
      // One broad, flat muscle from the breastbone out to the shoulder.
      pecs.push(patch(core,paint("bench",s,light,"Chest"),TORSO,[Math.PI/2-s*.61,.466],[s*-.6,.083],{lift:.026,tilt:.022}));
      oval(core,porcelain,s*.058,.495,-.087,.065,.11,.028).rotation.z=-s*.23;
      oval(core,porcelain,s*.037,.313,-.097,.035,.105,.022);
    }
    if(!female || id==="lat" || lit("Lats",s)) {
      const lat=oval(core,paint("lat",s,porcelain,"Lats"),s*.115,.379,-.063,.066,.147,.053);
      lat.rotation.z=-s*.36; lat.rotation.y=-s*.42;
    }
  }
  if(female) {
    // Her top changes color, never the skin under it.
    const fabric=glow?.parts.includes("Chest")?glow.cloth:id==="bench"?working:shorts;
    form(core,fabric,[[.34,.164,.121],[.376,.185,.131,0,.004],[.441,.205,.149,0,.017],[.511,.204,.133,0,.016],[.536,.2,.11,0,.009]]);
    form(core,seam,[[.337,.164,.122],[.355,.176,.128,0,.002]]);
    for(const s of sides) {
      const strap=group(core,s*.109,.531,0);
      form(strap,fabric,[[-.027,.033,.122,0,.009],[.01,.03,.11,0,.006],[.061,.027,.079],[.079,.025,.05],[.085,.02,.029]]);
    }
  }
  const hips=group(g);
  // A touch wider and deeper than the torso it covers, so a twisting waist never pokes through.
  hips.scale.set((female?1.08:1)*1.03,1,1.05);
  form(hips,shorts,[[-.084,.106,.062],[-.041,.149,.109],[.025,.15,.111],[.089,.14,.102],[.117,.131,.095]]);
  form(hips,seam,[[.093,.142,.103],[.119,.134,.098]]);
  const glutes=[],top=head(upper,female);
  for(const s of sides){
    glutes.push(oval(hips,paint("hip",s,shorts,"Glutes"),s*.068,-.004,-.044,.083,.098,.088));
    if(id==="Abductors")oval(hips,working,s*.118,.03,-.012,.052,.078,.07);
    if(lit("Hip flexors",s))oval(hips,glow.mat,s*.074,.012,.077,.05,.082,.042).rotation.z=s*.24;
  }
  // Bend the trunk smoothly in local coordinates, keeping the neck and pelvis joined.
  let rest;
  function arch(depth){
    rest??=[torso,...pecs].map(m=>[m.geometry,m.geometry.attributes.position.array.slice()]);
    for(const [geometry,start] of rest){
      const p=geometry.attributes.position;
      for(let i=0;i<p.count;i++)p.setZ(i,start[3*i+2]-depth*Math.sin(Math.PI*Math.max(0,p.getY(i))/.634)**2);
      p.needsUpdate=true;
      geometry.computeVertexNormals();
    }
  }
  // Lying on the back presses the seat flat (and her top and bun), so the shoulder blades touch down too.
  const sit=k=>{
    glutes.forEach(m=>{m.position.z=-.044+.014*k;});
    if(female){core.scale.z=1-.065*k;top.bun.position.z=-.087+.024*k;}
  };
  return {g,upper,hips,arch,sit,head:top};
}

function leg(parent,id,s,female,paint,glow) {
  const upper=group(parent),lower=group(parent);
  const skin=paint("squat",s,porcelain,"Quads"),inner=id==="Adductors"||glow?.parts.includes("Inner thighs")&&(!glow.side||glow.side===s);
  const L=lengths.thigh;
  form(upper,porcelain,[[-.036,.034,.036],[.009,.057,.059],[.088,.065,.074],[.227,.086,.098],[.323,.086,.095],[L,.068,.07]]);
  if(paint("Hamstrings",s,null))oval(upper,paint("Hamstrings",s),0,.165,-.066,.061,.119,.042);
  oval(upper,skin,0,.173,.046,.068,.148,.053);
  oval(upper,skin,s*.038,.18,.017,.044,.145,.07);
  if(inner)oval(upper,glow?glow.mat:working,-s*.05,.2,.004,.046,.128,.066);
  oval(upper,id==="squat"?highlight:light,-s*.024,.102,.042,.038,.069,.034);
  oval(upper,porcelain,0,0,.016,.05,.06,.043);
  const hem=female?.295:.254;
  form(upper,shorts,[[hem,.093,.111],[hem+.081,.095,.108],[L,.074,.082],[L+.04,.04,.041]]);
  form(upper,seam,[[hem,.094,.112],[hem+.012,.094,.112]]);
  form(lower,porcelain,[[-.018,.036,.033],[.055,.035,.032],[.141,.041,.042],[.256,.061,.068,0,-.012],[.325,.061,.067,0,-.01],[.411,.052,.052],[.445,.041,.039]]);
  oval(lower,paint("Calves",s,light),-s*.02,.265,-.043,.042,.098,.038);
  form(lower,light,[[-.016,.038,.04],[.068,.039,.037],[.133,.046,.048]]);
  form(lower,shorts,[[.101,.044,.045],[.111,.045,.046]]);
  form(lower,violet,[[.116,.046,.047],[.124,.046,.048]]);
  const anklePivot=group(parent),shoe=group(anklePivot,0,-.087);
  shoe.rotation.y=s*(id==="squat"?.3:.13);
  box(shoe,sole,0,.018,.061,.111,.036,.281,.017);
  box(shoe,ink,0,.012,.062,.11,.023,.274,.011);
  box(shoe,light,0,.029,.062,.115,.028,.281,.014);
  box(shoe,shorts,0,.065,.056,.109,.076,.268,.032);
  oval(shoe,shorts,0,.086,.011,.052,.044,.086);
  for(let i=0;i<4;i++) rod(shoe,sole,v(-.031,.123-i*.006,.035+i*.018),v(.031,.123-i*.006,.04+i*.018),.0038);
  for(const side of sides) rod(shoe,violet,v(side*.053,.053,-.02),v(side*.055,.084,.065),.006);
  return ({socket,knee,ankle,shoe:pitch=0,yaw=0,roll=0,lying})=>{
    // yaw turns the whole athlete about the vertical (keyed motions that turn around).
    const up=v(0,1,0),forward=v(s*.15,0,1).applyAxisAngle(up,yaw);
    // Keep the thigh facing forward even in deep flexion.
    orient(upper,knee,socket,v(1,0,-s*.15).applyAxisAngle(up,yaw).cross(socket.clone().sub(knee)));
    orient(lower,ankle,knee,forward);
    anklePivot.position.copy(ankle);
    // roll tips the shoe onto its side, for a body lying on its side.
    anklePivot.rotation.set(pitch,yaw,roll,lying?"ZXY":"YXZ");
  };
}

// Which way each half of the arm faces (the biceps side). It follows the bend of the elbow, but a straight arm has
// no bend to follow and used to spin at random. So as the arm straightens, it eases over to the side the elbow
// would fold toward: known when the pose names an elbow direction, otherwise worked out from how arms hang.
const flat=(d,y)=>d.clone().addScaledVector(y,-d.dot(y));
const ease=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t);};
export function armFacing({s,shoulder,elbow,grip,fold},curl,{up=UP,front=FRONT}={}) {
  const upperY=shoulder.clone().sub(elbow).normalize(),bend=grip.clone().sub(elbow).normalize();
  let hint=fold;
  if(!hint){
    // Swing a relaxed arm (down, a little forward and out) to where this arm points, and see where its biceps lands.
    const side=up.clone().cross(front),from=up.clone().multiplyScalar(-.8).addScaledVector(front,.5).addScaledVector(side,s*.35).normalize();
    hint=flat(front,from).normalize().applyQuaternion(new Quaternion().setFromUnitVectors(from,grip.clone().sub(shoulder).normalize()));
  }
  const blend=(want,y)=>{
    const across=flat(want,y),amount=across.length(),w=ease((amount-.02)/.1),rest=flat(hint,y);
    if(w===1||rest.length()<.05)return want;
    return rest.normalize().multiplyScalar(1-w).addScaledVector(across,w/Math.max(amount,1e-6));
  };
  return {upper:curl?v(.09*s,0,1):blend(bend,upperY),lower:blend(upperY,bend)};
}

function arm(parent,id,s,female,paint,glow) {
  const upper=group(parent),lower=group(parent),hand=group(parent);
  const bulk=female?.84:1;
  upper.scale.set(bulk,1,bulk); lower.scale.set(bulk,1,bulk);
  form(upper,porcelain,[[-.033,.026,.027],[.006,.041,.047],[.078,.05,.053],[.182,.059,.063],[.254,.062,.065],[.318,.06,.062]]);
  oval(upper,paint("Triceps",s,porcelain),0,.154,-.029,.058,.121,.049);
  oval(upper,paint("curl",s,light,"Biceps"),0,.144,.04,.051,.115,.045);
  oval(upper,paint("Shoulders",s,light),0,.297,.001,.071,.096,.078);
  if(glow?.parts.includes("Front shoulders")&&(!glow.side||glow.side===s))oval(upper,glow.mat,0,.285,.034,.056,.082,.056);
  form(lower,porcelain,[[.025,.031,.03],[.082,.03,.029],[.154,.039,.039],[.24,.055,.051],[.296,.049,.048],[.347,.041,.04],[.369,.023,.021]]);
  oval(lower,paint("Forearms",s,light),s*.019,.217,.022,.029,.093,.027);
  if(glow?.parts.includes("Forearms")&&(!glow.side||glow.side===s))oval(lower,glow.mat,-s*.012,.21,-.012,.044,.105,.044);
  form(lower,ink,[[.073,.034,.034],[.099,.035,.034]]);
  // Fingers wrap around the same grip axis as the bar.
  oval(hand,porcelain,0,-.023,0,.046,.036,.03);
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*.02;
    oval(hand,light,x,.008,-.016,.011,.029,.016);
    oval(hand,porcelain,x,.027,.003,.011,.013,.024);
  }
  oval(hand,porcelain,-s*.036,0,.02,.016,.034,.017).rotation.z=-s*.55;
  let open;
  return (limb,pose)=>{
    const {elbow,grip,shoulder}=limb,axis=limb.hold||limb.axis; // hold: which way round the hand goes (hands.js)
    const bend=grip.clone().sub(elbow).normalize(),facing=armFacing(limb,id==="curl",pose);
    orient(upper,elbow,shoulder,facing.upper);
    orient(lower,grip,elbow,facing.lower);
    if(limb.fingers){
      if(!open){
        hand.visible=false;
        open=group(parent);
        oval(open,porcelain,0,.009,0,.045,.064,.024);
        for(let i=0;i<4;i++)oval(open,light,(i-1.5)*.019,.073,0,.01,[.04,.049,.047,.037][i],.012);
        oval(open,porcelain,-s*.042,.02,.006,.014,.043,.017).rotation.z=s*.42;
      }
      orient(open,grip,grip.clone().add(limb.fingers),limb.palm);
      return;
    }
    const normal=axis.clone().cross(bend).normalize();
    orient(hand,grip,grip.clone().add(normal.clone().cross(axis)),normal);
    if(limb.flex)hand.rotateX(limb.flex); // a wrist curl bends at the wrist
  };
}

const UP=v(0,1,0),FRONT=v(0,0,1),turnedUp=v(),turnBy=new Quaternion(),twist=new Quaternion(),tip=new Quaternion();
export function athlete(parent,id,female,stretch) {
  const glow=stretch&&{...stretch,mat:material(0xc3c8d5),cloth:material(0x252940)},paint=painter(id,glow);
  const {g,upper,hips,head,arch,sit}=trunk(parent,id,female,paint,glow);
  const legs=sides.map(s=>leg(parent,id,s,female,paint,glow));
  const arms=sides.map(s=>arm(parent,id,s,female,paint,glow));
  return p=>{
    if(glow){
      glow.mat.color.lerpColors(COLD,WARM,Math.min(1,p.glow));
      glow.cloth.color.lerpColors(CLOTH,WARM,Math.min(1,p.glow));
    }
    if(p.arch!=null)arch(p.arch);
    g.position.copy(p.hip);
    // The pelvis tilts and leans; the whole athlete turns about the vertical (yaw).
    if(p.orientation)g.quaternion.copy(p.orientation);
    else g.rotation.set(-p.tilt,0,p.lean||0,"XYZ");
    if(p.yaw)g.quaternion.premultiply(turnBy.setFromAxisAngle(UP,p.yaw));
    sit(Math.max(0,Math.min(1,2.5*turnedUp.copy(FRONT).applyQuaternion(g.quaternion).y-.3)));
    // The chest twists at the waist about the spine (lean back, twist, lean again). The
    // hips follow 40% of the twist, as they do in life, which keeps the waist closed.
    const lean=p.lean||0,turn=p.waistTurn||0;
    upper.quaternion.setFromAxisAngle(FRONT,-lean).multiply(twist.setFromAxisAngle(UP,turn)).multiply(tip.setFromAxisAngle(FRONT,lean));
    hips.quaternion.setFromAxisAngle(FRONT,-lean).multiply(twist.setFromAxisAngle(UP,turn*.4)).multiply(tip.setFromAxisAngle(FRONT,lean));
    head.rotation.x=-p.head;
    head.rotation.z=p.headRoll||0;
    head.rotation.y=p.headTurn||0;
    p.limbs.forEach((limb,i)=>{
      legs[i](limb);
      arms[i](limb,p);
    });
  };
}
