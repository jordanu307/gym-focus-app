import { switchUnits } from "../lib/stats.js";

export default function Metrics({ fields, errors, change, gym }) {
  const us = fields.units === "us";
  const mass = us ? "lb" : "kg";
  const length = us ? "in" : "cm";
  const input = (key, label, whole = false) => <label key={key}>{label}
    <input inputMode={whole ? "numeric" : "decimal"} autoComplete="off"
      value={fields[key] ?? ""} placeholder="Optional" aria-invalid={!!errors[key]}
      onChange={e => change({ ...fields, [key]: e.target.value })} />
    {errors[key] && <small role="alert">{errors[key]}</small>}
  </label>;
  return <>
    <h2 className="display-md">Your measurements</h2>
    <p className="muted small">All optional. Saved on this device only, outside your workout exports. If you’re under 18, we suggest one set per move. Size helps check equipment and space.</p>
    <div className="plan-mode" role="group" aria-label="Measurement units">
      {["us", "metric"].map(unit => <button key={unit} aria-pressed={fields.units === unit}
        disabled={!!Object.keys(errors).length} onClick={() => change(switchUnits(fields, unit))}>
        {unit === "us" ? "ft · in · lb" : "cm · kg"}</button>)}
    </div>
    <div className="form metric-fields">
      {input("age", "Age in years", true)}
      {input("weight", "Weight (" + mass + ")")}
      {us ? <>{input("feet", "Height (ft)", true)}{input("inches", "Height (in)")}</> : input("height", "Height (cm)")}
    </div>
    <label className="set-row">Gender
      <select value={fields.gender || ""} onChange={event => change({...fields, gender: event.target.value})}>
        <option value="">Prefer not to say</option><option value="female">Female</option>
        <option value="male">Male</option><option value="other">Another gender</option>
      </select>
    </label>
    <small className="muted">Changes the illustrated athlete only. Videos show the original lifter.</small>
    <details>
    <summary>Check space and equipment{(errors.space || errors.capacity) && " · Check values"}</summary>
    <p className="muted small">If you have less clear floor length than your height, we’ll skip floor exercises.</p>
    <div className="form">{input("space", "Clear floor length (" + length + ")")}</div>
    {gym && <>
      <p className="muted small">Enter the lowest user-weight limit on your gym machines to screen them as a group. Check each machine’s label before use.</p>
      <div className="form">{input("capacity", "Machine user limit (" + mass + ")")}</div>
    </>}
    </details>
    <button className="text-btn" onClick={() => change({ units: fields.units })}>Clear measurements</button>
  </>;
}
