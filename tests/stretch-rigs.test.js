import test from "node:test";
import assert from "node:assert/strict";
import {Box3,Group,Vector3} from "three";
import {GROUPS,library,stretches} from "../src/data/stretches.js";
import {stretchRig} from "../src/data/stretchRigs.js";
import {sample} from "../src/form/movements.js";
import {stretchClock} from "../src/form/stretch.js";
import {athlete} from "../src/form/athlete.js";
import {apparatus} from "../src/form/apparatus.js";
import {lengths} from "../src/form/poses.js";
import {sink} from "./clearance.js";

const bones=[["shoulder","elbow","arm"],["elbow","grip","forearm"],["socket","knee","thigh"],["knee","ankle","shin"]];
const joints=p=>[p.hip,p.shoulder,...p.limbs.flatMap(l=>[l.elbow,l.grip,l.knee,l.ankle])];

test("the clock rests, sets up, stretches, holds and lets go",()=>{
  assert.deepEqual(stretchClock(0),{S:0,T:0});
  assert.deepEqual(stretchClock(.5),{S:1,T:1});
  assert.deepEqual(stretchClock(.65),{S:1,T:1});
  assert.ok(stretchClock(1).S<1e-9);
});
test("one-sided stretches light up one side",()=>{
  for(const id in library){
    const rig=stretchRig(id,"Right");
    assert.ok(rig.glow.length,id+" has no muscle");
    assert.equal(rig.direction,library[id].both?1:-1);
  }
});
for(const [id,move] of Object.entries(library)){
  test("Stretch figure: "+move.name,()=>{
    for(const side of move.both?["Both sides"]:["Left","Right"])for(const female of [false,true]){
      const rig=stretchRig(id,side),root=new Group(),body=new Group();
      root.add(body);
      const draw=athlete(body,"",female,{parts:rig.glow,side:rig.both?0:rig.direction}),gear=apparatus(root,rig,female);
      const point=new Vector3(),tag=`${id} ${side} ${female?"F":"M"}`;
      const start=sample(rig,0,female),hold=sample(rig,.5,female);
      // It has to look like something: from rest to stretch, a hand, elbow, knee or hip moves at least 12 cm,
      // or (cat) the back rounds.
      const travel=Math.max(...joints(hold).map((q,i)=>q.distanceTo(joints(start)[i])));
      assert.ok(travel>.12||Math.abs(hold.arch-start.arch)>.12,tag+" barely moves: "+travel.toFixed(3));
      assert.ok(start.glow<.05&&hold.glow>.95,tag);
      // Posts, walls and counters: nothing may end up inside them, halfway through the move either.
      const props=[];
      root.updateMatrixWorld(true);
      root.getObjectByName("stationary").traverseVisible(obj=>{if(obj.isMesh){const box=new Box3().setFromObject(obj,true);if(box.max.y>.5)props.push(box.expandByScalar(-.012));}});
      let last;
      for(let i=0;i<=100;i++){
        const p=sample(rig,i/100,female),points=joints(p);
        for(const limb of p.limbs){
          for(const [a,b,key] of bones)assert.ok(Math.abs(limb[a].distanceTo(limb[b])-lengths[key])<1e-6,`${tag} ${key} changes length at ${i}`);
          for(const key of ["grip","elbow","knee","ankle"])assert.ok(limb[key].y>0,`${tag} ${key} below floor at ${i}`);
          assert.ok(limb.fingers.clone().cross(limb.palm).length()>.05,`${tag} hand has no direction at ${i}`);
        }
        const {depth,what}=sink(p,female);
        assert.ok(depth<=.018,`${tag}: ${what} by ${Math.round(depth*1000)} mm at ${i}`);
        if(last)points.forEach((q,j)=>assert.ok(q.distanceTo(last[j])<.27,`${tag} jumps at ${i}`));
        last=points;
        if(i%5)continue;
        draw(p);gear(p);root.updateMatrixWorld(true);
        let lowest=Infinity,far=-Infinity,side1=-Infinity;
        body.traverseVisible(obj=>{
          if(!obj.isMesh)return;
          const vertices=obj.geometry.attributes.position;
          for(let j=0;j<vertices.count;j++){
            point.fromBufferAttribute(vertices,j).applyMatrix4(obj.matrixWorld);
            assert.ok(!props.some(box=>box.containsPoint(point)),`${tag} inside the ${id==="doorway"?"door frame":"furniture"} at ${i}: ${point.toArray().map(x=>x.toFixed(2))}`);
            lowest=Math.min(lowest,point.y);far=Math.max(far,point.z);
            if(p.sidewall)side1=Math.max(side1,point.x*Math.sign(p.sidewall));
          }
        });
        assert.ok(lowest>=-.012,`${tag} through the floor at ${i}: ${lowest.toFixed(3)}`);
        if(p.wall)assert.ok(far<=p.wall+.008,`${tag} through the wall at ${i}: ${(far-p.wall).toFixed(3)}`);
        if(p.sidewall)assert.ok(side1<=Math.abs(p.sidewall)+.012,`${tag} through the side wall at ${i}: ${(side1-Math.abs(p.sidewall)).toFixed(3)}`);
      }
      // Hands on a wall, floor or counter stay put through the hold.
      if(["doorway","wallchest","wallbiceps","child","cat","cobra","shelf","calves","soleus"].includes(id)){
        const later=sample(rig,.66,female);
        hold.limbs.forEach((l,i)=>assert.ok(l.grip.distanceTo(later.limbs[i].grip)<.005,tag+" hand slides"));
      }
    }
  });
}
test("ten broad areas cover every sore spot once",()=>{
  assert.equal(GROUPS.length,10);
  assert.deepEqual(GROUPS.flatMap(g=>g.areas).sort(),Object.keys(stretches).sort());
  assert.ok(GROUPS.every(g=>g.moves.length>=2));
});
