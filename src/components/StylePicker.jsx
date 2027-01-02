// How the sets in your plan are done. The little bars are the sets of one exercise, and how tall they are is the weight.
import { Screen } from "./Sheet.jsx";
import { useStore, updateProfile } from "../lib/store.js";
import { styleOf, stylesFor } from "../lib/styles.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck } from "./icons.jsx";

const Bars = ({ style }) => <span className={"style-bars s-" + style.id} aria-hidden="true">{style.bars.map((h, i) => <i key={i} style={{ height: h * 100 + "%" }} />)}</span>;

export default function StylePicker({ onClose }) {
  const profile = useStore((s) => s.profile), now = styleOf(profile);
  return <Screen title="Training style" className="style-page" onBack={onClose} foot={<button className="btn accent wide" onClick={onClose}>Done</button>}>
    <div className="split-list" role="radiogroup" aria-label="Training style">{stylesFor(profile).map((s) => <button key={s.id} role="radio" aria-label={s.name} aria-checked={now.id === s.id} onClick={() => { haptic(); updateProfile({ style: s.id }); }}>
      <span><Bars style={s} /><b>{s.name}</b><i className="round-mark" aria-hidden="true">{now.id === s.id && <IconCheck size={16} />}</i></span>
      <small>{s.line}</small></button>)}</div>
  </Screen>;
}
