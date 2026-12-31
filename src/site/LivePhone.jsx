// The phone at the top of the website. It works like the filming page in the app: tap Log, rest, get counted back in.
import { useEffect, useMemo, useRef, useState } from "react";
import Form3D from "../components/Form3D.jsx";
import Thumb from "../components/Thumb.jsx";
import { IconCheck } from "../components/icons.jsx";
import { findExercise } from "../data/exercises.js";
import { rigFor } from "../form/catalog.js";
import { useNow } from "../lib/time.js";
import { fmtClock } from "../lib/stats.js";
import "../screens/film.css";

const LIFTS = [["squat-bb", "205 lb × 5"], ["curl-db", "30 lb × 10"], ["deadlift", "225 lb × 5"]];
const SETS = 3, REST = 9;

export default function LivePhone() {
  const now = useNow(200);
  const [started] = useState(() => Date.now() - 754e3);
  const [at, move] = useState({ lift: 0, set: 1 });
  const [rest, setRest] = useState(null), [pop, setPop] = useState(null), [go, setGo] = useState(false);
  const [id, words] = LIFTS[at.lift], e = findExercise(id), rig = useMemo(() => rigFor(e), [e]);
  // Off the screen, the 3D stops, so the rest of the page (and your battery) gets a break.
  const box = useRef(null), [seen, see] = useState(true);
  useEffect(() => { const eye = new IntersectionObserver(([x]) => see(x.isIntersecting)); eye.observe(box.current); return () => eye.disconnect(); }, []);
  const left = rest ? Math.max(0, rest - now) : 0, count = Math.ceil(left / 1000), ready = rest && left <= 5000 && left > 0;

  useEffect(() => { if (rest && left <= 0) { setRest(null); setGo(true); } }, [rest, left]);
  useEffect(() => { if (!go) return; const t = setTimeout(() => setGo(false), 1300); return () => clearTimeout(t); }, [go]);
  useEffect(() => { if (!pop) return; const t = setTimeout(() => setPop(null), 1300); return () => clearTimeout(t); }, [pop]);
  const log = () => {
    setPop(`Set ${at.set + 1} done`); setGo(false); setRest(Date.now() + REST * 1000);
    move(at.set + 1 < SETS ? { ...at, set: at.set + 1 } : { lift: (at.lift + 1) % LIFTS.length, set: 0 });
  };
  const clock = fmtClock(rest ? left : now - started);
  return <div className="phone live" ref={box}><div className="film-stage">
    <div className="live-3d" aria-hidden="true"><Form3D key={id} rig={rig} bare paused={!seen} fallback={<span />} /></div>
    <div className="film-shade" aria-hidden="true" />
    {rest && <svg className={"film-ring" + (left <= 5000 ? " ending" : "")} aria-hidden="true"><rect width="100%" height="100%" rx="36" pathLength="100" strokeDasharray="100 200" strokeDashoffset={100 - left / (REST * 10)} /></svg>}
    <div className="film-top"><div className={"film-clock" + (rest ? " resting" : "") + (rest && left <= 5000 ? " ending" : "")}><span className={rest ? "" : "rec"}>{rest ? "Rest" : "Filming"}</span><b>{clock}</b></div></div>
    {pop && <div className="film-pop" role="status"><i><IconCheck size={54} /></i><b>{pop}</b></div>}
    <div className="film-low"><div className="film-now">
      <Thumb e={e} size={60} />
      <div><b>{e.name}</b><span>Set {at.set + 1} of {SETS}<em>{words}</em></span><p className="film-sets" aria-hidden="true">{Array.from({ length: SETS }, (_, i) => <i key={i} className={i < at.set ? "done" : ""} />)}</p></div>
      {rest ? <button className="skip" onClick={() => { setRest(null); setGo(true); }}>Skip</button> : <button onClick={log} aria-label={`Log ${e.name}, set ${at.set + 1}`}>Log</button>}
    </div></div>
    {ready && <div className="ready full" aria-hidden="true"><i key={count} /><span>Get ready</span><b key={"n" + count}>{count}</b><div><strong>{e.name}</strong><em>{words}</em></div></div>}
    {go && <div className="ready full go" role="status"><i /><b>Go</b></div>}
  </div></div>;
}
