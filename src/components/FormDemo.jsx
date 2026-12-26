import { referenceFor } from "../data/references.js";
import { useEffect, useRef, useState } from "react";
import { fullName } from "../data/exercises.js";
import { filmFor } from "../data/films.js";
import { IconPlay } from "./icons.jsx";
import "./form-demo.css";

import { basicRig } from "../form/registry.js";
import Form3D from "./Form3D.jsx";

export default function FormDemo(props) {
  const rig=basicRig(props.e);
  return rig ? <DemoChoice key={rig.id} {...props} rig={rig} /> : <Video {...props} />;
}

function DemoChoice({rig, ...props}) {
  const [show3D,set3D]=useState(true);
  return <>
    <div className="demo-choice" role="group" aria-label="Demonstration">
      <button aria-pressed={show3D} onClick={()=>set3D(true)}>3D view</button>
      <button aria-pressed={!show3D} onClick={()=>set3D(false)}>Video</button>
    </div>
    {show3D ? <Form3D rig={rig} onVideo={()=>set3D(false)}/> : <Video {...props} playRequested={false}/>}
  </>;
}

function Video({ e, playRequested = false }) {
  if (e.custom) return null;
  const film = filmFor(e);
  if (film) return <Player key={e.id} name={fullName(e)} id={film.id} />;
  const source = referenceFor(e);
  if (!source) return <p className="muted small">No video for this variation yet.</p>;
  return <YouTubeDemo key={e.id} name={fullName(e)} source={source} playRequested={playRequested} />;
}

// Browsing exercises, opening stats and viewing tips must never contact YouTube.
// Mount the isolated player only on a specific Play action. Unmount to stop it.
function YouTubeDemo({ name, source, playRequested }) {
  const [active, setActive] = useState(playRequested && navigator.onLine);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => {
      setOnline(navigator.onLine);
      if (!navigator.onLine) setActive(false);
    };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return <div className="form-demo online-demo">
    {active && online ? <>
      <iframe title={name + " demonstration on YouTube"}
        src={`https://www.youtube-nocookie.com/embed/${source.videoId}?playsinline=1&autoplay=1&rel=0`}
        referrerPolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      <div className="film-info"><details><summary>Source · YouTube</summary>{source.channel}</details>
        <button onClick={() => setActive(false)}>Close video</button>
      </div>
    </> : <button className="demo-start" disabled={!online} onClick={() => setActive(true)}>
      <span><IconPlay size={24} /></span>
      <b>{online ? "Play video" : "Connect to watch"}</b>
      <small>YouTube · Plays here</small>
    </button>}
  </div>;
}

export function Player({ name, id, stretch = false }) {
  const path = `./forms/${stretch ? "stretch/" : ""}${id}`;
  const studio = String(id).startsWith("ym");
  const archive = String(id).startsWith("d");
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  const play = () => ref.current.play().catch(() => setPlaying(false));
  function seek(seconds) {
    ref.current.pause();
    ref.current.currentTime = seconds;
    setTime(seconds);
  }
  if (failed) return <button className="filter-btn" onClick={() => setFailed(false)}>Video unavailable · Retry</button>;
  return <div className="form-demo">
    <video ref={ref} muted playsInline loop={!stretch} preload={stretch ? "metadata" : "auto"} poster={path + ".jpg"}
      aria-label={name + " demonstration"}
      src={path + ".mp4"}
      onLoadedMetadata={event => {
        setLength(event.currentTarget.duration);
        event.currentTarget.playbackRate = slow ? 0.5 : 1;
        if (!stretch && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) play();
      }}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onError={() => { setPlaying(false); setFailed(true); }} />
    <div className="film-controls">
      <button onClick={() => playing ? ref.current.pause() : play()}>{playing ? "Pause" : "Play"}</button>
      <input type="range" aria-label="Video position" min="0" max={length} step="0.01"
        style={{"--played":length ? 100*time/length+"%" : "0%"}}
        value={time} disabled={!length} onChange={event => seek(event.target.valueAsNumber)} />
      <button aria-label="Slow motion" aria-pressed={slow} onClick={() => {
        ref.current.playbackRate = slow ? 1 : 0.5;
        setSlow(!slow);
      }}>½× Slow</button>
    </div>
    <div className="film-info">
      <span>{time.toFixed(1)} / {length.toFixed(1)} s</span>
      {studio ? <a href="https://ymove.app/exercise-api" target="_blank" rel="noopener noreferrer">Exercise video by Your Move</a>
        : <a href="./forms/credits.txt" target="_blank" rel="noopener noreferrer">{archive ? "DVIDS · Credits" : "Goulart · wger · CC BY-SA 4.0"}</a>}
      {archive && <details><summary>Disclaimer</summary>The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.</details>}
    </div>
  </div>;
}
