// An animated figure doing the exercise: two poses from patterns.js, eased back and forth. The
// weight is drawn from the exercise's real equipment (barbell, dumbbells, kettlebell, cable tower,
// machine with its weight stack, Smith rails, band), and the working body part is drawn in the
// muscle group's color. Standing still, the same figure is the round picture in lists.
import { useEffect, useMemo, useRef, useState } from "react";
import { reach } from "../data/stretchPoses.js";
import { useStore } from "../lib/store.js";
import { PATTERNS, HIGHLIGHT, patternFor } from "../data/patterns.js";

const L = { torso: 44, thigh: 38, shin: 36, ua: 26, fa: 24, neck: 6, head: 9, foot: 11 };
const GROUND = 134;
const AT = { feet: [96, GROUND - 3], toes: [150, GROUND - 3], hip: [100, 94], hands: [100, 22], knees: [116, GROUND - 4] };
const rad = (a) => (a * Math.PI) / 180;
const dir = (a, n) => [Math.sin(rad(a)) * n, -Math.cos(rad(a)) * n];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;

// ---------- Skeletons ----------
function sideSkeleton(p, pat) {
  const H = [0, 0];
  const S = add(add(H, dir(p.t, L.torso)), dir(p.t, p.lift || 0));
  const head = add(S, dir(p.t, L.neck + L.head));
  const K = add(H, dir(p.th, L.thigh)), A = add(K, dir(p.sh, L.shin)), T = add(A, dir(p.ft ?? p.sh - 90, L.foot));
  const K2 = add(H, dir(p.th2 ?? p.th, L.thigh)), A2 = add(K2, dir(p.sh2 ?? p.sh, L.shin)), T2 = add(A2, dir((p.sh2 ?? p.sh) - 90, L.foot));
  const E = add(S, dir(p.ua, L.ua)), W = add(E, dir(p.fa, L.fa));
  const E2 = add(S, dir(p.ua2 ?? p.ua, L.ua)), W2 = add(E2, dir(p.fa2 ?? p.fa, L.fa));
  const pts = { H, S, head, K, A, T, K2, A2, T2, E, W, E2, W2 };
  const ref = { feet: A, toes: T, hip: H, hands: W, knees: K }[pat.anchor || "feet"];
  const target = pat.at || AT[pat.anchor || "feet"];
  const off = [target[0] - ref[0], target[1] - ref[1] - (p.jump || 0) + (pat.footY && pat.anchor === "feet" ? pat.footY : 0)];
  if (pat.hipY != null) off[1] = pat.hipY - ref[1];
  for (const k in pts) pts[k] = add(pts[k], off);
  // Contact constraints for moves whose hands, feet or bar follow a fixed path.
  const k = p.phase;
  const pair = (elbow,wrist) => {
    pts.E = pts.E2 = elbow;
    pts.W = pts.W2 = wrist;
  };
  if ([PATTERNS.bench, PATTERNS.dbbench, PATTERNS.incline].includes(pat)) {
    // Side projection: arm moves out of plane, wrists remain stacked over elbows.
    const x = pts.S[0] + 2 + k * 9;
    const y = pts.S[1] - 50 + k * 36;
    pair([x,Math.min(pts.S[1]+2,y+24)],[x,y]);
    pts.A = pts.A2 = [pts.K[0]-4,GROUND-4];
    pts.T = pts.T2 = add(pts.A,[12,0]);
  }
  if ([PATTERNS.squat, PATTERNS.goblet, PATTERNS.frontsquat, PATTERNS.deadlift, PATTERNS.rdl].includes(pat)) {
    pts.T = pts.T2 = add(pts.A,[12,0]);
    if (pat === PATTERNS.squat) {
      pair(add(pts.S,[-12,23]),add(pts.S,[-3,2]));
    } else if (pat === PATTERNS.goblet || pat === PATTERNS.frontsquat) {
      pair(add(pts.S,[9,23]),add(pts.S,[11,1]));
    } else {
      // The bar stays close to the shins while hips travel back.
      const x = pts.A[0]+7;
      const dy = Math.sqrt(Math.max(0,50**2-(x-pts.S[0])**2));
      pair([.5*(x+pts.S[0]),pts.S[1]+dy/2],[x,pts.S[1]+dy]);
    }
  }
  if (pat === PATTERNS.pushup || pat === PATTERNS.plank) {
    const plank = pat === PATTERNS.plank;
    const sy = plank ? 105 : 81 + 33*k;
    const angle = Math.asin((124-sy)/118);
    const axis = [Math.cos(angle), Math.sin(angle)];
    const point = n => [158-axis[0]*n,124-axis[1]*n];
    pts.head = point(133); pts.S = point(118); pts.H = point(74);
    pts.K = pts.K2 = point(36); pts.A = pts.A2 = point(0); pts.T = pts.T2 = [154,131];
    if (plank) pair([pts.S[0],130],[pts.S[0]-24,130]);
    else {
      const x = 49, y = 130, dx = x-pts.S[0], dy = y-sy, d = Math.hypot(dx,dy);
      const along = (26**2-24**2+d*d)/(2*d);
      const bend = Math.sqrt(Math.max(0,26**2-along**2));
      pair([pts.S[0]+(dx*along+dy*bend)/d, sy+(dy*along-dx*bend)/d],[x,y]);
    }
  }
  if ([PATTERNS.bridge, PATTERNS.floorbridge, PATTERNS.floorbar].includes(pat)) {
    const floor = pat !== PATTERNS.bridge;
    // Pivot about the upper back. Solve the knee from fixed thigh/shin
    // lengths with the foot planted, and keep both hands on the hip pad.
    const a = floor ? -0.39*k : (1-k)*0.53;
    pts.S = floor ? [53,124] : [53,94];
    pts.head = floor ? [37,126] : [40,87];
    pts.H = add(pts.S,[44*Math.cos(a),44*Math.sin(a)]);
    pts.A = pts.A2 = [135,130];
    pts.T = pts.T2 = [147,130];
    const [dx,dy] = [135-pts.H[0],130-pts.H[1]];
    const d = Math.hypot(dx,dy);
    const along = (38**2-36**2+d*d)/(2*d);
    const rise = Math.sqrt(38**2-along**2);
    pts.K = pts.K2 = add(pts.H,[(dx*along+dy*rise)/d,(dy*along-dx*rise)/d]);
    if (pat === PATTERNS.floorbridge) pair([77,131],[99,131]);
    else pair([74,floor ? 113-9*k : 89+10*(1-k)],add(pts.H,[0,-9]));
  }
  if (pat.anchor === "feet" && !p.jump) {
    pts.T = add(pts.A,[11,0]);
    pts.T2 = add(pts.A2,[11,0]);
  }
  if ([PATTERNS.crunch,PATTERNS.situp].includes(pat)) {
    pts.T = pts.T2 = add(pts.A,[11,0]);
    // Keep hands at the chest as the spine changes angle.
    pair(add(pts.S,dir(p.t+135,22)),add(pts.S,dir(p.t+90,8)));
  }
  if (pat === PATTERNS.lunge) {
    // A split stance keeps the front sole and rear toes planted.
    pts.H = [88-3*k,70+20*k];
    pts.S = add(pts.H,dir(5+5*k,44));
    pts.head = add(pts.S,dir(5,15));
    pts.A = [120,131]; pts.T = [131,131];
    pts.A2 = [51,121]; pts.T2 = [55,131];
    pts.K = reach(pts.H,pts.A,-1,38,36)[1];
    pts.K2 = reach(pts.H,pts.A2,-1,38,36)[1];
    pair(add(pts.S,[0,26]),add(pts.S,[1,50]));
  }
  if (pat === PATTERNS.legcurl) {
    pair(add(pts.S,[-16,16]),add(pts.S,[-26,5]));
  }
  if (pat === PATTERNS.facepull) {
    const w = add(pts.S,[48-37*k,-6-6*k]);
    pair(add(pts.S,[24-35*k,4-10*k]),w);
  }
  if (pat === PATTERNS.overheadext) {
    const elbow = add(pts.S,[6,-25]);
    pair(elbow,add(elbow,dir(210+150*k,24)));
  }
  if (pat === PATTERNS.rollout) {
    pts.H = add(pts.K,dir(15+41*k,38));
    pts.S = add(pts.H,dir(87+8*k,44));
    pts.head = add(pts.S,dir(94+5*k,15));
    const x = Math.sqrt(Math.max(0,50**2-(127-pts.S[1])**2));
    pair(add(pts.S,[x*.52,(127-pts.S[1])*.52]),[pts.S[0]+x,127]);
  }
  if (pat === PATTERNS.seatedcalf) {
    pts.H = [100,94]; pts.S = [99,50]; pts.head = [99,35];
    pts.K = pts.K2 = [138,94-7*k];
    pts.A = pts.A2 = [138,130-7*k]; pts.T = pts.T2 = [149,130];
    pair([112,72],[131,86-7*k]);
  }
  if (pat === PATTERNS.carry || pat === PATTERNS.run) {
    const run = pat === PATTERNS.run;
    const phase = k * Math.PI * 2;
    const height = run ? 65 : 62;
    pts.H = [100,height-3*Math.sin(phase)**2];
    pts.S = add(pts.H,dir(run ? 10 : 0,44));
    pts.head = add(pts.S,dir(4,15));
    for (const suffix of ["","2"]) {
      const a = phase + (suffix ? Math.PI : 0);
      const lift = Math.max(0,Math.sin(a));
      const ankle = [100-(run ? 26 : 19)*Math.cos(a),(run ? 127 : 131)-(run ? 25 : 9)*lift];
      pts["K"+suffix] = reach(pts.H,ankle,-1,38,36)[1];
      pts["A"+suffix] = ankle;
      pts["T"+suffix] = add(ankle,[11,6*lift]);
      const swing = (run ? 31 : 4)*Math.cos(a);
      pts["E"+suffix] = add(pts.S,dir(180-swing,26));
      pts["W"+suffix] = add(pts["E"+suffix],dir(run ? 96-swing : 180-swing,24));
    }
  }
  if (pat === PATTERNS.bike) {
    pts.H = [82,62]; pts.S = [106,25]; pts.head = [116,14];
    pair([128,39],[151,38]);
    for (const suffix of ["","2"]) {
      const angle = k*360 + (suffix ? 180 : 0);
      const ankle = add([105,109],dir(angle,17));
      pts["K"+suffix] = reach(pts.H,ankle,-1,38,36)[1];
      pts["A"+suffix] = ankle;
      pts["T"+suffix] = add(ankle,[11,0]);
    }
  }
  if (pat === PATTERNS.dbrow) {
    pts.W2 = [pts.S[0]+14,101];
    pts.E2 = [(pts.S[0]+pts.W2[0])/2,(pts.S[1]+101)/2];
  }
  return pts;
}

