import { useRef, useState } from "react";
import { fullName } from "../data/exercises.js";
import { filmFor } from "../data/films.js";
import Motion from "./Motion.jsx";
import "./form-demo.css";

export default function FormDemo({ e }) {
  const film = filmFor(e);
  const [diagram, toggle] = useState(false);
  if (film && !diagram) return <>
    <Player key={e.id} e={e} film={film} />
    <button className="text-btn" onClick={() => toggle(true)}>View illustrated movement</button>
  </>;
  return <>
    {film && <button className="text-btn" onClick={() => toggle(false)}>Back to video</button>}
    <div className={"how mc-" + e.muscle}>
    <span className="diagram-label">Movement sketch · variation may differ</span>
    <Motion key={e.id} e={e} label={`General movement sketch for ${e.name}`} />
  </div></>;
}

function Player({ e, film }) {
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
    <video ref={ref} muted playsInline loop preload="auto"
      aria-label={fullName(e) + " demonstration"}
      src={`./forms/${film.id}.mp4`}
      onLoadedMetadata={event => {
        setLength(event.currentTarget.duration);
        event.currentTarget.playbackRate = slow ? 0.5 : 1;
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) play();
      }}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onError={() => { setPlaying(false); setFailed(true); }} />
    <div className="film-controls">
      <button onClick={() => playing ? ref.current.pause() : play()}>{playing ? "Pause" : "Play"}</button>
      <input type="range" aria-label="Video position" min="0" max={length} step="0.01"
        value={time} disabled={!length} onChange={event => seek(event.target.valueAsNumber)} />
      <button aria-label="Slow motion" aria-pressed={slow} onClick={() => {
        ref.current.playbackRate = slow ? 1 : 0.5;
        setSlow(!slow);
      }}>½× Slow</button>
    </div>
    <div className="film-info">
      <span>{time.toFixed(1)} / {length.toFixed(1)} s</span>
      <a href="./forms/credits.txt" target="_blank" rel="noopener noreferrer">{film.author} · wger · CC BY-SA 4.0</a>
    </div>
  </div>;
}
