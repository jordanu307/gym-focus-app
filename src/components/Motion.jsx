// An animated figure doing the exercise: two poses from patterns.js, eased back and forth. The
// weight is drawn from the exercise's real equipment (barbell, dumbbells, kettlebell, cable tower,
// machine with its weight stack, Smith rails, band), and the working body part is drawn in the
// muscle group's color. Standing still, the same figure is the round picture in lists.
import { useEffect, useMemo, useRef, useState } from "react";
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
  else if (anchor === "hands") off = [0, (pat.at?.[1] ?? 26) - Math.min(pts.Wl[1], pts.Wr[1])];
  else off = [0, (pat.at?.[1] ?? (pat.top ? 100 : 88)) - 0];
  for (const k in pts) pts[k] = add(pts[k], off);
  return pts;
}

function blend(a, b, k) {
  const o = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[key] ?? b[key], vb = b[key] ?? a[key];
    o[key] = typeof va === "number" ? va + (vb - va) * k : va;
  }
  return o;
}

const line = (p, q, w, cls, key) => <line key={key} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} strokeWidth={w} className={cls} />;
const poly = (pts, w, cls, key) => <polyline key={key} points={pts.map((p) => p.join(",")).join(" ")} strokeWidth={w} className={cls} fill="none" />;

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
    if (eq === "machine" && pat.machineAt !== "none") return <g><Stack x={186} /><Lever to={R1} pivot={[R1[0] + 24, Math.max(14, R1[1] - 30)]} /></g>;
    if (eq === "band") return <g>{[[L1, s.Al], [R1, s.Ar]].map(([w, a], i) => <Band key={i} from={w} to={[a[0], a[1] + 2]} />)}</g>;
    return null;
  }
  const at = holdAt === "back" ? [s.S[0] - 3, s.S[1] + 2] : holdAt === "hip" ? [s.H[0], s.H[1] - 9] : s.W;
  if (eq === "barbell") return <Barbell at={at} kind="bb" />;
  if (eq === "ez") return <Barbell at={at} kind="ez" />;
  if (eq === "smith") return <Barbell at={at} kind="smith" />;
  if (eq === "dumbbell") return <><Dumbbell at={s.W2} far /><Dumbbell at={s.W} /></>;
  if (eq === "kettlebell") return <Kettlebell at={s.W} />;
  if (eq === "ball") return <circle cx={s.W[0]} cy={s.W[1] + 2} r="10" className="fig-ball" />;
  if (eq === "band") return <Band from={s.W} to={[s.A[0] + 4, GROUND - 1]} />;
  if (eq === "cable") return <CableTower from={pat.from || [190, Math.max(20, s.W[1])]} to={[s.W]} />;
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
    if (props.includes("widebar")) { const y = (s.Wl[1] + s.Wr[1]) / 2; out.push(<g key="wb">{line([100, 4], [100, y], 1.5, "fig-cable")}<circle cx="100" cy="6" r="4.5" className="fig-pulley" />{line([s.Wl[0] - 16, y + 4], [s.Wl[0], y], 3, "fig-bar")}{line([s.Wl[0], y], [s.Wr[0], y], 3, "fig-bar")}{line([s.Wr[0], y], [s.Wr[0] + 16, y + 4], 3, "fig-bar")}</g>); }
    if (props.includes("cable2")) out.push(<CableTower key="c1" from={[12, pat.fromY]} to={[s.Wl]} />, <CableTower key="c2" from={[188, pat.fromY]} to={[s.Wr]} />);
    return out;
  }
  const { H, S, A, T, W } = s;
  const p = (name) => props.includes(name);
  if (p("bench")) out.push(<g key="bench"><rect x={H[0] - 62} y={H[1] + 7} width="92" height="6" rx="2" className="fig-equip-fill" />{line([H[0] - 50, H[1] + 13], [H[0] - 50, GROUND], 3, "fig-equip")}{line([H[0] + 18, H[1] + 13], [H[0] + 18, GROUND], 3, "fig-equip")}</g>);
  if (p("benchlow")) out.push(<g key="bl"><rect x={S[0] - 26} y={S[1] + 6} width="34" height="6" rx="2" className="fig-equip-fill" />{line([S[0] - 14, S[1] + 12], [S[0] - 14, GROUND], 3, "fig-equip")}</g>);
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
  if (p("wheel")) out.push(<circle key="wh" cx={W[0]} cy={W[1] + 3} r="7" className="fig-db" />);
  if (p("tread")) out.push(<g key="tr"><rect x="40" y={GROUND - 4} width="130" height="6" rx="3" className="fig-equip-fill" />{line([166, GROUND - 2], [176, 60], 3, "fig-equip")}</g>);
  if (p("bike")) out.push(<g key="bk"><circle cx={H[0] + 30} cy={GROUND - 22} r="14" className="fig-equip" fill="none" strokeWidth="3" />{line([H[0], H[1] + 6], [H[0] + 30, GROUND - 22], 3, "fig-equip")}{line([H[0] + 30, GROUND - 22], [H[0] + 46, H[1] - 6], 3, "fig-equip")}</g>);
  if (p("rail")) out.push(<g key="rl">{line([20, GROUND - 6], [176, GROUND - 6], 3, "fig-equip")}<circle cx="182" cy={GROUND - 16} r="11" className="fig-equip-fill" /></g>);
  // Machines: a weight stack behind, and a lever to the hands or feet.
  if (eq === "machine" && pat.machineAt !== "none") {
    const to = pat.machineAt === "feet" ? s.A : pat.machineAt === "knees" ? s.K : pat.machineAt === "shoulders" ? s.S : W;
    out.unshift(<Stack key="stack" x={pat.machineAt === "feet" ? 182 : 20} />);
    out.push(<Lever key="lever" to={to} pivot={[to[0] + (pat.machineAt === "feet" ? 14 : -22), Math.max(14, to[1] - 34)]} />);
  }
  return out;
}