// Facing you. Each limb angle is from straight down, outward positive.
const out = (side, a, n) => [side * Math.sin(rad(a)) * n, Math.cos(rad(a)) * n];
function frontSkeleton(p, pat) {
  const cx = 100, sw = 17, hw = 9;
  const pts = { head: [cx, -L.torso - (p.lift || 0) * 0.3 - 15], neck: [cx, -L.torso - 4], hip: [cx, 0] };
  for (const s of [-1, 1]) {
    const k = s < 0 ? "l" : "r";
    const S = [cx + s * sw, -L.torso + 2 - (p.lift || 0)];
    let E, W;
    if (pat.top) {
      const open = p.open ?? 0;
      W = [cx + s * (7 + 54 * open), S[1] + 4 + 6 * open];
      E = [(S[0] + W[0]) / 2 + s * 2, (S[1] + W[1]) / 2 - 8 * (1 - open)];
    } else {
      E = add(S, out(s, p.ua ?? 0, L.ua));
      W = add(E, out(s, p.fa ?? 0, L.fa));
      const sq = p.squeeze || 0;
      E[0] = cx + (E[0] - cx) * (1 - 0.7 * sq);
      W[0] = cx + (W[0] - cx) * (1 - 0.86 * sq);
    }
    if (pat === PATTERNS.pullup || pat === PATTERNS.pulldown) {
      // Grip width stays fixed. In front view the elbows travel outward.
      const y = S[1]-45+42*p.phase;
      W = [cx+s*36,y];
      E = reach(S,W,s)[1];
    }
    const Hp = [cx + s * hw, 0];
    let K, A;
    if (pat.seated) {
      K = [cx + s * (hw + 2 + (p.spread || 6)), 10];
      A = [K[0] - s * 2, K[1] + L.shin];
    } else {
      K = add(Hp, out(s, p.th ?? 2, L.thigh));
      A = add(K, out(s, p.sh ?? 2, L.shin));
    }
    Object.assign(pts, { ["S" + k]: S, ["E" + k]: E, ["W" + k]: W, ["H" + k]: Hp, ["K" + k]: K, ["A" + k]: A, ["T" + k]: add(A, [s * 9, 0]) });
  }
  const anchor = pat.anchor || "feet";
  let off;
  if (anchor === "feet") off = [0, GROUND - 3 - Math.max(pts.Al[1], pts.Ar[1])];
  else if (anchor === "hands") off = [0, (pat.at?.[1] ?? 12) - Math.min(pts.Wl[1], pts.Wr[1])];
  else off = [0, (pat.at?.[1] ?? (pat.top ? 100 : 88)) - 0];
  for (const k in pts) pts[k] = add(pts[k], off);
  return pts;
}

