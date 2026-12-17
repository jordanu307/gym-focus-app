import { Group } from "three";
import { equipment } from "../dev/form/gear.js";
import { athlete } from "../dev/form/athlete.js";
import test from "node:test";
import assert from "node:assert/strict";
import { lifts, pose, lengths, phaseAt, pivot, outlet } from "../dev/form/poses.js";

function close(actual,expected) {
  assert.ok(Math.abs(actual-expected)<1e-6, `${actual} should equal ${expected}`);
}

for(const {id} of lifts) {
  test(`Form studio: ${id} follows a closed path with planted feet and fixed-length limbs`,()=>{
    for(const female of [true,false]) {
      const initial=pose(id,0,female);
      let prev=initial;
      for(let frame=0;frame<=240;frame++){
        const p=pose(id,phaseAt(frame/240),female);
        close(p.hip.distanceTo(p.shoulder),lengths.torso);
        p.limbs.forEach(({ankle,knee,socket,shoulder,elbow,grip,axis,s},i)=>{
          close(ankle.distanceTo(initial.limbs[i].ankle),0);
          close(socket.distanceTo(knee),lengths.thigh);
          close(knee.distanceTo(ankle),lengths.shin);
          close(shoulder.distanceTo(elbow),lengths.arm);
          close(grip.distanceTo(elbow),lengths.forearm);
          close(axis.length(),1);
          assert.ok(elbow.distanceTo(prev.limbs[i].elbow)<.03);
          assert.ok(grip.distanceTo(prev.limbs[i].grip)<.03);
          if(p.bar) {
            close(grip.z,p.bar.z);
            close(grip.y,p.bar.y-(id==="lat"?.042:0));
            close(grip.x,initial.limbs[i].grip.x);
          }
          if(id==="bench") {
            // Bench is 31.2 cm wide. Account for arm radius as well.
            assert.ok(s*elbow.x>.156+.056);
            assert.ok(s*grip.x>.156+.056);
            assert.ok(shoulder.y>.425+.07);
          }
          if(id==="hip") {
            close(p.local(.46,-.108).distanceTo(pivot),0);
            assert.ok(elbow.z>pivot.z+.06);
            assert.ok(p.bar.y>.22);
          }
          if(id==="squat") close(p.bar.z,initial.bar.z);
          if(id==="curl") close(elbow.distanceTo(initial.limbs[i].elbow),0);
          if(id==="lat") {
            close(p.bar.distanceTo(outlet)-p.stackLift,initial.bar.distanceTo(outlet));
            assert.ok(p.stackLift>=0 && p.stackLift<.7);
          }
        });
        prev=p;
      }
      close(initial.limbs[0].grip.distanceTo(prev.limbs[0].grip),0);
    }
  });
}

test("Stationary equipment stays fixed and all athlete meshes have valid transforms",()=>{
  for(const {id} of lifts) {
    const scene=new Group();
    const gear=equipment(scene,id);
    const fixed=scene.getObjectByName("stationary");
    const matrices=()=>{
      const out=[];
      fixed.traverse(obj=>out.push(...obj.matrixWorld.elements));
      return out;
    };
    scene.updateMatrixWorld(true);
    const initial=matrices();
    if(["bench","hip","lat"].includes(id)) assert.ok(fixed.children.length>0);
    for(const female of [false,true]){
      const person=new Group();
      const move=athlete(person,id,female);
      for(let i=0;i<=40;i++) {
        const p=pose(id,phaseAt(i/40),female);
        move(p);
        gear(p,.95);
        scene.updateMatrixWorld(true);
        person.updateMatrixWorld(true);
        assert.deepEqual(matrices(),initial);
        person.traverse(obj=>{
          assert.ok(obj.matrixWorld.elements.every(Number.isFinite));
          assert.ok(Math.abs(obj.matrixWorld.determinant())>1e-9);
        });
      }
    }
  }
});
