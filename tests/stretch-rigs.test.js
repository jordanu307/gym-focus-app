import test from "node:test";
import assert from "node:assert/strict";
import {Group,Vector3} from "three";
import {library} from "../src/data/stretches.js";
import {stretchRig} from "../src/data/stretchRigs.js";
import {sample} from "../src/form/movements.js";
import {athlete} from "../src/form/athlete.js";
import {apparatus} from "../src/form/apparatus.js";
import {lengths} from "../src/form/poses.js";

function check(limb){
  for(const [a,b,key] of [["shoulder","elbow","arm"],["elbow","grip","forearm"],["socket","knee","thigh"],["knee","ankle","shin"]]){
    assert.ok(Math.abs(limb[a].distanceTo(limb[b])-lengths[key])<1e-6,key);
  }
  for(const key of ["grip","elbow","knee","ankle"])assert.ok(limb[key].y>0,key+" below floor");
  assert.ok(limb.fingers.clone().cross(limb.palm).length()>.001);
}
for(const [id,move] of Object.entries(library)){
  test("Recovery studio · "+move.name,()=>{
    for(const side of move.both?["Both sides"]:["Left","Right"])for(const female of [false,true]){
      const rig=stretchRig(id,side);
      assert.ok(Number.isFinite(rig.angle+rig.pitch));
      assert.equal(rig.direction,side==="Right"?-1:1);
      const root=new Group(),body=new Group();
      root.add(body);
      const draw=athlete(body,rig.target,female),gear=apparatus(root,rig,female);
      const point=new Vector3();
      let last,first,frame,hold,moved=false;
      for(let i=0;i<=100;i++){
        const p=sample(rig,i/100,female);
        const points=[p.hip,p.local(.3,-(p.arch||0)),...p.limbs.flatMap(l=>[l.shoulder,l.elbow,l.grip,l.knee,l.ankle,l.fingers])];
        p.limbs.forEach(check);
        if(i===0)first=points;
        if(i===50)hold=points;
        if(i===60)assert.deepEqual(points,hold);
        if(i===100)assert.deepEqual(points,first);
        if(last)points.forEach((point,j)=>{
          assert.ok(point.distanceTo(last[j])<.18,"abrupt movement at "+i);
          if(point.distanceTo(first[j])>.015)moved=true;
        });
        last=points;
        if(i%10)continue;
        draw(p);gear(p);root.updateMatrixWorld(true);
        // Joint centres can clear the floor while a shoulder or shoe cuts through it.
        let lowest=Infinity,front=-Infinity;
        body.traverseVisible(obj=>{
          if(!obj.isMesh)return;
          const vertices=obj.geometry.attributes.position;
          for(let j=0;j<vertices.count;j++){
            point.fromBufferAttribute(vertices,j).applyMatrix4(obj.matrixWorld);
            lowest=Math.min(lowest,point.y);
            front=Math.max(front,point.z);
          }
        });
        assert.ok(lowest>=-.005,"floor penetration at "+i);
        if(p.wall)assert.ok(front<=p.wall+.005,"wall penetration at "+i);
        const transforms=[];
        root.traverse(obj=>assert.ok(obj.matrixWorld.elements.every(Number.isFinite)));
        root.getObjectByName("stationary").traverse(obj=>transforms.push(...obj.matrixWorld.elements));
        if(frame)assert.deepEqual(transforms,frame);
        frame=transforms;
      }
      assert.ok(moved);
    }
  });
}