function blend(a, b, k) {
  const o = { phase: k };
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[key] ?? b[key], vb = b[key] ?? a[key];
    o[key] = typeof va === "number" ? va + (vb - va) * k : va;
  }
  return o;
}

const line = (p, q, w, cls, key) => <line key={key} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} strokeWidth={w} className={cls} />;


// ---------- Equipment ----------
function Barbell({ at, kind, flat }) {
  const [x, y] = at;
  if (flat) return null;
  const far = [x + 15, y - 9];
  return (
    <g>
      {kind === "smith" && <>{line([x + 6, 6], [x + 6, GROUND], 3, "fig-rail")}{line([x - 6, 10], [x - 6, GROUND], 3, "fig-rail")}</>}
      <circle cx={far[0]} cy={far[1]} r="13" className="fig-plate far" />
      {line([x - 9, y + 5.5], [far[0] + 6, far[1] - 3.5], kind === "ez" ? 3 : 2.6, "fig-bar")}
      <circle cx={x} cy={y} r="15" className="fig-plate" />
      <circle cx={x} cy={y} r="9" className="fig-plate-in" />
      {line([x, y], [x - 9, y + 5.5], 3.4, "fig-bar")}
    </g>
  );
}
function Dumbbell({ at, far }) {
  const [x, y] = at;
  return (
    <g className={far ? "far-prop" : ""} transform={`translate(${x} ${y}) rotate(-28)`}>
      <line x1="-6" y1="0" x2="6" y2="0" strokeWidth="3" className="fig-bar" />
      <rect x="-12" y="-6.5" width="7" height="13" rx="2.2" className="fig-db" />
      <rect x="5" y="-6.5" width="7" height="13" rx="2.2" className="fig-db" />
    </g>
  );
}
function Kettlebell({ at }) {
  const [x, y] = at;
  return (
    <g>
      <path d={`M${x - 5} ${y + 7} C ${x - 7} ${y - 3}, ${x + 7} ${y - 3}, ${x + 5} ${y + 7}`} strokeWidth="3" className="fig-bar" fill="none" />
      <circle cx={x} cy={y + 13} r="8.5" className="fig-kb" />
      <rect x={x - 6} y={y + 19} width="12" height="3" rx="1" className="fig-kb" />
    </g>
  );
}
function CableTower({ from, to, handle = true }) {
  const [fx, fy] = from;
  return (
    <g>
      <rect x={fx - 5} y={Math.min(fy, 10) - 4} width="10" height={GROUND - Math.min(fy, 10) + 4} rx="2" className="fig-equip-fill fig-muted" />
      <rect x={fx - 9} y={GROUND - 34} width="18" height="30" rx="2" className="fig-stack" />
      {[0, 1, 2, 3].map((i) => line([fx - 9, GROUND - 28 + i * 6], [fx + 9, GROUND - 28 + i * 6], 1, "fig-stack-line", i))}
      <circle cx={fx} cy={fy} r="4.5" className="fig-pulley" />
      {to.map((t, i) => <g key={i}>{line([fx, fy], t, 1.5, "fig-cable")}{handle && <rect x={t[0] - 4} y={t[1] - 2.5} width="8" height="5" rx="2" className="fig-db" />}</g>)}
    </g>
  );
}
function Stack({ x = 22 }) {
  return (
    <g>
      <rect x={x - 6} y="18" width="12" height={GROUND - 18} rx="2" className="fig-equip-fill fig-muted" />
      <rect x={x - 11} y={GROUND - 44} width="22" height="40" rx="2" className="fig-stack" />
      {[0, 1, 2, 3, 4].map((i) => line([x - 11, GROUND - 37 + i * 7], [x + 11, GROUND - 37 + i * 7], 1, "fig-stack-line", i))}
    </g>
  );
}
function Lever({ to, pivot }) {
  return <g>{line(pivot, to, 4, "fig-lever")}<circle cx={pivot[0]} cy={pivot[1]} r="3.5" className="fig-pulley" /><circle cx={to[0]} cy={to[1]} r="4.5" className="fig-db" /></g>;
}
function Band({ from, to }) {
  const mx = (from[0] + to[0]) / 2 + 6, my = (from[1] + to[1]) / 2;
  return <path d={`M${from[0]} ${from[1]} Q ${mx} ${my} ${to[0]} ${to[1]}`} className="fig-band" fill="none" strokeWidth="2.6" />;
}

