import { useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store.js";
import { IconPlay, IconPause, IconDots } from "./icons.jsx";

const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));

// `once` is the stretch player: move into the stretch, then stay there. `bare` keeps looping (warm-ups).
// Neither shows controls.
export default function Form3D({ rig:initialRig, onVideo, once=false, bare=false, paused=false, fallback }) {
  const [rig,setRig]=useState(initialRig);
  const preferred=useStore(s=>(s.profile.metrics??s.profile.coach?.metrics)?.gender==="female");
  const [female,setFemale]=useState(preferred);
  const [playing,setPlaying]=useState(()=>!matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [tools,showTools]=useState(false);
  const [moved,setMoved]=useState(false);
  const [slow,setSlow]=useState(false);
  const [status,setStatus]=useState("loading");
  const canvas=useRef(null), slider=useRef(null);
  const stretch=rig.motion==="stretch";
  const view=useRef({yaw:rig.angle,pitch:rig.pitch,zoom:1,cycle:stretch?(playing?(once?.02:.04):.5):.25,dirty:true});
  const drag=useRef(null);
  const id=rig.id;
  function change(fields){
    Object.assign(view.current,fields,{dirty:true});
  }
  useEffect(()=>{change({playing:playing&&!paused,slow,female});},[playing,slow,female,paused]);

  useEffect(()=>{
    let active=initialRig;
    let closed=false,render,frame,last=0;
    const el=canvas.current;
    const resize=new ResizeObserver(()=>change({}));
    const fail=()=>{if(!closed)setStatus("error");};
    function tick(now){
      if(closed)return;
      const v=view.current;
      const w=el.clientWidth,h=el.clientHeight;
      if(w&&h&&(v.dirty||v.playing)){
        if(v.playing)v.cycle=(v.cycle+Math.min(now-last,80)/(active.duration*(v.slow?2:1)))%1;
        if(once&&v.cycle>=.5){v.cycle=.5;v.playing=false;}
        try{
          render(active,v.female,v.cycle,v.yaw,v.pitch,v.zoom,w,h);
        }catch{fail();return;}
        if(slider.current){
          slider.current.value=Math.round(v.cycle*1000);
          slider.current.style.setProperty("--played", (v.cycle*100)+"%");
        }
        v.dirty=false;
      }
      last=now;
      frame=requestAnimationFrame(tick);
    }
    import("../form/stage.js").then(({stage,resolveTiming})=>{
      if(closed)return;
      active=resolveTiming({...initialRig});
      setRig(active);
      change({yaw:active.angle,pitch:active.pitch});
      render=stage(el);
      el.addEventListener("webglcontextlost",fail);
      resize.observe(el);
      setStatus("ready");
      tick(performance.now());
    }).catch(fail);
    return ()=>{
      closed=true;
      resize.disconnect();
      el.removeEventListener("webglcontextlost",fail);
      cancelAnimationFrame(frame);
      render?.dispose();
    };
  },[id]);
  useEffect(()=>{
    if(status==="error")view.current.playing=false;
  },[status]);
  if(status==="error"&&fallback)return fallback;
  if(status==="error")return <div className="form-demo">
    <p>3D isn’t available on this device.</p>
    <button className="filter-btn" onClick={onVideo}>Show video</button>
  </div>;

  const turn=(dx,dy)=>{setMoved(true);change({yaw:view.current.yaw+dx,pitch:clamp(view.current.pitch+dy,0,79)});};
  const zoom=by=>{setMoved(true);change({zoom:clamp(view.current.zoom*by,.7,2.3)});};
  const reset=()=>{setMoved(false);change({yaw:rig.angle,pitch:rig.pitch,zoom:1});};
  return <div className="form-demo form-rig">
    <div className="rig-stage">
      <canvas ref={canvas} tabIndex={0} aria-label={rig.name+" in 3D. Drag or use the arrow keys to rotate."}
        onPointerDown={e=>{
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current={x:e.clientX,y:e.clientY,id:e.pointerId};
        }}
        onPointerMove={e=>{
          if(drag.current?.id!==e.pointerId)return;
          turn((drag.current.x-e.clientX)*.65,(e.clientY-drag.current.y)*.43);
          drag.current={x:e.clientX,y:e.clientY,id:e.pointerId};
        }}
        onLostPointerCapture={()=>{drag.current=null;}}
        onKeyDown={e=>{
          const step={ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
          if(step){e.preventDefault();turn(...step);}
        }} />
      {status==="loading"&&<span role="status">Loading</span>}
      {moved&&<button className="view-reset" onClick={reset}>Reset view</button>}
    </div>
    {!once&&!bare&&<>
    <div className="film-controls">
      <button className="play-btn" aria-label={playing?"Pause":"Play"} onClick={()=>setPlaying(!playing)}>{playing?<IconPause size={22}/>:<IconPlay size={24}/>}</button>
      <input ref={slider} type="range" min="0" max="1000" defaultValue="250" aria-label={stretch?"Stretch position":"Rep position"}
        onChange={e=>{setPlaying(false);change({cycle:e.target.valueAsNumber/1000,playing:false});}}/>
      <button aria-label="Slow motion" aria-pressed={slow} onClick={()=>setSlow(!slow)}>½×</button>
      <button aria-label="View options" aria-expanded={tools} onClick={()=>showTools(!tools)}><IconDots size={22}/></button>
    </div>
    {tools && <div className="rig-tools">
      <div className="rig-model" role="group" aria-label="Figure">
        <button aria-pressed={!female} onClick={()=>setFemale(false)}>Male</button>
        <button aria-pressed={female} onClick={()=>setFemale(true)}>Female</button>
      </div>
      <button aria-label="Zoom out" onClick={()=>zoom(1/1.2)}>−</button>
      <button aria-label="Zoom in" onClick={()=>zoom(1.2)}>+</button>
    </div>}
    </>}
  </div>;
}
