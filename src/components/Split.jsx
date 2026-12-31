// How the work was shared between muscles: one colored bar each, in percent.
import { muscleSplit } from "../lib/strength.js";

export default function Split({ groups }) {
  const list = muscleSplit(groups);
  return <ul className="split">{list.map((g) => <li key={g.id}>
    <span>{g.name}</span><i aria-hidden="true"><i className={"bg-" + g.id} style={{ width: (100 * g.pct) / list[0].pct + "%" }} /></i><b>{g.pct}%</b>
  </li>)}</ul>;
}