// The weight in the hands (or on the back or hips), from the exercise's equipment.
function Implement({ eq, pat, s, front }) {
  const holdAt = (pat.props || []).includes("barback") ? "back" : (pat.props || []).includes("barhip") ? "hip" : "hands";
  if (front) {
    const L1 = s.Wl, R1 = s.Wr;
    if (eq === "barbell" || eq === "ez" || eq === "smith") {
      const y = (L1[1] + R1[1]) / 2, x0 = Math.min(L1[0], R1[0]) - 30, x1 = Math.max(L1[0], R1[0]) + 30;
      return <g>{line([x0 - 6, y], [x1 + 6, y], 2.6, "fig-bar")}{[x0, x1].map((x, i) => <rect key={i} x={x - (i ? 0 : 7)} y={y - 15} width="7" height="30" rx="2" className="fig-plate-front" />)}</g>;
    }
    if (eq === "dumbbell") return <g>{[L1, R1].map((w, i) => <g key={i} transform={`translate(${w[0]} ${w[1]})`}><line x1="-6" y1="0" x2="6" y2="0" strokeWidth="3" className="fig-bar" /><rect x="-12" y="-6" width="6" height="12" rx="2" className="fig-db" /><rect x="6" y="-6" width="6" height="12" rx="2" className="fig-db" /></g>)}</g>;
    if (eq === "kettlebell") return <g>{[L1, R1].map((w, i) => <Kettlebell key={i} at={w} />)}</g>;
    if (eq === "cable" && !(pat.props || []).some((x) => x === "widebar" || x === "cable2")) return <CableTower from={[188, pat.fromY ?? 120]} to={[L1, R1]} />;
    if (eq === "machine" && pat.machineAt !== "none") return <g><Stack x={186} /><Lever to={R1} pivot={[172,20]} /></g>;
    if (eq === "band") return <g>{[[L1, s.Al], [R1, s.Ar]].map(([w, a], i) => <Band key={i} from={w} to={[a[0], a[1] + 2]} />)}</g>;
    return null;
  }
  const at = holdAt === "back" ? [s.S[0] - 3, s.S[1] + 2] : holdAt === "hip" ? [s.H[0], s.H[1] - 9] : s.W;
  if (eq === "barbell") return <Barbell at={at} kind="bb" />;
  if (eq === "ez") return <Barbell at={at} kind="ez" />;
  if (eq === "smith") return <Barbell at={at} kind="smith" />;
  if (eq === "dumbbell") {
    if (pat === PATTERNS.bridge) return <Dumbbell at={at} />;
    if (pat === PATTERNS.goblet) return <g transform={`translate(${s.W[0]} ${s.W[1]+6}) rotate(118)`}><Dumbbell at={[0,0]} /></g>;
    return <>{pat !== PATTERNS.dbrow && <Dumbbell at={add(s.W2,[5,-3])} far />}<Dumbbell at={s.W} /></>;
  }
  if (eq === "kettlebell") return <Kettlebell at={s.W} />;
  if (eq === "ball") return <circle cx={s.W[0]} cy={s.W[1] + 2} r="10" className="fig-ball" />;
  if (eq === "band") return <Band from={s.W} to={[s.A[0] + 4, GROUND - 1]} />;
  if (eq === "cable") return <CableTower from={pat.from || [190, 72]} to={[s.W]} />;
  return null;
}

