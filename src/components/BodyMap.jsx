import { stretches } from "../data/stretches.js";

// One half of each paired muscle, mirrored about the spine. Labels provide
// larger touch targets and the same controls for keyboard and screen readers.
const common = {
  shoulders: "M147 65 Q124 65 120 94 Q130 94 140 86 Z",
  forearms: "M115 142 Q104 152 103 171 L96 194 L107 197 Q120 175 126 148 Z",
};
const front = {
  ...common,
  chest: "M149 70 Q162 73 178 76 L178 103 Q160 112 143 100 L141 87 Z",
  biceps: "M121 96 L139 89 Q141 122 127 145 L115 139 Q120 119 121 96",
  sides: "M145 104 L157 109 L161 163 L151 171 Q153 139 145 104",
  quads: "M151 173 Q138 199 144 235 L149 272 Q157 284 169 275 L173 239 Z",
  inner: "M154 175 L178 196 L174 247 Q165 220 154 175",
};
const back = {
  ...common,
  upper: "M169 47 L179 51 L178 144 Q165 124 151 135 L141 87 L149 66 Q166 61 169 47",
  triceps: "M121 96 L139 89 Q141 117 127 145 L115 139 Z",
  lower: "M151 137 Q165 126 178 148 L178 174 Q166 162 151 171 Z",
  glutes: "M149 174 Q165 162 178 178 L178 202 Q168 215 144 204 Z",
  hamstrings: "M144 207 Q167 217 177 206 L169 275 Q161 268 150 275 Z",
  calves: "M149 292 Q138 319 145 341 L150 361 L159 361 Q160 339 168 322 L166 294 Q159 303 149 292",
};
// Label side, vertical position, and end of the guide line.
const pins = {
  shoulders: [0, 55, 132, 80], chest: [1, 80, 201, 92],
  biceps: [0, 113, 128, 117], sides: [1, 139, 205, 140],
  forearms: [0, 169, 113, 165], inner: [1, 219, 190, 214],
  quads: [0, 255, 157, 246], upper: [1, 83, 198, 95],
  triceps: [0, 112, 129, 118], lower: [1, 143, 199, 152],
  glutes: [1, 205, 199, 192], hamstrings: [0, 249, 157, 239], calves: [1, 325, 206, 319],
};

// Reuse the very same anatomy for recovery, targets and the exercise list.
export function Figure({ rear, state, compact, toggle, detail }) {
  const regions = detail || (rear ? back : front);
  return <>
    <path className="map-base" d="M162 26 Q161 6 180 6 Q199 6 198 26 L195 39 Q189 53 180 53 Q171 53 165 39 Z" />
    {[false, true].map(mirror => (
      <g key={String(mirror)} transform={mirror ? "translate(360 0) scale(-1 1)" : undefined}>
        <path className="map-base" d="M180 48 L169 42 L166 58 L144 65 Q121 65 119 98 L114 140 Q103 150 101 174 L94 194 L85 205 L85 216 L91 207 L87 225 Q95 234 103 219 L108 200 L127 150 L141 109 L150 145 L149 171 Q135 201 142 241 L148 281 Q137 314 142 337 L148 364 L146 376 L137 387 Q134 396 158 392 L162 378 L161 358 L170 318 L169 286 L177 231 L180 204 Z" />
        {!detail && !rear && [111,128,145].map(y => <rect className={compact ? "map-region " + state("sides") : "map-detail"} key={y} x="161" y={y} width="17" height="14" rx="4" />)}
        {Object.entries(regions).map(([id, d]) => (
          <path key={id} data-area={compact ? undefined : id} data-muscle={detail ? id : undefined} d={detail ? d[1] : d} className={"map-region " + state(id)} onClick={compact ? undefined : () => toggle(id)} />
        ))}
        <path className="map-detail" d="M151 282 Q159 278 167 282 L164 292 Q158 296 153 292 Z" />
      </g>
    ))}
  </>;
}

// One SVG definition per region keeps a long exercise list light.
export function FigureSymbols() {
  return <svg width="0" height="0" style={{ position:"absolute" }} aria-hidden="true">
    {["all", ...Object.keys(pins)].map(area =>
      <symbol className="athlete-shape" key={area} id={"athlete-" + area} viewBox="78 0 204 400">
        <Figure compact rear={area in back && !(area in front)} state={id => id === area ? "chosen" : ""} />
      </symbol>
    )}
  </svg>;
}

export default function BodyMap({ rear, selected, history, toggle, compact = false }) {
  const regions = rear ? back : front;
  const state = id => selected.includes(id) ? "chosen" : history[id] ? "trained" : "";
  return (
    <div className={compact ? "target-body" : "body-map"}>
      <svg viewBox={compact ? "78 0 204 400" : "0 0 360 400"} aria-hidden="true">
        <Figure {...{ rear, state, compact, toggle }} />
        {!compact && Object.keys(regions).map(id => {
          const [right, y, x, end] = pins[id];
          return <g key={id} className={"map-guide " + state(id)}>
            <path d={`M${right ? 270 : 90} ${y} L${right ? 252 : 108} ${y} L${x} ${end}`} />
            <circle cx={x} cy={end} r="2.5" />
          </g>;
        })}
      </svg>
      {!compact && Object.keys(regions).map(id => {
        const [right, y] = pins[id];
        return <button key={id} className={"map-label " + state(id)} style={{ [right ? "right" : "left"]: 0, top: y / 4 + "%" }}
          aria-label={stretches[id].label} aria-pressed={selected.includes(id)} onClick={compact ? undefined : () => toggle(id)}>{stretches[id].label}</button>;
      })}
    </div>
  );
}
