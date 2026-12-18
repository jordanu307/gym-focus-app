import {v,sides} from "./poses.js";
import {group,box,rod,oval} from "./shapes.js";
import {shaft,trim,iron,chrome,rubber,pad,accent} from "./gear.js";
import {at,along,mid,PI} from "./skeleton.js";

export function resistanceGear({motion:m,has:h},tools){
  const {frame,moving,p,updates,seat,incline,link,pulley}=tools;
  if(m==="ball"){
    const sphere=oval(moving,accent,0,0,0,.293,.293,.293);
    updates.push(q=>sphere.position.copy(q.ball));
    if(h("side")||h("hyper"))plate(tools,h("side"));
    if(!h("russian"))return;
  }
  if(m==="elastic"){
    if(h("monster")){
      for(const key of ["ankle","knee"]){
        for(const s of sides){
          const band=link(moving,accent,.019);
          updates.push(q=>band(...q.limbs.map(l=>at(l[key],.028*l.s,0,s*.056))));
        }
      }
      return;
    }
    if(h("seated"))seat(frame,.467,0,.414);
    if(h("decline"))incline(frame,.391,-.144,1.237,.273);
    if(h("decline")||h("otis")){
      const {ankle}=p.limbs[1];
      shaft(frame,pad,0,ankle.y+.102,ankle.z,.493,.051);
      box(frame,trim,0,(ankle.y+.106)/2,ankle.z,.066,ankle.y+.106,.074);
      if(h("otis"))return plate(tools);
    }
    if(h("hip")){
      const band=link(moving,accent,.018);
      updates.push(q=>band(q.local(0,.136,-.143),q.local(0,.136,.143)));
    }
    for(const [i,s] of sides.entries()){
      const point=h("morning")?v(.107*s,.059,.51):h("hip")?v(.432*s,.068,0):
        h("seated")?v(.137*s,.081,1.271):v(.172*s,.052,-.814);
      box(frame,rubber,point.x,point.y/2,point.z,.124,point.y,.188);
      const band=pulley(point,.014,accent);
      updates.push(q=>band(h("hip")?q.local(0,.136,.143*s):h("seated")?q.limbs[i].ankle:q.limbs[i].grip));
    }
    return;
  }
  if(h("bosu")){
    oval(frame,accent,0,.046,0,.34,.177,.34);
    rod(frame,rubber,v(0,.003),v(0,.051),.338);
  }
  if(h("elevated"))seat(frame,.367);
  if(h("overhead"))incline(frame,.384,-.289,1.207,0);
  if(h("behind")){
    seat(frame,.431);
    shaft(frame,pad,0,.685,.327,.615,.059);
    box(frame,trim,0,.34,.327,.059,.68,.068);
  }
  const dual=h("deadlift")||h("bosu")||h("iron")||h("reverse");
  const behind=h("behind"),over=h("overhead");
  const y=over||behind?2.298:h("high")||h("oblique")||h("iron")||h("reverse")?2.053:
    h("rotation")||h("press")||h("russian")?1.366:h("lying")?.314:.103;
  const z=over?-.531:behind?-.106:h("through")?-1.061:h("lying")||h("elevated")||h("crunch")||h("shotgun")?1.218:
    h("bosu")?-.731:h("reverse")?.831:h("russian")?-.542:h("iron")||h("deadlift")?.081:.257;
  const center=over||behind||h("through")||h("lying")||h("elevated")||h("crunch");
  if(over||behind||h("lying")){
    const length=behind?1.316:.614;
    const handle=shaft(moving,chrome,0,0,0,length,.018);
    updates.push(q=>handle.position.copy(at(q.bar,-length/2)));
  }
  if(h("crunch")){
    const cuff=link(moving,pad,.033);
    updates.push(q=>cuff(...q.limbs.map(l=>l.ankle)));
  }
  for(const [i,s] of (dual?sides:[1]).entries()){
    const hub=v(center?0:h("shotgun")?.388:dual?1.104*s:-1.173,y,z);
    const post=group(frame,hub.x,0,z-(over||behind?.637:0));
    box(post,rubber,0,.032,0,.459,.064,.367);
    for(const d of sides)rod(post,trim,v(.088*d,0),v(.088*d,2.305),.021);
    box(post,iron,0,2.305,0,.247,.058,.071);
    if(over||behind)box(post,trim,0,y, .319,.078,.072,.672);
    shaft(frame,rubber,hub.x,y,z,.052,.064);
    const cable=pulley(hub);
    const grip=oval(moving,iron,0,0,0,.071,.033,.033);
    const stack=box(moving,pad,0,0,0,.138,.22,.097);
    const end=q=>h("crunch")?mid(...q.limbs.map(l=>l.ankle)):
      dual?q.limbs[h("reverse")?1-i:i].grip:h("oblique")?q.limbs[0].grip:h("shotgun")?q.limbs[1].grip:q.bar;
    const length=end(p).distanceTo(hub);
    updates.push(q=>{
      const target=end(q);
      cable(target);
      grip.position.copy(target);
      stack.position.copy(at(post.position,0,.239+Math.abs(target.distanceTo(hub)-length)*.51));
    });
  }
}

function plate({moving,updates},single=false){
  const disc=rod(moving,rubber,v(),v(0,.033),.136);
  updates.push(q=>{
    disc.position.copy(single?q.limbs[1].grip:q.bar);
    disc.quaternion.setFromUnitVectors(v(0,1),single?q.side:q.front);
  });
}