// Benches, seats, bars and pads around the body.
function Surroundings({ pat, s, front, eq }) {
  const out = [];
  const props = pat.props || [];
  if (front) {
    const hy = s.hip[1];
    if (props.includes("backpad")) out.push(<rect key="bp" x="80" y={hy - 58} width="40" height="62" rx="6" className="fig-equip-fill fig-muted" />);
    if (pat.seated) out.push(<g key="seat"><rect x="76" y={hy + 2} width="48" height="8" rx="3" className="fig-equip-fill" />{line([100, hy + 10], [100, GROUND], 4, "fig-equip")}</g>);
    if (props.includes("benchtop")) out.push(<rect key="bt" x="86" y={hy - 66} width="28" height="96" rx="6" className="fig-equip-fill fig-muted" />);
    if (props.includes("armpads")) out.push(...["l", "r"].map((k) => <rect key={"ap" + k} x={s["E" + k][0] - 5} y={s["W" + k][1] - 2} width="10" height={s["E" + k][1] - s["W" + k][1] + 6} rx="4" className="fig-pad" />), <Stack key="st" x={186} />);
    if (props.includes("kneepads")) out.push(...["l", "r"].map((k) => <rect key={"kp" + k} x={s["K" + k][0] + (k === "l" ? -12 : 4)} y={s["K" + k][1] - 2} width="8" height="18" rx="3" className="fig-pad" />), <Stack key="st" x={186} />);
    if (props.includes("kneepad")) out.push(<rect key="knp" x="72" y={s.Kl[1] - 10} width="56" height="7" rx="3" className="fig-pad" />);
    if (props.includes("pullbar")) { const y = Math.min(s.Wl[1], s.Wr[1]) - 3; out.push(<g key="pb">{line([28, y], [172, y], 3.5, "fig-equip")}{line([30, y], [30, GROUND], 3, "fig-equip")}{line([170, y], [170, GROUND], 3, "fig-equip")}</g>); }
    if (props.includes("widebar")) out.push(<g key="tower">
      <Stack x={159} />{line([159,24],[159,-8],4,"fig-rail")}
      {line([159,-8],[100,-8],4,"fig-rail")}{line([100,-8],[100,5],3,"fig-rail")}
    </g>);
    if (props.includes("widebar")) { const y = (s.Wl[1] + s.Wr[1]) / 2; out.push(<g key="wb">{line([100, 4], [100, y], 1.5, "fig-cable")}<circle cx="100" cy="6" r="4.5" className="fig-pulley" />{line([s.Wl[0] - 16, y + 4], [s.Wl[0], y], 3, "fig-bar")}{line([s.Wl[0], y], [s.Wr[0], y], 3, "fig-bar")}{line([s.Wr[0], y], [s.Wr[0] + 16, y + 4], 3, "fig-bar")}</g>); }
    if (props.includes("cable2")) out.push(<CableTower key="c1" from={[12, pat.fromY]} to={[s.Wl]} />, <CableTower key="c2" from={[188, pat.fromY]} to={[s.Wr]} />);
    return out;
  }
  const { H, S, A, T, W } = s;
  const p = (name) => props.includes(name);
  if (pat === PATTERNS.dbrow) out.push(<g key="support">
    <rect x={s.W2[0]-12} y="104" width="36" height="6" rx="2" fill="#363852" />
    {line([s.W2[0]+4,110],[s.W2[0]+4,GROUND],4,"fig-rail")}
  </g>);
  if (p("bench")) out.push(<g key="bench"><rect x={H[0] - 62} y={H[1] + 7} width="92" height="6" rx="2" className="fig-equip-fill" />{line([H[0] - 50, H[1] + 13], [H[0] - 50, GROUND], 3, "fig-equip")}{line([H[0] + 18, H[1] + 13], [H[0] + 18, GROUND], 3, "fig-equip")}</g>);
  if (p("benchlow")) out.push(<g key="bl"><rect x="27" y="101" width="34" height="6" rx="2" className="fig-equip-fill" />{line([39,107], [39,GROUND], 4, "fig-equip")}{line([29,133],[52,133],3,"fig-equip")}</g>);
  if (p("incline")) out.push(<g key="inc">{line(add(H, [4, 9]), add(S, [-5, 9]), 6, "fig-equip")}{line(add(H, [4, 9]), [H[0] + 4, GROUND], 3, "fig-equip")}</g>);
  if (p("seat") || p("seatlow")) out.push(<g key="seat"><rect x={H[0] - 16} y={H[1] + 7} width="30" height="6" rx="2" className="fig-equip-fill" />{line([H[0] - 1, H[1] + 13], [H[0] - 1, GROUND], 3, "fig-equip")}</g>);
  if (p("backpad")) out.push(<g key="bp">{line(add(H, [-8, 4]), add(S, [-9, 2]), 6, "fig-equip")}</g>);
  if (p("seatback")) out.push(<g key="sb">{line(add(H, [2, 8]), add(S, [-4, 8]), 6, "fig-equip")}{line(add(H, [2, 8]), [H[0] + 2, GROUND], 3, "fig-equip")}</g>);
  if (p("pullbar")) out.push(<g key="pb">{line([W[0] - 46, W[1] - 3], [W[0] + 46, W[1] - 3], 3, "fig-equip")}</g>);
  if (p("dipbar")) out.push(<g key="db">{line([W[0] - 16, W[1] + 4], [W[0] + 16, W[1] + 4], 3.5, "fig-equip")}{line([W[0] + 10, W[1] + 4], [W[0] + 10, GROUND], 3, "fig-equip")}</g>);
  if (p("pad")) out.push(<circle key="pad" cx={A[0]} cy={A[1]} r="5.5" className="fig-pad" />);
  if (p("kneepad")) out.push(<rect key="kp" x={s.K[0] - 8} y={s.K[1] - 10} width="16" height="6" rx="3" className="fig-pad" />);
  if (p("sled")) { const d = dir((pat.b.sh ?? 60) + 90, 18); out.push(<g key="sled">{line(add(T, d), add(T, [-d[0], -d[1]]), 6, "fig-equip")}</g>); }
  if (p("box")) out.push(<rect key="box" x={A[0] - 16} y={A[1] + 3} width="38" height={GROUND - A[1] - 3} rx="2" className="fig-equip-fill" />);
  if (p("step")) out.push(<rect key="step" x={T[0] - 16} y={GROUND - 8} width="22" height="8" rx="2" className="fig-equip-fill" />);
  if (p("hyperpad")) out.push(<g key="hp"><rect x={H[0] - 4} y={H[1] + 4} width="14" height="9" rx="3" className="fig-pad" />{line([H[0] + 3, H[1] + 13], [H[0] - 18, GROUND], 3, "fig-equip")}{line([s.A[0] - 6, s.A[1] + 4], [s.A[0] + 8, s.A[1] + 4], 4, "fig-equip")}</g>);
  if (p("wheel")) out.push(<circle key="wh" cx={W[0]} cy={W[1]} r="8" fill="#272d42" />);
  if (p("tread")) out.push(<g key="tr"><rect x="40" y={GROUND - 4} width="130" height="6" rx="3" className="fig-equip-fill" />{line([166, GROUND - 2], [176, 60], 3, "fig-equip")}</g>);
  if (p("bike")) out.push(<g key="cycle">
    {line([66,70],[94,70],6,"fig-equip")}
    {line([81,70],[90,130],4,"fig-equip")}
    {line([65,131],[158,131],5,"fig-equip")}
    {line([151,39],[137,129],4,"fig-equip")}
    {line([145,39],[159,39],5,"fig-equip")}
    {line([90,110],[141,110],4,"fig-equip")}
    <circle cx="111" cy="112" r="17" stroke="#8892ad" fill="none" strokeWidth="2" />
    {line(add(s.A,[6,3]),add(s.A2,[6,3]),3,"fig-lever")}
  </g>);
  if (p("rail")) out.push(<g key="rl">
    {line([182,118],W,1.8,"fig-cable")}
    {line(add(H,[-10,8]),add(H,[10,8]),6,"fig-equip")}{line([20, GROUND - 6], [176, GROUND - 6], 3, "fig-equip")}<circle cx="182" cy={GROUND - 16} r="11" className="fig-equip-fill" /></g>);
  // Machines: a weight stack behind, and a lever to the hands or feet.
  if (eq === "machine" && pat.machineAt !== "none" && !p("tread") && !p("rail") && !p("bike")) {
    const to = pat.machineAt === "feet" ? s.A : pat.machineAt === "knees" ? s.K : pat.machineAt === "shoulders" ? s.S : W;
    out.unshift(<Stack key="stack" x={pat.machineAt === "feet" ? 182 : 20} />);
    out.push(<Lever key="lever" to={to} pivot={pat.machineAt === "feet" ? s.K : [s.H[0]+52,GROUND-7]} />);
  }
  return out;
}

