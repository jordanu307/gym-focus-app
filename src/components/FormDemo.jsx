import { referenceFor } from "../data/references.js";
import { useRef, useState } from "react";
import { fullName } from "../data/exercises.js";
import { filmFor } from "../data/films.js";

import "./form-demo.css";

export default function FormDemo({ e }) {
  const film = filmFor(e);
  if (!film) {
    if (e.custom) return null;
    const link = referenceFor(e);
    const query = encodeURIComponent(fullName(e) + " exercise proper form");
    return <a className="video-link" href={link?.url || "https://www.youtube.com/results?search_query=" + query}
      target="_blank" rel="noopener noreferrer">
      <span>{link ? "Watch on YouTube" : "Search YouTube"}<small>{link?.channel || "No matched video yet"}</small></span>↗
    </a>;
  }
  return <Player key={e.id} name={fullName(e)} id={film.id} />;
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
