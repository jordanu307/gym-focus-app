import { MeasureRow } from "./Wheel.jsx";

export default function Metrics({ fields, errors, change, gym, birthday = false }) {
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
    <h2 className="display-md">About you</h2>
    {!birthday && <div className="form metric-fields">{input("age", "Age in years", true)}</div>}
    <div className="lines">
      <MeasureRow kind="height" m={fields} change={change} />
      <MeasureRow kind="weight" m={fields} change={change} />
    </div>
    <label className="set-row">Gender
      <select value={fields.gender || ""} onChange={event => change({...fields, gender: event.target.value})}>
        <option value="">Prefer not to say</option><option value="female">Female</option>
        <option value="male">Male</option><option value="other">Another gender</option>
      </select>
    </label>
    <details>
    <summary>Space and machine limits{(errors.space || errors.capacity) && ": check these"}</summary>
    <div className="form">{input("space", "Clear floor length (" + length + ")")}</div>
    {gym && <>
      <div className="form">{input("capacity", "Machine user limit (" + mass + ")")}</div>
    </>}
    </details>
    <button className="text-btn" onClick={() => change({ units: fields.units })}>Clear measurements</button>
  </>;
}
