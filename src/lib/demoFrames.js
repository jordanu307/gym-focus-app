// ?demo only: draws sample timelapses for the demo workouts (saved once in IndexedDB), so the
// feed, the profile grid and the player have something to show without filming.
import { getState } from "./store.js";
import { loadCover, saveChunk } from "./frames.js";

import { drawStamp } from "./timelapse.js";
import { findExercise, fullName } from "../data/exercises.js";
import { fmtClock, workoutMs } from "./stats.js";

import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { Pose } from "../components/Motion.jsx";

// Render the actual exercise and its equipment in sample clips. Never process
// someone's camera recording here. Reuse image poses across the sample history.
function illustrator() {
  const node = document.createElement("div");
  const root = createRoot(node);
  const cache = new Map();
  const css = [...document.styleSheets].flatMap(sheet => {
    try { return [...sheet.cssRules].filter(r => r.selectorText?.startsWith(".motion ")).map(r => r.cssText); }
    catch { return []; }
  }).join("\n");
  const theme = getComputedStyle(document.documentElement);
  return {
    dispose: () => root.unmount(),
    async draw(g, e, phase) {
      const key = e.id + "/" + phase;
      if (!cache.has(key)) {
        flushSync(() => root.render(createElement(Pose,{e, k:phase/5, wide:true})));
        const svg = node.firstChild.cloneNode(true);
        svg.setAttribute("width","800");
        svg.setAttribute("height","800");
        svg.style.setProperty("--mc",theme.getPropertyValue("--m-"+e.muscle) || "#4954cc");
        const style = document.createElementNS(svg.namespaceURI, "style");
        style.textContent = css;
        svg.prepend(style);
        const img = new Image();
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
        await img.decode();
        cache.set(key,img);
      }
      const bg = g.createLinearGradient(0,0,0,640);
      bg.addColorStop(0,"#dee3f5"); bg.addColorStop(.67,"#fafaff"); bg.addColorStop(1,"#c9cfdf");
      g.fillStyle = bg; g.fillRect(0,0,360,640);
      g.fillStyle = "#545877"; g.font = '700 13px "Archivo Variable", sans-serif';
      g.fillText("SPOTTER     /     DEMO",20,168);
      g.drawImage(cache.get(key),10,173,340,340);
    },
  };
}


export async function seedDemoFrames(workouts) {
  try { await Promise.all(["700 20px \"Archivo Variable\"", "600 15px \"Archivo Variable\"", "800 20px \"Archivo Variable\""].map((f) => document.fonts.load(f))); } catch { /* fonts optional */ }
  const c = document.createElement("canvas");
  c.width = 720; c.height = 1280;
  const g = c.getContext("2d");
  g.scale(2,2);
  const art = illustrator();
  try {
    for (const w of workouts) {
      if (!w.id.startsWith("demo-")) continue;
      const version = "spotter.demo.hd2." + (getState().profile.coach?.metrics?.gender || "default") + "." + w.id;
      if (!w.timelapse?.frames || (localStorage.getItem(version) && await loadCover(w.id).catch(() => null))) continue;
      const blobs = [];
      const total = w.timelapse.frames;
      for (let i = 0; i < total; i++) {
        const exIdx = Math.min(w.exercises.length - 1, Math.floor((i / total) * w.exercises.length));
        const ex = w.exercises[exIdx];
        const e = findExercise(ex.exId);
        const per = total / w.exercises.length;
        const setIdx = Math.min(ex.sets.length - 1, Math.floor(((i - exIdx * per) / per) * ex.sets.length));
        const s = ex.sets[setIdx];
        await art.draw(g, e, Math.round(5 - Math.abs(5 - 10 * ((i / per) % 1))));
        drawStamp(g, 360, 640, {
          title: fullName(e),
          detail: `Set ${setIdx + 1} of ${ex.sets.length}, ${s.weight} lb × ${s.reps}`,
          clock: fmtClock((i / total) * workoutMs(w)),
        });
        blobs.push(await new Promise((r) => c.toBlob(r, "image/jpeg", 0.9)));
      }
      for (let k = 0; k * 20 < blobs.length; k++) await saveChunk(w.id, k, blobs.slice(k * 20, k * 20 + 20));
      localStorage.setItem(version, "1");
    }
  } finally { art.dispose(); }
}
