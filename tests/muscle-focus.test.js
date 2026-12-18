import test from "node:test";
import assert from "node:assert/strict";
import {EXERCISES} from "../src/data/exercises.js";
import {muscleFocus} from "../src/data/muscleFocus.js";
import {regions} from "../src/data/muscleRegions.js";

test("Every built-in exercise uses named, non-overlapping highlight groups",()=>{
  for(const e of EXERCISES){
    const {primary,secondary,title}=muscleFocus(e);
    assert.ok(primary.length && title!=="General area",e.id);
    const ids=[...primary,...secondary];
    assert.equal(new Set(ids).size,ids.length,e.id);
    for(const id of ids)assert.ok(regions[id]?.[0] && regions[id][1].startsWith("M"),e.id+" "+id);
  }
});
test("Emphasis follows variation and keeps assisting muscles visible",()=>{
  const lookup=name=>muscleFocus(EXERCISES.find(e=>e.name===name));
  assert.deepEqual(lookup("Overhead Triceps Extension").primary,["triLong"]);
  assert.deepEqual(lookup("Overhead Triceps Extension").secondary,["triOuter","triInner"]);
  assert.equal(lookup("Triceps Pushdown").primary.length,3);
  for(const name of ["Bicep Curl","Hammer Curl","Preacher Curl"]){
    assert.deepEqual(lookup(name).primary.slice(0,2),["biLong","biShort"]);
  }
  assert.deepEqual(lookup("Seated Row").primary,["midBack"]);
  assert.deepEqual(lookup("Lat Pulldown").primary,["lats"]);
  assert.deepEqual(lookup("Lateral Raise").primary,["lateral"]);
  assert.deepEqual(lookup("Rear Delt Fly").primary,["rear"]);
  assert.deepEqual(lookup("Seated Calf Raise").primary,["soleus"]);
  assert.deepEqual(lookup("Incline Bench Press").primary,["upperPec"]);
  assert.deepEqual(lookup("Chest Fly").secondary,["anterior"]);
  assert.equal(muscleFocus({name:"Custom",custom:true,muscle:"arms"}).title,"General area");
});
