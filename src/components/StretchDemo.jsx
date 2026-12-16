import { useEffect, useState } from "react";
import { Arm, Leg, Athlete } from "./Motion.jsx";
import { stretches } from "../data/stretches.js";

// Positions in the plane of the demonstration. Freeze the final position
// while the timer runs, so the loop doesn't suggest bouncing during a hold.
function StretchPose({ id, t }) {
  const lying = ["lower","glutes","hamstrings"].includes(id);
  const seated = ["upper","chest"].includes(id);
  const front = !lying && !["quads","calves","forearms"].includes(id);
  let hip = [110,84], shoulder = [110,40], head = [110,25];
  let legs = [[100,84,97,122,97,158,88,158],[120,84,123,122,123,158,132,158]];
  let arms = [[94,40,86,65,90,88],[126,40,134,65,130,88]];
  const wall = ["quads","calves"].includes(id);
  if (seated) {
    hip = [110,104]; shoulder = [110,60]; head = [110,45];
    legs = [[100,104,92,119,92,158,84,158],[120,104,128,119,128,158,136,158]];
    if (id === "chest") arms = [[94-t,60,85-5*t,85,89-5*t,109],[126+t,60,135+5*t,85,131+5*t,109]];
    else {
      head[0] += 7*t;
      arms = [[94+8*t,60,95+9*t,83,119+8*t,68],[126,60,125+5*t,83,101+8*t,68]];
    }
  }
  if (lying) {
    hip = [103,153]; shoulder = [59,153]; head = [44,152];
    const a = 0.87 + t*(id === "hamstrings" ? .78 : 1.25);
    const x = 103+38*Math.cos(a), y = 153-38*Math.sin(a);
    const b = .97 - (id === "hamstrings" ? 2.38 : .48)*t;
    legs = [[103,153,128,124,150,158,162,158],[103,153,x,y,x+36*Math.cos(b),y+36*Math.sin(b),x+36*Math.cos(b)+9,y+36*Math.sin(b)]];
    if (id === "glutes") legs[0] = [103,153,x+12,y+19,x+3,y+4,x+12,y+4];
    const hand = id === "lower" ? [x+5,y] : [x+4,y+12];
    arms = [[59,153,77,138,...hand],[59,153,74,133,...hand]];
  }
  if (id === "inner") {
    hip = [110,152]; shoulder = [110,108]; head = [110,93];
    legs = [-1,1].map(s => [110+s*8,152,110+s*(32+12*t),124+20*t,110+s*10,158,110,158]);
    arms = [[94,108,87,133,100,154],[126,108,133,133,120,154]];
  }
  if (id === "sides") {
    const a = .32*t;
    const turn = (x,y) => [110+x*Math.cos(a)-y*Math.sin(a),84+y*Math.cos(a)+x*Math.sin(a)];
    shoulder = turn(0,-44); head = turn(0,-59);
    arms = [-1,1].map(s => [...turn(s*16,-44),...turn(s*21,-19),...turn(s*21,5)]);
  }
  if (id === "shoulders") {
    const a = .95 + t*.54;
    arms = [[94,40,94+26*Math.sin(a),40+26*Math.cos(a),94+49*Math.sin(a),40+49*Math.cos(a)],
      [126,40,135,64,114,57-13*t]];
  }
  if (id === "triceps") arms = [[94,40,90,16,103,34+4*t],[126,40,117,17,93,16]];
  if (id === "biceps") arms[0] = [94,40,81,62,67,81];
  if (id === "quads" || id === "forearms") {
    legs = [[110,84,110,122,110,158,122,158],[110,84,110,122,110,158,122,158]];
    arms = [[110,40,136,42,159,46],[110,40,135,43,159,46]];
    if (id === "quads") {
      const a = 1.96+.48*t, x = 110-36*Math.sin(a), y = 122+36*Math.cos(a);
      legs[1] = [110,84,110,122,x,y,x-7,y-8];
      arms[1] = [110,40,93,65,x,y];
    } else arms[1] = [110,40,129,58,151,52];
  }
  if (id === "calves") {
    hip = [93+5*t,92]; shoulder = [110+5*t,51]; head = [116+5*t,37];
    legs = [[...hip,76,125,55,158,67,158],[...hip,123+5*t,122,119,158,131,158]];
    arms = [[...shoulder,135,51,159,50],[...shoulder,136,58,159,55]];
  }
  const leg = ([x,y,u,v,a,b,c,d]) => <Leg hip={[x,y]} knee={[u,v]} ankle={[a,b]} toe={[c,d]} />;
  const arm = ([x,y,u,v,a,b]) => <Arm shoulder={[x,y]} elbow={[u,v]} wrist={[a,b]} />;
  return <>
    <path d="M24 162H196" stroke="#c5cbe0" strokeWidth="2"/>
    {wall && <path d="M163 14V162" stroke="#b7bfd6" strokeWidth="5" />}
    {seated && <path d="M80 111H140M86 111V162M134 111V162" stroke="#8c97b1" strokeWidth="5" />}
    <g className="far-side">{leg(legs[0])}{!front && arm(arms[0])}</g>
    {leg(legs[1])}
    <Athlete {...{hip,shoulder,head,front}} />
    {front && arm(arms[0])}{arm(arms[1])}
    {id === "forearms" && <path d={`M159 46l${8-11*t} ${4+5*t}`} stroke="#bd7957" strokeWidth="5" strokeLinecap="round"/>}
    {id === "biceps" && <path d={`M67 81l${-7+6*t} ${4+6*t}`} stroke="#bd7957" strokeWidth="5" strokeLinecap="round"/>}
  </>;
}

export default function StretchDemo({ id, side, holding }) {
  const [t, set] = useState(1);
  const [paused, pause] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (paused || holding) return;
    const start = performance.now();
    const timer = setInterval(() => {
      const x = ((performance.now()-start)%6000)/6000;
      set((1-Math.cos(Math.PI*Math.min(1,x*3,(1-x)*3)))/2);
    }, 50);
    return () => clearInterval(timer);
  }, [paused,holding]);
  const mirror = (side === "Right") !== ["shoulders","triceps","biceps"].includes(id);
  return <div className="stretch-demo">
    <svg className="motion" viewBox="0 0 220 172" role="img" aria-label={stretches[id].name}>
      <g transform={mirror ? "translate(220 0) scale(-1 1)" : undefined}><StretchPose id={id} t={holding ? 1 : t} /></g>
    </svg>
    {!holding && <button onClick={() => pause(!paused)}>{paused ? "Play" : "Pause"}</button>}
  </div>;
}
