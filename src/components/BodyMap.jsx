// One half of each paired muscle, mirrored about the spine.
const common = {
  shoulders: "M147 65 Q124 65 120 94 Q130 94 140 86 Z",
  forearms: "M115 142 Q104 152 103 171 L96 194 L107 197 Q120 175 126 148 Z",
};
const front = {
  ...common,
  neck: "M168 46 L180 54 L180 66 L165 60 Z",
  chest: "M149 70 Q162 73 178 76 L178 103 Q160 112 143 100 L141 87 Z",
  biceps: "M121 96 L139 89 Q141 122 127 145 L115 139 Q120 119 121 96",
  sides: "M145 104 L157 109 L161 163 L151 171 Q153 139 145 104",
  quads: "M151 173 Q138 199 144 235 L149 272 Q157 284 169 275 L173 239 Z",
  inner: "M154 175 L178 196 L174 247 Q165 220 154 175",
};
const back = {
  ...common,
  neck: "M169 42 L180 47 L180 58 L166 62 Z",
  upper: "M166 62 L179 59 L178 144 Q165 124 151 135 L141 87 L149 66 Q160 64 166 62",
  triceps: "M121 96 L139 89 Q141 117 127 145 L115 139 Z",
  lower: "M151 137 Q165 126 178 148 L178 174 Q166 162 151 171 Z",
  glutes: "M149 174 Q165 162 178 178 L178 202 Q168 215 144 204 Z",
  hamstrings: "M144 207 Q167 217 177 206 L169 275 Q161 268 150 275 Z",
  calves: "M149 292 Q138 319 145 341 L150 361 L159 361 Q160 339 168 322 L166 294 Q159 303 149 292",
};
// Reuse the very same anatomy for recovery, targets and the exercise list.
export function Figure({ rear, state, compact, toggle, detail }) {
  const regions = detail || (rear ? back : front);
  return <>
    <path className="map-base" d="M162 26 Q161 6 180 6 Q199 6 198 26 L195 39 Q189 53 180 53 Q171 53 165 39 Z" />
    {[false, true].map(mirror => (
      <g key={String(mirror)} transform={mirror ? "translate(360 0) scale(-1 1)" : undefined}>
        <path className="map-base" d="M180 48 L169 42 L166 58 L144 65 Q121 65 119 98 L114 140 Q103 150 101 174 L94 194 L85 205 L85 216 L91 207 L87 225 Q95 234 103 219 L108 200 L127 150 L141 109 L150 145 L149 171 Q135 201 142 241 L148 281 Q137 314 142 337 L148 364 L146 376 L137 387 Q134 396 158 392 L162 378 L161 358 L170 318 L169 286 L177 231 L180 204 Z" />
        {!detail && !rear && [111,128,145].map(y => <rect className={"map-region " + state("sides")} onClick={compact ? undefined : () => toggle("sides")} data-area={compact ? undefined : "sides"} key={y} x="161" y={y} width="17" height="14" rx="4" />)}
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
    {["all", ...new Set([...Object.keys(front), ...Object.keys(back)])].map(area =>
      <symbol className="athlete-shape" key={area} id={"athlete-" + area} viewBox="78 0 204 400">
        <Figure compact rear={area in back && !(area in front)} state={id => id === area ? "chosen" : ""} />
      </symbol>
    )}
  </svg>;
}

// Front and back, side by side. Tap a muscle to pick it. `recent` areas (trained lately) are orange. The buttons under the picture do the same for keyboards.
export default function BodyMap({ selected, recent = [], toggle }) {
  const state = (id) => (selected.includes(id) ? "chosen" : recent.includes(id) ? "recent" : "");
  return <div className="body-map" aria-hidden="true">
    {[false, true].map((rear) => <svg key={String(rear)} viewBox="78 0 204 400"><Figure {...{ rear, state, toggle }} /></svg>)}
  </div>;
}