const EQ = { Barbell: "barbell", "EZ bar": "ez", "Smith Machine": "smith", Dumbbell: "dumbbell", Kettlebell: "kettlebell", Cable: "cable", Machine: "machine", Band: "band", "Medicine ball": "ball" };

function Figure({ pat, pose, hi, eq }) {
  const c = (part) => (hi.includes(part) ? "fig hi" : "fig");
  if (pat.view === "front") {
    const s = frontSkeleton(pose, pat);
    return (
      <>
        {!pat.top && <line x1="6" x2="194" y1={GROUND} y2={GROUND} className="fig-ground" />}
        <Surroundings pat={pat} s={s} front eq={eq} />
        {poly([s.Hl, s.Kl, s.Al, s.Tl], 9, c("legs"))}
        {poly([s.Hr, s.Kr, s.Ar, s.Tr], 9, c("legs"))}
        {line(s.Hl, s.Hr, 10, c("torso"))}
        {line(s.hip, s.neck, 15, c("torso"))}
        {line(s.Sl, s.Sr, 10, c("torso"))}
        <circle cx={s.head[0]} cy={s.head[1]} r={L.head} className="fig-head" />
        {poly([s.Sl, s.El, s.Wl], 7, c("arms"))}
        {poly([s.Sr, s.Er, s.Wr], 7, c("arms"))}
        <Implement eq={eq} pat={pat} s={s} front />
      </>
    );
  }
  const s = sideSkeleton(pose, pat);
  return (
    <>
      <line x1="6" x2="194" y1={GROUND} y2={GROUND} className="fig-ground" />
      <Surroundings pat={pat} s={s} eq={eq} />
      <g className="far">
        {poly([s.H, s.K2, s.A2, s.T2], 8, c("legs"))}
        {poly([s.S, s.E2, s.W2], 6, c("arms"))}
      </g>
      {poly([s.H, s.K, s.A, s.T], 9, c("legs"))}
      {line(s.H, s.S, 13, c("torso"))}
      <circle cx={s.head[0]} cy={s.head[1]} r={L.head} className="fig-head" />
      {poly([s.S, s.E, s.W], 7, c("arms"))}
      <Implement eq={eq} pat={pat} s={s} />
    </>
  );
}

function frameBox(pat, pad = 22) {
  const xs = [], ys = [];
  for (const k of [0, 0.5, 1]) {
    const s = pat.view === "front" ? frontSkeleton(blend(pat.a, pat.b, k), pat) : sideSkeleton(blend(pat.a, pat.b, k), pat);
    for (const p of Object.values(s)) { xs.push(p[0]); ys.push(p[1]); }
  }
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

export function Pose({ e, k = 0.65 }) {
  const { pat, thumbBox, hi, eq } = useMotionPattern(e);
  return (
    <svg viewBox={thumbBox} className="motion still" aria-hidden="true">
      <Figure pat={pat} pose={blend(pat.a, pat.b, ease(k))} hi={hi} eq={eq} />
    </svg>
  );
}

export default function Motion({ e, label }) {
  const { pat, box, hi, eq } = useMotionPattern(e);
  const ref = useRef(null);
  const [k, setK] = useState(0.5);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setK(0.65); return; }
    let raf, visible = true;
    const t0 = performance.now();
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    if (ref.current) io.observe(ref.current);
    const tick = (t) => {
      if (visible) {
        const ph = ((t - t0) / 2400) % 1;
        const x = ph < 0.5 ? Math.min(1, Math.max(0, (ph - 0.06) / 0.38)) : Math.min(1, Math.max(0, (1 - ph - 0.06) / 0.38));
        setK(ease(x));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [pat]);
  return (
    <svg ref={ref} viewBox={box} className="motion" role="img" aria-label={label || `How to do ${e.name}`}>
      <Figure pat={pat} pose={blend(pat.a, pat.b, k)} hi={hi} eq={eq} />
    </svg>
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