const EQ = { Barbell: "barbell", "EZ bar": "ez", "Smith Machine": "smith", Dumbbell: "dumbbell", Kettlebell: "kettlebell", Cable: "cable", Machine: "machine", Band: "band", "Medicine ball": "ball" };

// Local axes follow each pair of joints so sleeves, knees, shoes and grips travel
// with the limb. The same rig renders at rest in the picker and in motion.
const axis = (a,b) => `translate(${a[0]} ${a[1]}) rotate(${Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI})`;
const distance = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
function Limb({ a,b,kind }) {
  const d = distance(a,b);
  const [start,belly,end] = { thigh:[7,8.5,4.9], shin:[4.7,6.2,2.8], arm:[5,5.8,3.5], forearm:[3.5,4.3,2.4] }[kind];
  const skin = kind === "arm" || kind === "forearm";
  return <g transform={axis(a,b)}>
    <path fill={skin ? "#bd7957" : "#2d344c"} d={`M0 ${-start} Q${d*.45} ${-belly} ${d} ${-end} A${end} ${end} 0 0 1 ${d} ${end} Q${d*.35} ${belly+2} 0 ${start} A${start} ${start} 0 0 1 0 ${-start}`} />
    <path fill={skin ? "#edb590" : "#48526b"} d={`M0 ${1-start} Q${d*.4} ${1-belly} ${d-1} ${1-end} Q${d*.5} 1 0 1Z`} />
    {kind === "thigh" && <path d={`M-2 -7 L${d*.68} -6 L${d*.65} 7 L-2 8 Q-12 0 -2 -7`} fill="#191f34" />}
    {kind === "arm" && <path d="M-2 -5 Q-9 0 -2 6 L9 5 L10 -5Z" fill="var(--mc)" />}
    {kind === "forearm" && <g transform={`translate(${d} 0)`}>
      <path d="M-2 -2L1 -3Q5 -4 5 0T1 3L-2 2Z" fill="#da9069"/>
      <path d="M0 -2L2 0M3 -2V1" stroke="#a96043" strokeWidth=".6" strokeLinecap="round" />
    </g>}
  </g>;
}
export function Leg({ hip,knee,ankle,toe }) {
  return <>
    <Limb a={knee} b={ankle} kind="shin" />
    <Limb a={hip} b={knee} kind="thigh" />
    <g transform={Math.abs(toe[1]-ankle[1]) < 1 && toe[0] < ankle[0] ? `translate(${ankle}) scale(-1 1)` : axis(ankle,toe)}>
      <path fill="#252940" d="M-4 -3 L2 -3 Q6 0 11 0 Q15 0 14 3 H-4Z" />
      <path stroke="#888fac" strokeWidth="1.6" d="M-4 3 H13" />
      <path stroke="white" strokeWidth="1.2" d="M3 -2 L2 0 M6 -1 L5 1" />
    </g>
  </>;
}
export function Arm({ shoulder,elbow,wrist }) {
  return <><Limb a={shoulder} b={elbow} kind="arm" /><Limb a={elbow} b={wrist} kind="forearm" /></>;
}
export function Athlete({ hip, shoulder, head, front, curve = 0, prone = false }) {
  const female = useStore(s => s.profile.coach?.metrics?.gender === "female");
  const w = front ? (female ? 15 : 17) : 9;
  return <>
    {line(shoulder,head,7,"athlete-neck")}
    <g transform={axis(hip,shoulder)}>
      <ellipse rx="8.2" ry={front ? 15 : 9} fill="#191f34"/>
      {front && <rect x="37" y="-20" width="11" height="40" rx="5.5" fill="var(--mc)" />}
      <path fill="var(--mc)" d={`M0 ${-w*.84} Q16 ${-w*.62+curve} 33 ${-w} Q49 ${-w*1.12} 48 0 Q49 ${w*1.12} 33 ${w} Q16 ${w*.62+curve*1.8} 0 ${w*.84}Z`} />
      <path fill="#171936" opacity=".22" d={`M0 ${-w*.84} Q16 ${-w*.62+curve} 33 ${-w} L42 ${-w*.88} Q26 ${-w*.33+curve} 0 ${-w*.42}Z`} />
      <path d={`M2 ${-w*.8} Q4 0 2 ${w*.8}`} stroke="#191f34" opacity=".38" strokeWidth="1.4" />
      <path d="M46 -5 Q40 0 46 5" fill="#b36f55" stroke="#171936" strokeOpacity=".25" strokeWidth="1.1"/>
    </g>
    <g transform={axis(head,add(head,[shoulder[1]-head[1],head[0]-shoulder[0]])) + (prone ? " scale(-1 1)" : "")}>
      {female && <g fill="#282336"><circle cx={front ? 0 : -8} cy="-9" r="5.8"/><path d="M-8 -4Q-13 7 -6 10L-5 -3Z"/></g>}
      <path fill="#e8a47f" d="M-8 -1 Q-8 -10 0 -9 Q8 -9 8 -2 L9 2 L7.5 3 Q7 10 2 9 Q-7 8 -8 -1" />
      <path d="M-6 4 Q-1 7 6 4 Q1 13 -6 4" opacity=".18" fill="#853b29" />
      <path fill="#282336" d={front ? "M-8 1 Q-11 -10 -3 -10 Q9 -13 8 1 L5 -5 Q0 -3 -6 -5Z" : "M-6 6 Q-14 -6 -6 -10 Q-1 -13 5 -10 L10 -9 Q10 -5 6 -5 L1 -5 L0 1 L-3 1Z"} />
      <path d={front ? "M-5 -2L-2 -2M2 -2L5 -2" : "M3 -2L6 -2"} stroke="#4a2b25" strokeWidth=".85"/>
      <path d={front ? "M-2 5Q0 6 2 5" : "M4 5L7 5"} stroke="#834635" fill="none" strokeWidth=".7"/>
      <circle cx={front ? 3 : 5} cy="0" r=".9" fill="#382735" />
      {front ? <circle cx="-3" r=".9" fill="#382735" /> : <ellipse cx="-1.5" cy="2" rx="1.8" ry="2.4" fill="#efb18c" />}
    </g>
  </>;
}

