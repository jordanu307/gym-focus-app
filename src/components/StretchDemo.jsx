import { Player } from "./FormDemo.jsx";
import { stretchFilms } from "../data/films.js";
import { Arm, Leg, Athlete } from "./Motion.jsx";
import { library } from "../data/stretches.js";
import { stretchPose } from "../data/stretchPoses.js";

function StretchPose({ id, t }) {
  const { hip, shoulder, head, front, arms, legs, wall, seat, fingers, towel, curve } = stretchPose(id,t);
  const leg = ([hip,knee,ankle,toe]) => <Leg {...{hip,knee,ankle,toe}} />;
  const arm = ([shoulder,elbow,wrist]) => <Arm {...{shoulder,elbow,wrist}} />;
  return <>
    <ellipse cx="110" cy="163" rx="86" ry="4" fill="#cfd6ea" />
    <path d="M18 162H202" stroke="#aab4d0" strokeWidth="1.3"/>
    {wall && <path d={`M${wall} 14V162`} stroke="#8b99b8" strokeWidth="5" strokeLinecap="round" />}
    {seat && <g>
      <path d={`M${seat[0]+6} 162V${seat[2]}H${seat[1]-6}V162`} stroke="#7785a3" fill="none" strokeWidth="4" />
      <rect x={seat[0]} y={seat[2]-3} rx="3" width={seat[1]-seat[0]} height="7" fill="#364059" />
    </g>}
    <g className={front ? "" : "far-side"}>{leg(legs[0])}{!front && arm(arms[0])}</g>
    {leg(legs[1])}
    <Athlete {...{hip,shoulder,head,front,curve}} />
    {front && arm(arms[0])}{arm(arms[1])}
    {id === "prayer" && <path d={`M108 ${arms[0][2][1]}v-9m4 9v-9`} stroke="#cf865d" strokeWidth="3.8" strokeLinecap="round"/>}
    {id === "palm" && <path d={`M${arms[0][1]}L${arms[0][2]}`} stroke="#ffcfab" strokeWidth="2.8"/>}
    {fingers && <polyline points={fingers.join(" ")} stroke="#bd7957" strokeWidth="5" strokeLinecap="round"/>}
    {towel && <polyline points={towel.join(" ")} stroke="#717ac3" fill="none" strokeWidth="4" strokeLinejoin="round"/>}
  </>;
}

export default function StretchDemo({ id, side, holding }) {
  const clip = stretchFilms[id];
  const name = library[id].name;
  if (clip) return <div className="stretch-demo filmed">
    {holding ? <img src={`./forms/stretch/${clip}.jpg`} alt={name} />
      : <Player key={clip} name={name} id={clip} stretch />}
    {side && !library[id].both && <small>Follow the side shown on your timer.</small>}
  </div>;
  const mirror = (side === "Right") !== ["shoulders","triceps","biceps","sides","chairsides","crescent","shift"].includes(id);
  return <div className="stretch-demo">
    <svg className="motion" viewBox="0 -24 220 198" role="img" aria-label={library[id].name}>
      <g transform={mirror ? "translate(220 0) scale(-1 1)" : undefined}><StretchPose id={id} t={1} /></g>
    </svg>
    <small>Position guide</small>
  </div>;
}
