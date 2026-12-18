import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { EXERCISES } from "../src/data/exercises.js";
import { referenceFor } from "../src/data/references.js";
import { filmFor } from "../src/data/films.js";
import { rigFor } from "../src/form/catalog.js";
import { variations } from "../src/form/variations.js";
import { KEYED_RIGS } from "../src/form/keyedCatalog.js";
import { sample } from "../src/form/movements.js";
import { apparatus } from "../src/form/apparatus.js";
import { athlete } from "../src/form/athlete.js";
import { lengths } from "../src/form/poses.js";

const catalog=EXERCISES.filter(rigFor);
function close(a,b,message){
  assert.ok(Math.abs(a-b)<1e-6,message+" "+a+" vs "+b);
}
test("Exact IDs, equipment and a video option across the full library",()=>{
  assert.equal(catalog.length,452+KEYED_RIGS.length+variations.size);
  assert.equal(catalog.length,EXERCISES.length);
  for(const e of EXERCISES){
    assert.ok(filmFor(e)||referenceFor(e),e.id);
    assert.equal(rigFor({...e,custom:true}),undefined);
    assert.equal(rigFor({...e,equipment:"unknown"}),undefined);
  }
});
const joints=["ankle","knee","socket","shoulder","elbow","grip"];
for(const e of catalog){
  const r=rigFor(e);
  test("Both models through a full rep · "+e.id+" · "+e.equipment,()=>{
    for(const female of [false,true]){
      const first=sample(r,0,female);
      let previous=first;
      for(let frame=0;frame<=120;frame++){
        const p=sample(r,frame/120,female);
        const rise=["shrug","machineShrug"].includes(r.motion)?.064:r.has("shrug")?.067:0;
        close(p.hip.distanceTo(p.shoulder),lengths.torso+rise*(p.t||0),"torso");
        if(e.equipment==="Smith Machine")close(p.bar.z,first.bar.z,"rail path");
        if(r.motion==="pullover"||r.motion==="fly"||r.motion==="press"||r.motion==="skull"){
          close(p.hip.distanceTo(first.hip),0,"fixed hips");
          assert.ok(p.tilt>1&&p.tilt<=(r.has("decline")?1.85:Math.PI/2),"supported on bench or floor");
          assert.ok(p.hip.y<(r.has("decline")?.79:.54));
        }
        for(const [i,l] of p.limbs.entries()){
          close(l.shoulder.distanceTo(l.elbow),lengths.arm,"upper arm");
          close(l.elbow.distanceTo(l.grip),lengths.forearm,"forearm");
          close(l.socket.distanceTo(l.knee),lengths.thigh,"thigh");
          close(l.knee.distanceTo(l.ankle),lengths.shin,"shin");
          close(l.axis.length(),1,"grip axis");
          assert.ok(l.ankle.y>.08,"ankle above floor");
          // Test the end of the sole that is closest to the ground when pitched.
          const shoe=l.shoe||0;
          const sole=l.ankle.y-.087*Math.cos(shoe)-(shoe>=0?.196:-.076)*Math.sin(shoe);
          assert.ok(sole>-.009,"shoe below floor");
          for(const key of joints){
            // No joint faster than about 2 m/s at the rep's real playback length
            // (0.071 m per frame for the default 4.2 s rep); explosive keyed families
            // such as jumps declare a higher cap.
            const speed=(r.speed||1.8)*1.13;
            assert.ok(l[key].distanceTo(previous.limbs[i][key])<Math.max(.071,speed*r.duration/1000/120),key+" jumps at "+frame);
            if(frame===120)close(l[key].distanceTo(first.limbs[i][key]),0,"loop "+key);
          }
          if(!r.has("plyo")&&!r.has("change")&&["dip","pull","hang","pushup","benchdip"].includes(r.motion))
            close(l.grip.distanceTo(first.limbs[i].grip),0,"hand anchor");
          if(r.motion==="preacher"&&(!r.has("one")||l.s>0)){
            close(l.elbow.distanceTo(first.limbs[i].elbow),0,"preacher elbow");
            const clearance=(l.elbow.z+l.elbow.y-.839-.113)/Math.sqrt(2)-.036;
            assert.ok(clearance>.045&&clearance<.085,"arm above pad");
          }
          if(r.motion==="press"&&!r.has("floor")&&l.elbow.y<.475)
            assert.ok(Math.abs(l.elbow.x)>.212,"elbow clear of bench");
        }
        previous=p;
      }
    }
  });
}
test("Every rig renders finite transforms and keeps stationary equipment fixed",()=>{
  for(const female of [false,true]){
    const model=new Group(),move=athlete(model,"default",female);
    for(const e of catalog){
      const r=rigFor(e),root=new Group();
      const draw=apparatus(root,r,female);
      const fixed=root.getObjectByName("stationary");
      const initial=new Map();
      root.updateMatrixWorld(true);
      fixed.traverse(o=>initial.set(o,o.matrixWorld.clone()));
      // Some bodyweight entries are labeled Other in the imported library.
      if(e.equipment!=="Bodyweight"&&!(r.motion==="drills"&&r.has("free"))&&!["fx-bodyweight_walking_lunge","fx-mountain_climbers"].includes(e.id)){
        let meshes=0;
        root.traverse(o=>{if(o.isMesh)meshes++;});
        assert.ok(meshes>0,e.id+" missing equipment");
      }
      for(let i=0;i<=8;i++){
        const p=sample(r,i/8,female);
        move(p);draw(p,.81);
        for(const group of [model,root]){
          group.updateMatrixWorld(true);
          group.traverse(o=>{
            assert.ok(o.matrixWorld.elements.every(Number.isFinite),e.id+" transform");
            assert.ok(Math.abs(o.matrixWorld.determinant())>1e-10,e.id+" degenerate mesh");
          });
        }
        fixed.traverse(o=>assert.ok(o.matrixWorld.equals(initial.get(o)),e.id+" moved equipment"));
      }
    }
  }
});