function Figure({ pat, pose, eq }) {
  if (pat.view === "front") {
    const s = frontSkeleton(pose, pat);
    return <>
      <Surroundings pat={pat} s={s} front eq={eq} />
      {["l","r"].map(k => <Leg key={k} hip={s["H"+k]} knee={s["K"+k]} ankle={s["A"+k]} toe={s["T"+k]} />)}
      <Athlete hip={s.hip} shoulder={add(s.neck,[0,5])} head={s.head} front />
      {["l","r"].map(k => <Arm key={k} shoulder={s["S"+k]} elbow={s["E"+k]} wrist={s["W"+k]} />)}
      <Implement eq={eq} pat={pat} s={s} front />
    </>;
  }
  const s = sideSkeleton(pose,pat);
  return <>
    <Surroundings pat={pat} s={s} eq={eq} />
    <g transform={pat === PATTERNS.lunge ? undefined : "translate(4 -2)"} className="far-side">
      <Leg hip={s.H} knee={s.K2} ankle={s.A2} toe={s.T2} />
      <Arm shoulder={s.S} elbow={s.E2} wrist={s.W2} />
    </g>
    <Leg hip={s.H} knee={s.K} ankle={s.A} toe={s.T} />
    <Athlete hip={s.H} shoulder={s.S} head={s.head} prone={pat === PATTERNS.legcurl} />
    <Arm shoulder={s.S} elbow={s.E} wrist={s.W} />
    <Implement eq={eq} pat={pat} s={s} />
  </>;
}

