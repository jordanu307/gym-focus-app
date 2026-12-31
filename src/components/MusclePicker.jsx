// Pick muscles by touching a body. BodyMuscles is the whole body, front and back. MuscleParts is the close-up of one
// muscle, where each part (long head, short head...) has its own color. MuscleSheet puts them together for filters.
import { useId, useState } from "react";
import { Figure } from "./BodyMap.jsx";
import Sheet from "./Sheet.jsx";
import { regions, frontRegions, backRegions } from "../data/muscleRegions.js";
import { CLOSE, GROUPS, groupColor, groupLabel, partShapes, regionGroup } from "../data/groups.js";
import { findSpot } from "../data/spots.js";
import { haptic } from "../lib/haptics.js";
import { IconArrowLeft, IconCheck } from "./icons.jsx";
import "./muscle-picker.css";

const VIEWS = [["Front", frontRegions], ["Back", backRegions]];

// value: the picked groups. Untouched muscles keep a soft tint of their own color, so you can see what's there.
// parts: with exact parts picked, only those light up inside their muscle.
export function BodyMuscles({ value, onTap, parts = [] }) {
  const mine = parts.map(findSpot).filter(Boolean);
  const lit = (id, g) => { const own = mine.filter((s) => s.muscle === g); return value.includes(g) && (!own.length || own.some((s) => s.regions.includes(id))); };
  const tap = (event) => { const group = regionGroup(event.target.dataset?.muscle); if (group) { haptic(); onTap(group); } };
  return <div className="body-pick" aria-hidden="true">{VIEWS.map(([name, detail], i) =>
    <figure key={name}><svg viewBox="78 0 204 400" onClick={tap}><Figure compact rear={i === 1} detail={detail} state={(id) => { const g = regionGroup(id); return groupColor(g) + (lit(id, g) ? " on" : ""); }} /></svg><figcaption>{name}</figcaption></figure>)}</div>;
}

// The parts of one muscle: a close-up you can tap, and the same parts by name underneath.
export function MuscleParts({ muscle, value, change, children }) {
  const clip = useId(), shapes = partShapes(muscle), close = CLOSE[muscle];
  const flip = (id) => { haptic(); change(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]); };
  const some = shapes.some((s) => value.includes(s.id));
  return <div className="parts">
    <div className={"parts-view" + (close.front && close.back ? " two" : "")} aria-hidden="true">
      {VIEWS.map(([name, detail], i) => { const box = close[name.toLowerCase()]; return box && <figure key={name}>
        <svg viewBox={box.join(" ")} style={{ aspectRatio: box[2] + "/" + box[3] }}>
          <Figure compact rear={i === 1} detail={detail} state={() => ""} />
          {[0, 1].map((side) => <g key={side} transform={side ? "translate(360 0) scale(-1 1)" : undefined}>
            {shapes.map((s, n) => s.regions.filter((r) => detail[r]).map((r) => <g key={s.id + r} clipPath={s.cut ? `url(#${clip}-${s.id})` : undefined}>
              <path d={regions[r][1]} className={"part p" + n + (value.includes(s.id) ? " on" : some ? " off" : "")} onClick={() => flip(s.id)} /></g>))}
          </g>)}
          <defs>{shapes.filter((s) => s.cut).map((s) => <clipPath key={s.id} id={`${clip}-${s.id}`}><rect x="0" width="360" y={s.cut[0]} height={s.cut[1] - s.cut[0]} /></clipPath>)}</defs>
        </svg>{close.front && close.back && <figcaption>{name}</figcaption>}</figure>; })}
    </div>
    <div className="parts-list" role="group" aria-label={groupLabel(muscle) + " parts"}>{children}
      {shapes.map((s, n) => <button key={s.id} aria-pressed={value.includes(s.id)} onClick={() => flip(s.id)}><i className={"p" + n} aria-hidden="true" />{s.label}<span className="box-mark" aria-hidden="true">{value.includes(s.id) && <IconCheck size={16} />}</span></button>)}</div>
  </div>;
}

// Choosing muscles for a list of exercises. Tap the body to zoom in, pick parts or keep all of it, then go back for more.
export function MuscleSheet({ groups, parts, change, count, onClose }) {
  const [zoom, setZoom] = useState(groups.length === 1 && groups[0] !== "cardio" ? groups[0] : null);
  const drop = (g) => change({ groups: groups.filter((x) => x !== g), parts: parts.filter((id) => findSpot(id)?.muscle !== g) });
  const open = (g) => {
    if (g === "cardio") return groups.includes(g) ? drop(g) : change({ groups: [...groups, g], parts });
    if (!groups.includes(g)) change({ groups: [...groups, g], parts });
    setZoom(g);
  };
  const mine = parts.filter((id) => findSpot(id)?.muscle === zoom);
  return <Sheet tall title={zoom ? groupLabel(zoom) : "Muscles"} onClose={onClose}
    foot={<div className="foot-row last-big">{zoom ? <button className="btn panel" onClick={() => { haptic(); setZoom(null); }}><IconArrowLeft size={20} /> Body</button>
      : <button className="btn panel" disabled={!groups.length} onClick={() => { haptic(); change({ groups: [], parts: [] }); }}>Clear</button>}
      <button className="btn accent" onClick={onClose}>{count === 1 ? "Show 1 exercise" : `Show ${count} exercises`}</button></div>}>
    {zoom ? <div className="zoomed" key={zoom}><MuscleParts muscle={zoom} value={parts} change={(list) => change({ groups, parts: list })}>
      <button aria-pressed={!mine.length} className="whole" onClick={() => { haptic(); if (mine.length) change({ groups, parts: parts.filter((id) => !mine.includes(id)) }); else { drop(zoom); setZoom(null); } }}>All {groupLabel(zoom).toLowerCase()}<span className="box-mark" aria-hidden="true">{!mine.length && <IconCheck size={16} />}</span></button>
    </MuscleParts></div> : <>
      <BodyMuscles value={groups} onTap={open} />
      <div className="group-chips" role="group" aria-label="Muscles">{GROUPS.map((g) => <button key={g.id} className={groupColor(g.id)} aria-pressed={groups.includes(g.id)} onClick={() => { haptic(); open(g.id); }}><i aria-hidden="true" />{g.label}</button>)}</div>
    </>}
  </Sheet>;
}
