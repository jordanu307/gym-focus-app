import { useState } from "react";
import Sheet from "./Sheet.jsx";
import Flipbook from "./Flipbook.jsx";
import { IconMinus, IconPlus } from "./icons.jsx";
import { fmtDuration } from "../lib/stats.js";

// After a set: check the count, add the weight, see each rep's depth.
export default function SetSheet({ review, setNumber, exercise, unit, lastWeight, onSave, onDiscard }) {
  const [actual, setActual] = useState(review.counted);
  const [weight, setWeight] = useState(lastWeight);
  const step = unit === "kg" ? 2.5 : 5;
  const s = review.summary;

  return (
    <Sheet title={`Set ${setNumber}`} onClose={null}>
      <div className="set-review">
        <p className="muted small sheet-sub"><span className={"dot plate-" + exercise.id} /> {exercise.name}</p>
        {review.frames.length > 0 && <Flipbook blobs={review.frames} className="set-flip" />}

        <div className="steppers">
          <Stepper label="Reps you did" value={actual} onChange={(v) => setActual(Math.max(0, v))} step={1}
            note={actual === review.counted ? "Matches the camera" : `Camera counted ${review.counted}`} />
          <Stepper label={`Weight (${unit})`} value={weight} onChange={(v) => setWeight(Math.max(0, v))} step={step}
            note={weight ? null : "Leave at 0 for bodyweight"} />
        </div>

        {review.reps.length > 0 && (
          <div className="rep-bars" aria-label="Depth of each rep">
            {review.reps.map((r) => (
              <div key={r.n} className="rep-bar">
                <div className={"bar" + (r.parallel ? " deep" : "")} style={{ height: `${Math.min(110, r.depth) * 0.55}px` }} />
                <span>{r.n}</span>
              </div>
            ))}
          </div>
        )}

        {s.reps > 0 && (
          <dl className="facts">
            <div><dt>Hit parallel</dt><dd>{s.parallelReps} of {s.reps}</dd></div>
            <div><dt>Avg depth</dt><dd>{s.avgDepth}%</dd></div>
            <div><dt>Rep quality</dt><dd>{s.avgScore}</dd></div>
            <div><dt>Set time</dt><dd>{fmtDuration(review.endedAt - review.startedAt, { seconds: true })}</dd></div>
          </dl>
        )}
        {s.rejected > 0 && <p className="muted small">{s.rejected} movement{s.rejected === 1 ? "" : "s"} didn't count (too shallow, too fast, or out of frame).</p>}

        <div className="sheet-actions">
          <button className="btn ghost" onClick={onDiscard}>Discard set</button>
          <button className="btn primary" onClick={() => onSave({ actual, weight })}>Save set</button>
        </div>
      </div>
    </Sheet>
  );
}

function Stepper({ label, value, onChange, step, note }) {
  return (
    <div className="stepper">
      <div className="stepper-label">{label}</div>
      <div className="stepper-row">
        <button className="icon-btn round" onClick={() => onChange(+(value - step).toFixed(1))} aria-label={`Less ${label}`}><IconMinus /></button>
        <input inputMode="decimal" value={value} aria-label={label}
          onChange={(e) => { const v = parseFloat(e.target.value); onChange(Number.isFinite(v) ? v : 0); }} />
        <button className="icon-btn round" onClick={() => onChange(+(value + step).toFixed(1))} aria-label={`More ${label}`}><IconPlus /></button>
      </div>
      {note && <div className="stepper-note">{note}</div>}
    </div>
  );
}
