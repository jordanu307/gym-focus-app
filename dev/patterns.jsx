// Dev page: every movement pattern, with real exercises from the library that use it, animated.
// Open with: npm run dev, then go to /dev/patterns.html
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "../src/styles.css";
import Motion from "../src/components/Motion.jsx";
import Thumb from "../src/components/Thumb.jsx";
import { PATTERNS, patternFor } from "../src/data/patterns.js";
import { EXERCISES, fullName } from "../src/data/exercises.js";

const only = new URLSearchParams(location.search).get("p");
const byPattern = {};
for (const e of EXERCISES) (byPattern[patternFor(e)] ??= []).push(e);

function examples(list) {
  // one per equipment type, so each kind of weight shows up
  const seen = new Set(), out = [];
  for (const e of list) if (!seen.has(e.equipment)) { seen.add(e.equipment); out.push(e); }
  return out.slice(0, 4);
}

function App() {
  const names = Object.keys(PATTERNS).filter((n) => !only || only.split(",").includes(n));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, 560px)", gap: 12, padding: 12 }}>
      {names.map((n) => (
        <div key={n} className="card" style={{ margin: 0 }}>
          <b>{n}</b> <span className="muted small">{(byPattern[n] || []).length} exercises</span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 8 }}>
            {examples(byPattern[n] || []).map((e) => (
              <div key={e.id} className={"mc-" + e.muscle}>
                <div style={{ height: 120 }}><Motion e={e} /></div>
                <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}><Thumb e={e} size={40} /><span className="small">{fullName(e)}</span></div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