function frameBox(pat, pad = 22) {
  const xs = [], ys = [];
  for (const k of [0, .25, .5, .75, 1]) {
    const s = pat.view === "front" ? frontSkeleton(blend(pat.a, pat.b, k), pat) : sideSkeleton(blend(pat.a, pat.b, k), pat);
    for (const p of Object.values(s)) { xs.push(p[0]); ys.push(p[1]); }
  }
  if (pat === PATTERNS.bridge) { xs.push(25,151); ys.push(60,136); }
  if (pat === PATTERNS.bike) { xs.push(60,165); ys.push(0,135); }
  if (pat === PATTERNS.rower) xs.push(20,194);
  if (pat === PATTERNS.run) xs.push(40,176);
  if (pat === PATTERNS.pullup) xs.push(28,172);
  if (pat.from) { xs.push(pat.from[0]); ys.push(4); }
  if (pat.props?.includes("widebar")) { ys.push(-8); xs.push(170); }
  if (pat.machineAt || pat === PATTERNS.chestpress || pat === PATTERNS.dbpress) { xs.push(9,197); ys.push(8); }
  if (pat.view === "front" && !pat.top) { xs.push(60, 140); }
  let x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(pat.top ? 0 : GROUND + 4, Math.max(...ys) + pad);
  const w = x1 - x0, h = y1 - y0, side = Math.max(w, h);
  x0 -= (side - w) / 2; y0 -= (side - h) / 2;
  return `${x0.toFixed(1)} ${y0.toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}`;
}

export function useMotionPattern(e) {
  return useMemo(() => {
    const name = patternFor(e);
    const pat = PATTERNS[name];
    return { name, pat, box: frameBox(pat), thumbBox: frameBox(pat, 15), hi: HIGHLIGHT[e.muscle] || [], eq: EQ[e.equipment] || "none" };
  }, [e]);
}

export function Pose({ e, k = 0.65, wide = false }) {
  const { pat, thumbBox, box, hi, eq } = useMotionPattern(e);
  return (
    <svg viewBox={wide ? box : thumbBox} className="motion still" aria-hidden="true">
      <Figure pat={pat} pose={blend(pat.a, pat.b, ease(k))} hi={hi} eq={eq} />
    </svg>
  );
}

export default function Motion({ e, label }) {
  const { pat, box, hi, eq } = useMotionPattern(e);
  const [paused, pause] = useState(() => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const phase = useRef(0.25);
  const ref = useRef(null);
  const [k, setK] = useState(0.5);
  useEffect(() => {
    if (paused) return;
    const cycle = pat === PATTERNS.bike || pat === PATTERNS.run || pat === PATTERNS.carry;
    const duration = pat === PATTERNS.run ? 1200 : cycle ? 1800 : 4200;
    let raf, visible = true;
    let last = performance.now();
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    if (ref.current) io.observe(ref.current);
    const tick = (t) => {
      const dt = Math.max(0,Math.min(t-last,64));
      last = t;
      if (visible) {
        const ph = (phase.current + dt / duration) % 1;
        phase.current = ph;
        const x = ph < .5 ? Math.min(1, Math.max(0, (ph-.04)/.42)) : Math.min(1, Math.max(0, (.96-ph)/.42));
        setK(cycle ? ph : ease(x));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [pat, paused]);
  return (
    <>
    <svg ref={ref} viewBox={box} className="motion" role="img" aria-label={label || `How to do ${e.name}`}>
      <Figure pat={pat} pose={blend(pat.a, pat.b, k)} hi={hi} eq={eq} />
    </svg>
    <button className="motion-toggle" aria-pressed={paused} onClick={() => pause(!paused)}>{paused ? "Play" : "Pause"}</button>
    </>
  );
}

// Small icon of the equipment, shown on exercise pictures so you can tell a kettlebell from a dumbbell.
export function EquipIcon({ equipment, size = 16 }) {
  const eq = EQ[equipment];
  if (!eq) return null;
  const g = {
    barbell: <><path d="M3 12h18" strokeWidth="2" /><rect x="5" y="7" width="3" height="10" rx="1" fill="currentColor" /><rect x="16" y="7" width="3" height="10" rx="1" fill="currentColor" /></>,
    ez: <><path d="M3 12h4l2-2 3 4 3-4 2 2h4" strokeWidth="2" /><rect x="3" y="8" width="2.5" height="8" rx="1" fill="currentColor" /><rect x="18.5" y="8" width="2.5" height="8" rx="1" fill="currentColor" /></>,
    smith: <><path d="M5 3v18M19 3v18M3 11h18" strokeWidth="2" /></>,
    dumbbell: <g transform="rotate(-35 12 12)"><path d="M8 12h8" strokeWidth="2.4" /><rect x="4" y="8" width="4" height="8" rx="1.2" fill="currentColor" /><rect x="16" y="8" width="4" height="8" rx="1.2" fill="currentColor" /></g>,
    kettlebell: <><path d="M8.5 9.5a3.5 3.5 0 0 1 7 0" strokeWidth="2" /><path d="M6.5 15a5.5 5.5 0 1 1 11 0c0 2-1 3.5-2.2 4.3H8.7C7.5 18.5 6.5 17 6.5 15z" fill="currentColor" /></>,
    cable: <><circle cx="12" cy="5" r="2.5" strokeWidth="1.8" /><path d="M12 7.5v8M8 16.5h8M8 16.5v3M16 16.5v3" strokeWidth="2" /></>,
    machine: <><rect x="7" y="4" width="10" height="16" rx="1.5" strokeWidth="1.8" /><path d="M7 9h10M7 13h10M7 17h10" strokeWidth="1.4" /></>,
    band: <><path d="M6 6c3 4 3 8 0 12M18 6c-3 4-3 8 0 12M6 6h12M6 18h12" strokeWidth="1.8" /></>,
    ball: <><circle cx="12" cy="12" r="7" fill="currentColor" /></>,
  }[eq];
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{g}</svg>;
}
