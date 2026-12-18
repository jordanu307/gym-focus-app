import test from "node:test";
import assert from "node:assert/strict";
import { EXERCISES } from "../src/data/exercises.js";
import { rigFor } from "../src/form/catalog.js";
import { sample } from "../src/form/movements.js";
import { variations } from "../src/form/variations.js";

const library=EXERCISES.filter(e=>variations.has(e.id)).map(rigFor);

// Approximate clearances around joint centres. These catch regressions between
// review frames, but do not replace inspecting the rendered athlete and props.
test("Head, hand, floor and equipment clearance for the additional setups",()=>{
  for(const r of library)for(const female of [false,true]){
    const first=sample(r,0,female);
    for(let i=0;i<=240;i++){
      const p=sample(r,i/240,female);
      const check=(ok,what)=>assert.ok(ok,r.id+" "+what+" at "+i+"/240");
      // The head pivots at the neck, independently of torso tilt.
      const head=p.local(.557+.197*Math.cos(p.head),.009-.197*Math.sin(p.head));
      check(head.y>.106,"head below floor");
      if(r.motion==="chins")check(Math.hypot(head.z,head.y-2.393)>.13,"face at bar");
      if(r.motion==="overheadLog"){
        const clearance=r.has("bell")?p.center.distanceTo(head):Math.hypot(p.center.y-head.y,p.center.z-head.z);
        check(clearance>.247,"load near head");
      }
      if(r.motion==="loading"&&!r.has("stairs"))check(p.center.distanceTo(head)>.323,"load near head");
      if(r.motion==="jammer")check(Math.abs(p.end.distanceTo(p.pivot)-2.18)<1e-6,"landmine shaft length");
      if(r.has("tbar"))check(Math.abs(Math.hypot(p.bar.y-.079,p.bar.z+.836)-1.342)<1e-6,"T-bar radius");
      if(r.has("smith")&&r.has("one"))check(p.bar.distanceTo(p.limbs[1].grip)<1e-6,"Smith handle");
      if(r.has("smith"))check(Math.abs(p.bar.z-first.bar.z)<1e-6,"rail travel");
      for(const [side,l] of p.limbs.entries()){
        check(l.knee.y>.064&&l.elbow.y>.044&&l.grip.y>.032,"joint below floor");
        check(l.knee.distanceTo(head)>.179,"knee near face");
        if(["chins","rings"].includes(r.motion)||r.motion==="straps"&&r.has("rack"))
          check(l.grip.distanceTo(first.limbs[side].grip)<1e-6,"lost hand contact");
        const separate=r.gear==="Dumbbell"&&!r.has("swing")&&!r.has("shared");
        if(separate&&(l.s>0||!r.has("one")&&r.motion!=="lean")){
          for(const sign of [-1,1]){
            const end=l.grip.clone().addScaledVector(l.axis,sign*.103);
            check(end.distanceTo(head)>.188,"dumbbell near face");
            check(end.y>.08,"dumbbell below floor");
            check(end.distanceTo(l.knee)>.142,"dumbbell at knee");
          }
        }
        const z=l.ankle.z;
        if(r.motion==="climbStep"&&l.s<0&&z>-.068)check(l.ankle.y>=.366,"foot at step");
        if(r.motion==="boxJump"){
          const sole=l.ankle.y-.087;
          if(z>-.861&&z<-.593)check(sole>=.293,"foot at takeoff box");
          if(z>.404&&z<.672)check(sole>=(r.has("skip")?.34:.557),"foot at landing box");
        }
      }
    }
  }
});
