// Spotter's color icons: flat shapes with one darker shade, drawn for this app on a 32×32 grid.
const C = {
  orange: ["#ff9a3d", "#e8740c", "#ffd08a"], yellow: ["#ffc93d", "#e59a00", "#fff0b8"], green: ["#43cf7f", "#1f9c55", "#c5f5d8"],
  blue: ["#4aa8ff", "#1c7bd9", "#cfe8ff"], pink: ["#ff77ad", "#dd3f7f", "#ffd6e6"], teal: ["#2fcabf", "#0f948c", "#c4f4f0"],
  violet: ["#8b78ff", "#5a44ea", "#ddd7ff"], red: ["#ff6d6d", "#d63c4c", "#ffd3d3"], grey: ["#b7bbcd", "#8a8fa6", "#e3e5ee"], navy: ["#4a5075", "#2f3454", "#8f95bb"],
};
const K = "none";
// Five bars, the first n filled: how long you've been lifting.
const bars = (n) => (a) => <>{[0, 1, 2, 3, 4].map((i) => <rect key={i} x={2.5 + i * 5.6} y={22 - i * 4.4} width="4.6" height={6 + i * 4.4} rx="1.7" fill={i < n ? a : "currentColor"} opacity={i < n ? 1 : .18} />)}</>;
const SHAPES = {
  level1: bars(1), level2: bars(2), level3: bars(3), level4: bars(4), level5: bars(5),
  flame: (a, b, c) => <><path fill={a} d="M16 29c6 0 10-4 10-9.6 0-6-4.5-9-6-15.4-3.4 2.2-4.7 5-4.7 8-1.5-1-2.7-3-3-5C8.5 10 6 14.2 6 19.4 6 25 10 29 16 29z" /><path fill={c} d="M16 29c3 0 5.2-2 5.2-5 0-3.2-2.7-4.8-3.7-8-2.7 1.8-6.7 4.6-6.7 8.2 0 2.9 2.2 4.8 5.2 4.800z" /></>,
  bolt: (a, b, c) => <><path fill={b} d="M19.5 3 6 18.500h8.500L12 30l14-16.500h-8.500z" /><path fill={a} d="M18.5 2 5 17.500h8.500L11 29l14-16.500h-8.500z" /><path fill={c} d="M16.3 6.5 9 15h3.200z" /></>,
  medal: (a, b, c) => <><path fill="#ff6d6d" d="M8 2h7l3 9h-6z" /><path fill="#4aa8ff" d="M24 2h-7l-3 9h6z" /><circle cx="16" cy="20" r="9.5" fill={b} /><circle cx="16" cy="19" r="9.5" fill={a} /><path fill={c} d="m16 13.3 1.7 3.5 3.8.5-2.8 2.7.7 3.8-3.4-1.8-3.4 1.8.7-3.8-2.8-2.7 3.8-.5z" /></>,
  trophy: (a, b, c) => <><path fill={K} stroke={b} strokeWidth="2.6" d="M9 7H4.500c0 5 2 7.5 5.5 8M23 7h4.500c0 5-2 7.5-5.5 8" /><path fill={a} d="M8 4h16v8.500a8 8 0 0 1-16 0z" /><path fill={c} d="M11 6.500h2.600v7.800c-1.6-.6-2.6-2-2.6-4z" /><path fill={b} d="M14.5 20h3v4h-3z" /><rect x="9.5" y="24" width="13" height="4.5" rx="1.6" fill={b} /></>,
  target: (a, b, c) => <><circle cx="16" cy="16" r="13" fill={a} /><circle cx="16" cy="16" r="9" fill="#fff" /><circle cx="16" cy="16" r="5" fill={a} /><path stroke={b} strokeWidth="2.4" strokeLinecap="round" d="m16 16 9.5-9.5" /><path fill="#ffc93d" d="m23 6 3-4 1 3 3 1-4 3h-3z" /></>,
  calendar: (a, b, c) => <><rect x="3.5" y="6" width="25" height="23" rx="5" fill={c} /><path fill={a} d="M3.5 11a5 5 0 0 1 5-5h15a5 5 0 0 1 5 5v2h-25z" /><path stroke={b} strokeWidth="3" strokeLinecap="round" d="M10 3.500v4M22 3.500v4" /><path stroke={b} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill={K} d="m11.5 20.5 3.2 3.2 6-6.2" /></>,
  dumbbell: (a, b, c) => <><rect x="9" y="14" width="14" height="4.5" fill={b} /><rect x="6" y="7" width="6" height="18.5" rx="2.5" fill={a} /><rect x="20" y="7" width="6" height="18.5" rx="2.5" fill={a} /><rect x="2" y="11" width="5" height="10.5" rx="2" fill={b} /><rect x="25" y="11" width="5" height="10.5" rx="2" fill={b} /><path stroke={c} strokeWidth="1.8" strokeLinecap="round" d="M8.5 10v6M22.5 10v6" /></>,
  body: (a, b, c) => <><circle cx="16" cy="6.5" r="4" fill={a} /><path fill={a} d="M8 14c0-2 1.5-3.2 3.5-3.200h9c2 0 3.5 1.2 3.5 3.200l1.5 8.2-3 .5L21 16v13.500h-4l-1-8-1 8h-4V16l-1.5 6.7-3-.5z" /><path fill={c} d="M12 12.500h3.500v3.700C13 16.2 12 15 12 12.500zM20 12.500h-3.500v3.700c2.5 0 3.5-1.2 3.5-3.700z" /></>,
  chart: (a, b, c) => <><rect x="3" y="17" width="7" height="12" rx="2" fill={c} /><rect x="12.5" y="10" width="7" height="19" rx="2" fill={a} /><rect x="22" y="3.5" width="7" height="25.5" rx="2" fill={b} /></>,
  ruler: (a, b, c) => <g transform="rotate(-45 16 16)"><rect x="1" y="10.5" width="30" height="11" rx="2.5" fill={a} /><path stroke={c} strokeWidth="2" strokeLinecap="round" d="M6 11.500v4M11 11.500v6M16 11.500v4M21 11.500v6M26 11.500v4" /></g>,
  house: (a, b, c) => <><path fill={c} d="M6 14h20v13.500a1.5 1.5 0 0 1-1.5 1.500h-17A1.5 1.5 0 0 1 6 27.500z" /><path fill={a} d="M16 3 2.5 14.300l2 2.400L16 7.200l11.5 9.5 2-2.400z" /><rect x="12.5" y="18.5" width="7" height="10.5" rx="1.5" fill={b} /></>,
  suitcase: (a, b, c) => <><path fill={K} stroke={b} strokeWidth="2.6" d="M11.5 9V5.800c0-1 .8-1.8 1.8-1.800h5.400c1 0 1.8.8 1.8 1.800V9" /><rect x="3" y="8.5" width="26" height="19.5" rx="4.5" fill={a} /><path fill={b} d="M8 8.500h3V28H8zM21 8.500h3V28h-3z" /><rect x="13.5" y="15" width="5" height="4" rx="1.3" fill={c} /></>,
  rack: (a, b, c) => <><path fill={b} d="M6 3h3v26H6zM23 3h3v26h-3z" /><path fill={b} d="M3 27h9v2.500H3zM20 27h9v2.500h-9z" /><rect x="2" y="11.5" width="28" height="2.4" rx="1.2" fill={c} /><rect x="2.5" y="6.5" width="3.6" height="12.5" rx="1.6" fill={a} /><rect x="26" y="6.5" width="3.6" height="12.5" rx="1.6" fill={a} /></>,
  heart: (a, b, c) => <><path fill={a} d="M16 28.500C7 21.5 3 17.3 3 11.6 3 7.5 6 5 9.3 5c2.7 0 5 1.4 6.7 4 1.7-2.6 4-4 6.7-4C26 5 29 7.5 29 11.600c0 5.7-4 9.9-13 16.900z" /><path fill={K} stroke={c} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M4.5 16.500h6l2.5-5 4 9 2.5-4H27" /></>,
  band: (a, b, c) => <><path fill={K} stroke={b} strokeWidth="5" strokeLinecap="round" d="M7 9c6 9 12 9 18 0" /><path fill={K} stroke={a} strokeWidth="5" strokeLinecap="round" d="M7 23c6-9 12-9 18 0" /><rect x="2.5" y="4.5" width="6.5" height="8" rx="2.5" fill={c} /><rect x="23" y="4.5" width="6.5" height="8" rx="2.5" fill={c} /><rect x="2.5" y="19.5" width="6.5" height="8" rx="2.5" fill={c} /><rect x="23" y="19.5" width="6.5" height="8" rx="2.5" fill={c} /></>,
  clock: (a, b, c) => <><circle cx="16" cy="17" r="12.5" fill={a} /><circle cx="16" cy="17" r="8.8" fill="#fff" /><path stroke={b} strokeWidth="2.6" strokeLinecap="round" d="M16 12v5l3.5 2.300M12.5 2.500h7" /></>,
  camera: (a, b, c) => <><path fill={b} d="M11 5h10l2 4H9z" /><rect x="2.5" y="8" width="27" height="19.5" rx="5" fill={a} /><circle cx="16" cy="17.5" r="6.5" fill="#fff" /><circle cx="16" cy="17.5" r="4" fill={b} /><circle cx="25" cy="12.5" r="1.5" fill={c} /></>,
  star: (a, b, c) => <><path fill={b} d="m16 4 3.9 8 8.8 1.3-6.4 6.2 1.5 8.700L16 24.100l-7.8 4.1 1.5-8.700L3.3 13.3 12.1 12z" /><path fill={a} d="m16 2.5 3.9 8 8.8 1.3-6.4 6.2 1.5 8.700L16 22.600l-7.8 4.1 1.5-8.7-6.4-6.2 8.8-1.300z" /><path fill={c} d="m16 6.5 1.9 4.2-5.9 1.6-3 .3 4-1z" /></>,
  crown: (a, b, c) => <><path fill={a} d="M4 25 2.5 9.500l7.5 5L16 5l6 9.5 7.5-5L28 25z" /><rect x="4" y="24" width="24" height="4.5" rx="1.8" fill={b} /><circle cx="16" cy="19" r="2.2" fill={c} /><circle cx="9.5" cy="19.8" r="1.6" fill={c} /><circle cx="22.5" cy="19.8" r="1.6" fill={c} /></>,
  sun: (a, b, c) => <><g stroke={b} strokeWidth="3" strokeLinecap="round"><path d="M16 2.500v3M16 26.500v3M2.5 16h3M26.5 16h3M6.5 6.500l2 2M23.5 23.500l2 2M25.5 6.500l-2 2M8.5 23.500l-2 2" /></g><circle cx="16" cy="16" r="7.5" fill={a} /></>,
  moon: (a, b, c) => <><path fill={a} d="M27.5 19.500A12.5 12.5 0 0 1 12.5 4.500a12.5 12.5 0 1 0 15 15z" /><path fill={c} d="m23 4 1 2.5 2.5 1L24 8.5 23 11l-1-2.5-2.5-1 2.5-1z" /></>,
  bell: (a, b, c) => <><path fill={a} d="M16 3a9 9 0 0 0-9 9v6l-3 5h24l-3-5v-6a9 9 0 0 0-9-9z" /><path fill={b} d="M12 25h8a4 4 0 0 1-8 0z" /><path fill={K} stroke={c} strokeWidth="2.2" strokeLinecap="round" d="M11.5 12a4.5 4.5 0 0 1 3-4.2" /></>,
  phone: (a, b, c) => <><rect x="8" y="2.5" width="16" height="27" rx="4" fill={b} /><rect x="10" y="6" width="12" height="18" rx="1.5" fill={c} /><path stroke={a} strokeWidth="2.4" strokeLinecap="round" d="M3.5 11v10M28.5 11v10" /></>,
  lock: (a, b, c) => <><path fill={K} stroke={b} strokeWidth="3" d="M10.5 14V9.500a5.5 5.5 0 0 1 11 0V14" /><rect x="5.5" y="13.5" width="21" height="15.5" rx="4" fill={a} /><circle cx="16" cy="20.5" r="2.3" fill={c} /><path stroke={c} strokeWidth="2.2" strokeLinecap="round" d="M16 21.500v3" /></>,
  friends: (a, b, c) => <><circle cx="21.5" cy="10" r="4.5" fill={b} /><path fill={b} d="M14 26c0-5 3-8 7.5-8s7.5 3 7.5 8z" /><circle cx="11.5" cy="11" r="5.2" fill={a} /><path fill={a} d="M2.5 28.500c0-6 3.5-9.7 9-9.700s9 3.7 9 9.700z" /></>,
  scale: (a, b, c) => <><rect x="3" y="5" width="26" height="23" rx="6" fill={a} /><path fill={c} d="M8.5 15.500a7.5 6 0 0 1 15 0z" /><path stroke={b} strokeWidth="2.4" strokeLinecap="round" d="m16 15 2.5-4" /></>,
  stretch: (a, b, c) => <><circle cx="9" cy="8" r="3.7" fill={a} /><path fill={K} stroke={a} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" d="M10 15.5 16.5 21H27" /><path fill={K} stroke={b} strokeWidth="3.4" strokeLinecap="round" d="M12 14.5 24 16" /><rect x="2.5" y="26" width="27" height="3" rx="1.5" fill={c} /></>,
  gear: (a, b, c) => <><g stroke={a} strokeWidth="5.5" strokeLinecap="round"><path d="M16 5v22M5 16h22M8.2 8.200l15.6 15.600M23.8 8.2 8.2 23.8" /></g><circle cx="16" cy="16" r="9" fill={a} /><circle cx="16" cy="16" r="4.3" fill={c} /></>,
  save: (a, b, c) => <><path fill={a} d="M5 4h18l5 5v17a3 3 0 0 1-3 3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /><rect x="9" y="4" width="12" height="8" rx="1.5" fill={c} /><rect x="8" y="17" width="16" height="12" rx="1.5" fill="#fff" /></>,
};

export default function Art({ name, color = "violet", size = 32 }) {
  const [a, b, c] = C[color] || C.violet;
  return <svg className="art" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">{SHAPES[name](a, b, c)}</svg>;
}

// An achievement: a scalloped medal in color once earned, grey with a lock before.
const EDGE = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, r = i % 2 ? 29.5 : 31.5; return `${(32 + r * Math.sin(a)).toFixed(1)} ${(32 - r * Math.cos(a)).toFixed(1)}`; }).join("L");
export function Badge({ art, color, earned, size = 76 }) {
  const [a, b, c] = C[earned ? color : "grey"];
  return <svg className={"badge-art" + (earned ? " earned" : "")} width={size} height={size} viewBox="0 0 64 66" aria-hidden="true">
    <path d={`M${EDGE}Z`} fill={b} transform="translate(0 2.5)" /><path d={`M${EDGE}Z`} fill={a} /><circle cx="32" cy="32" r="23" fill={c} opacity=".92" />
    <g transform="translate(18.5 18.5) scale(.84)">{SHAPES[earned ? art : "lock"](...C[earned ? (color === "yellow" ? "orange" : color === "orange" ? "red" : color) : "grey"])}</g>
  </svg>;
}
