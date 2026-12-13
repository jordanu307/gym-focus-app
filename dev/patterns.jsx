// Dev page: every movement pattern at the start, middle and end of a rep, plus the live animation.
// Open with: npm run dev, then go to /dev/patterns.html
import { createRoot } from "react-dom/client";
import "@fontsource-variable/archivo/wdth.css";
import "../src/styles.css";
import Motion, { Pose } from "../src/components/Motion.jsx";
import { PATTERNS } from "../src/data/patterns.js";

const muscleOf = (n) => (/squat|dead|rdl|good|swing|lunge|step|leg|bridge|calf|jump|clean|snatch|run|bike|rower|carry/.test(n) ? "legs"
  : /row|pull|face|shrug/.test(n) ? "back" : /curl|push|ext|skull|kick|dip/.test(n) ? "arms" : /ohp|press|raise/.test(n) ? "shoulders"
  : /crunch|sit|plank|twist|roll/.test(n) ? "core" : "chest");

function App() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, 300px)", gap: 12, padding: 12 }}>
      {Object.keys(PATTERNS).map((n) => {
        const e = { id: "p-" + n, name: n, pattern: n, muscle: muscleOf(n), equipment: "" };
        return (
          <div key={n} className="card" style={{ margin: 0 }}>
            <b>{n}</b>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4 }}>
              {[0, 0.5, 1].map((k) => <span key={k} className={"thumb mc-" + e.muscle} style={{ width: 64, height: 64 }}><Pose e={e} k={k} /></span>)}
              <span className={"mc-" + e.muscle} style={{ width: 64, height: 64, display: "block" }}><Motion e={e} /></span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
