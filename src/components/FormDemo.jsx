import { useRef, useState } from "react";
import { fullName } from "../data/exercises.js";
import { filmFor } from "../data/films.js";
import { basicRig } from "../form/registry.js";
import Form3D from "./Form3D.jsx";
import Thumb from "./Thumb.jsx";
import "./form-demo.css";

// Every built-in exercise shows our 3D athlete. Some also have a short video that's part of the app.
// Nothing here ever loads from another site.
export default function FormDemo({ e }) {
  const rig = basicRig(e), film = e.custom ? null : filmFor(e), [video, show] = useState(false);
  if (!rig) return null;
  return <>
    {film && <div className="demo-choice" role="group" aria-label="Demonstration">
      <button aria-pressed={!video} onClick={() => show(false)}>3D view</button>
      <button aria-pressed={video} onClick={() => show(true)}>Video</button>
    </div>}
    {video && film ? <Player key={e.id} name={fullName(e)} id={film.id} />
      : <Form3D key={rig.id} rig={rig} onVideo={film ? () => show(true) : null} fallback={film ? null : <div className="form-demo still"><Thumb e={e} size={220} /></div>} />}
  </>;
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
  if (failed) return <button className="filter-btn" onClick={() => setFailed(false)}>Try again</button>;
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
