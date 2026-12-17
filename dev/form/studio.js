import { EXERCISES,fullName } from "../../src/data/exercises.js";
import { rigFor } from "../../src/form/catalog.js";
import "@fontsource-variable/archivo/wdth.css";
import { lifts } from "../../src/form/poses.js";
import { stage } from "../../src/form/stage.js";

const $=id=>document.getElementById(id);
const canvas=$("studio");
let render;
try {
  render=stage(canvas);
} catch(error) {
  $("error").hidden=false;
  throw error;
}
let female=false;
try {
  const key=new URLSearchParams(location.search).has("demo")?"spotter.demo.v5":"spotter.v4";
  female=JSON.parse(localStorage.getItem(key))?.profile?.coach?.metrics?.gender==="female";
} catch { /* The preview works without browser storage. */ }
let lift, yaw, pitch, zoom, cycle=.25, playing=!matchMedia("(prefers-reduced-motion: reduce)").matches;
let slow=false, last=0, dirty=true;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const buttons=lifts.map((item,i)=>{
  const button=document.createElement("button");
  const image=document.createElement("img");
  image.alt="";
  const name=document.createElement("span");
  name.textContent=item.name;
  const label=document.createElement("small");
  label.textContent=item.gear;
  name.append(label);
  button.append(image,name);
  button.onclick=()=>select(i);
  $("lifts").append(button);
  return button;
});
const phases={
  bench:["Lower","Press"],squat:["Lower","Rise"],curl:["Curl","Return"],
  hip:["Lift","Lower"],lat:["Pull","Return"]
};
const selector=$("library");
const catalog=EXERCISES.filter(e=>rigFor(e)).sort((a,b)=>fullName(a).localeCompare(fullName(b)));
selector.add(new Option("Browse all "+catalog.length+" demos",""));
for(const e of catalog)selector.add(new Option(fullName(e),e.id));
selector.onchange=()=>{
  const e=catalog.find(item=>item.id===selector.value);
  if(!e)return select(0);
  select(-1,rigFor(e));
};
const thumbnails=new Map();
function draw(){
  render(lift,female,cycle,yaw,pitch,zoom,canvas.clientWidth,canvas.clientHeight);
  $("progress").value=Math.round(cycle*1000);
  const part=cycle<.5?0:1;
  if(!lift.cues){
    $("cue").textContent=lift.target;
    $("phase").textContent="Primary";
  } else if($("cue").textContent!==lift.cues[part]) {
    $("cue").textContent=lift.cues[part];
    $("phase").textContent=phases[lift.id][part];
  }
  const sideLabel=yaw===90?"3D view":"Side view";
  if($("side").textContent!==sideLabel) $("side").textContent=sideLabel;
  dirty=false;
}
function model(value){
  female=value;
  $("female").setAttribute("aria-pressed",female);
  $("male").setAttribute("aria-pressed",!female);
  lifts.forEach((item,i)=>{
    const key=item.id+female;
    if(!thumbnails.has(key)) {
      render(item,female,.33,item.angle,item.pitch,1,184,166);
      thumbnails.set(key,canvas.toDataURL());
    }
    buttons[i].querySelector("img").src=thumbnails.get(key);
  });
  dirty=true;
}
function reset(){
  yaw=lift.angle;pitch=lift.pitch;zoom=1;dirty=true;
}
function select(i,selected){
  if(!selected)selector.value="";
  const url=new URL(location.href);
  if(selected)url.searchParams.set("exercise",selected.id);
  else url.searchParams.delete("exercise");
  history.replaceState(null,"",url);
  lift=selected||lifts[i]; cycle=.25;
  buttons.forEach((b,k)=>b.setAttribute("aria-current",k===i));
  for(const key of ["name","gear","target"]) $(key).textContent=lift[key];
  canvas.setAttribute("aria-label",lift.name+" in 3D. Drag to rotate or use the arrow keys.");
  reset();
}
function setPlay(on) {
  playing=on;
  $("play").setAttribute("aria-label",on?"Pause":"Play");
  $("play").innerHTML='<svg viewBox="0 0 24 24"><path d="'+(on?"M5 3h5v18H5zM14 3h5v18h-5z":"M6 2v20l16-10Z")+'"/></svg>';
}
$("play").onclick=()=>setPlay(!playing);
$("speed").onclick=()=>{
  slow=!slow;
  $("speed").textContent=slow?"0.5×":"1×";
  $("speed").setAttribute("aria-pressed",slow);
};
$("progress").oninput=e=>{setPlay(false);cycle=e.target.valueAsNumber/1000;dirty=true;};
$("male").onclick=()=>model(false);
$("female").onclick=()=>model(true);
$("reset").onclick=reset;
$("turn").onclick=()=>{yaw+=45;dirty=true;};
$("side").onclick=()=>{if(yaw===90) reset();else {yaw=90;pitch=5;dirty=true;}};
function magnify(mult){zoom=clamp(zoom*mult,.68,2.6);dirty=true;}
$("minus").onclick=()=>magnify(.83);
$("plus").onclick=()=>magnify(1.2);
const pointers=new Map();
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,e);
};
canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId);
  if(!old)return;
  if(pointers.size===2) {
    const other=[...pointers.values()].find(p=>p!==old);
    const dist=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY);
    magnify(dist(e)/Math.max(1,dist(old)));
  } else {
    yaw-=(e.clientX-old.clientX)*.52;
    pitch=clamp(pitch+(e.clientY-old.clientY)*.35,0,76);
  }
  pointers.set(e.pointerId,e);
  dirty=true;
};
canvas.onkeydown=e=>{
  if(e.key==="ArrowLeft") yaw-=15;
  else if(e.key==="ArrowRight") yaw+=15;
  else if(e.key==="ArrowDown") pitch=clamp(pitch-10,0,76);
  else if(e.key==="ArrowUp") pitch=clamp(pitch+10,0,76);
  else if(e.key===" ") setPlay(!playing);
  else return;
  e.preventDefault();dirty=true;
};
function frame(now){
  if(playing) cycle=(cycle+Math.min(80,now-last)/((lift.duration||4200)*(slow?2:1)))%1;
  last=now;
  if(dirty||playing) draw();
  requestAnimationFrame(frame);
}
new ResizeObserver(()=>{dirty=true;}).observe(canvas);
selector.value=new URLSearchParams(location.search).get("exercise")||"";
selector.onchange();
model(female);setPlay(playing);draw();
requestAnimationFrame(frame);
