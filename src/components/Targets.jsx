import { useRef, useState } from "react";
import { regions, frontRegions, backRegions } from "../data/muscleRegions.js";
import { muscleFocus } from "../data/muscleFocus.js";
import { Figure } from "./BodyMap.jsx";
import { stretches } from "../data/stretches.js";

const areas = new Map(Object.entries(stretches).flatMap(([key, area]) =>
  area.targets.map(target => [target, key])
));

export function Athlete({ target }) {
  return <svg className="athlete" aria-hidden="true" viewBox="78 0 204 400">
    <use href={"#athlete-" + (areas.get(target) || "all")} />
  </svg>;
}

export function Targets({ e }) {
  const {title,primary,secondary}=muscleFocus(e);
  const map=useRef(null);
  const boxes=useRef({});
  const [zoom,setZoom]=useState(null);
  const selected=zoom?.id;
  function select(id){
    if(!id || id===selected)return setZoom(null);
    // Crop around one copy of the actual region, including a little context.
    if(!zoom)for(const region of [...primary,...secondary]){
      boxes.current[region]=map.current.querySelector(`[data-muscle="${region}"]`).getBBox();
    }
    const {x,y,width,height}=boxes.current[id];
    const w=Math.max(50,width*1.65,height*.84);
    setZoom({id,box:[x+width/2-w/2,y+height/2-w,w,w*2].join(" ")});
  }
  if(!primary.length)return <p className="muted small">No specific muscle listed</p>;
  const tone = id => primary.includes(id) ? "chosen" : secondary.includes(id) ? "trained" : "";
  const state = id => selected ? (id===selected ? tone(id) : "") : tone(id);
  const label = id => regions[id][0];
  const buttons = (ids,heading) => ids.length>0 && <div className="muscle-group">
    <small>{heading}</small>
    {ids.map(id=><button key={id} type="button" aria-pressed={selected===id}
      className={tone(id)} onClick={()=>select(id)}>{label(id)}</button>)}
  </div>;
  return <div className="targets" ref={map}>
    <div className="muscle-heading">
      <strong>{title}</strong>
      <button type="button" disabled={!selected} onClick={()=>select(null)}>{selected?"Show all":"Tap a muscle"}</button>
    </div>
    {[frontRegions,backRegions].map((detail,i)=>{
      const close=zoom && !detail[selected];
      const image=close?(frontRegions[selected]?frontRegions:backRegions):detail;
      return <div key={i} className="target-body">
        <svg viewBox={close?zoom.box:"78 0 204 400"} role="img"
          onClick={event=>{
            const id=event.target.dataset.muscle;
            if(close || selected)select(null);
            else if(id && tone(id))select(id);
          }}
          aria-label={close?"Close-up · "+label(selected):(i?"Back":"Front")+" · "+
            (Object.keys(detail).filter(state).map(label).join(", ")||"No highlights")}>
          <Figure compact rear={image===backRegions} detail={image} state={state}/>
        </svg>
      </div>;
    })}
    <div className="muscle-key">
      {buttons(primary,"Main focus")}
      {buttons(secondary,"Also works")}
    </div>
  </div>;
}
