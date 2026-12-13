// An animated figure doing the exercise: two poses from patterns.js, eased back and forth.
// The working body part is drawn in the muscle group's color. Also used, standing still, as the
// round exercise picture in lists.
import { useEffect, useMemo, useRef, useState } from "react";
import { PATTERNS, HIGHLIGHT, patternFor } from "../data/patterns.js";

const L = { torso: 44, thigh: 38, shin: 36, ua: 26, fa: 24, neck: 6, head: 9, foot: 11 };
const GROUND = 134;
const AT = { feet: [96, GROUND - 3], toes: [150, GROUND - 3], hip: [100, 94], hands: [100, 22], knees: [116, GROUND - 4] };
const rad = (a) => (a * Math.PI) / 180;
const dir = (a, n) => [Math.sin(rad(a)) * n, -Math.cos(rad(a)) * n];
const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

function skeleton(p, pat) {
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

const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;
function blend(a, b, k) {
  const o = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[key] ?? b[key], vb = b[key] ?? a[key];
    o[key] = typeof va === "number" ? va + (vb - va) * k : va;
  }
  return o;
}

const line = (p, q, w, cls) => <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} strokeWidth={w} className={cls} />;
const poly = (pts, w, cls) => <polyline points={pts.map((p) => p.join(",")).join(" ")} strokeWidth={w} className={cls} fill="none" />;

function Props({ pat, s, far }) {
  const out = [];
  const { W, W2, S, H, A, K } = s;
  for (const pr of pat.props || []) {
    if (pr === "bar") out.push(<g key={pr}><circle cx={W[0]} cy={W[1]} r="15" className="fig-plate" /><circle cx={W[0]} cy={W[1]} r="3" className="fig-hub" /></g>);
    if (pr === "barback") out.push(<g key={pr}><circle cx={S[0] - 3} cy={S[1] + 2} r="15" className="fig-plate" /><circle cx={S[0] - 3} cy={S[1] + 2} r="3" className="fig-hub" /></g>);
    if (pr === "barhip") out.push(<g key={pr}><circle cx={H[0]} cy={H[1] - 9} r="13" className="fig-plate" /><circle cx={H[0]} cy={H[1] - 9} r="3" className="fig-hub" /></g>);
    if (pr === "db") {
      const db = (p, k, cls) => <rect key={k} x={p[0] - 8} y={p[1] - 4} width="16" height="8" rx="3" className={cls} />;
      out.push(db(W2, pr + "2", "fig-prop far"), db(W, pr, "fig-prop"));
    }
    if (pr === "kb") out.push(<g key={pr}><circle cx={W[0]} cy={W[1] + 8} r="7" className="fig-prop" /><path d={`M${W[0] - 4} ${W[1] + 3} q4 -6 8 0`} className="fig-equip" strokeWidth="2" fill="none" /></g>);
    if (pr === "cable") {
      const f = pat.from || [190, 20];
      out.push(<g key={pr}>{line(f, W, 1.4, "fig-cable")}<circle cx={f[0]} cy={f[1]} r="4" className="fig-equip-fill" /></g>);
    }
    if (pr === "bench") out.push(<g key={pr}><rect x={H[0] - 62} y={H[1] + 7} width="92" height="6" rx="2" className="fig-equip-fill" />{line([H[0] - 50, H[1] + 13], [H[0] - 50, GROUND], 3, "fig-equip")}{line([H[0] + 18, H[1] + 13], [H[0] + 18, GROUND], 3, "fig-equip")}</g>);
    if (pr === "benchlow") out.push(<g key={pr}><rect x={S[0] - 26} y={S[1] + 6} width="34" height="6" rx="2" className="fig-equip-fill" />{line([S[0] - 14, S[1] + 12], [S[0] - 14, GROUND], 3, "fig-equip")}</g>);
    if (pr === "incline") out.push(<g key={pr}>{line(add(H, [4, 9]), add(S, [-5, 9]), 6, "fig-equip")}{line(add(H, [4, 9]), [H[0] + 4, GROUND], 3, "fig-equip")}</g>);
    if (pr === "seat" || pr === "seatlow") out.push(<g key={pr}><rect x={H[0] - 16} y={H[1] + 7} width="30" height="6" rx="2" className="fig-equip-fill" />{line([H[0] - 1, H[1] + 13], [H[0] - 1, GROUND], 3, "fig-equip")}</g>);
    if (pr === "seatback") out.push(<g key={pr}>{line(add(H, [2, 8]), add(S, [-4, 8]), 6, "fig-equip")}{line(add(H, [2, 8]), [H[0] + 2, GROUND], 3, "fig-equip")}</g>);
    if (pr === "pullbar") out.push(<g key={pr}>{line([W[0] - 46, W[1] - 3], [W[0] + 46, W[1] - 3], 3, "fig-equip")}</g>);
    if (pr === "dipbar") out.push(<g key={pr}>{line([W[0] - 16, W[1] + 4], [W[0] + 16, W[1] + 4], 3.5, "fig-equip")}{line([W[0] + 10, W[1] + 4], [W[0] + 10, GROUND], 3, "fig-equip")}</g>);
    if (pr === "pad") out.push(<circle key={pr} cx={A[0]} cy={A[1]} r="5" className="fig-equip-fill" />);
    if (pr === "sled") {
      const d = dir((pat.b.sh ?? 60) + 90, 18);
      out.push(<g key={pr}>{line(add(s.T, d), add(s.T, [-d[0], -d[1]]), 5, "fig-equip")}</g>);
    }
    if (pr === "box") out.push(<rect key={pr} x={A[0] - 16} y={A[1] + 3} width="38" height={GROUND - A[1] - 3} rx="2" className="fig-equip-fill" />);
    if (pr === "wheel") out.push(<circle key={pr} cx={W[0]} cy={W[1] + 3} r="7" className="fig-prop" />);
    if (pr === "tread") out.push(<g key={pr}><rect x="40" y={GROUND - 4} width="130" height="6" rx="3" className="fig-equip-fill" />{line([166, GROUND - 2], [176, 60], 3, "fig-equip")}</g>);
    if (pr === "bike") out.push(<g key={pr}><circle cx={H[0] + 30} cy={GROUND - 22} r="14" className="fig-equip" fill="none" strokeWidth="3" />{line([H[0], H[1] + 6], [H[0] + 30, GROUND - 22], 3, "fig-equip")}{line([H[0] + 30, GROUND - 22], [H[0] + 46, H[1] - 6], 3, "fig-equip")}</g>);
    if (pr === "rail") out.push(<g key={pr}>{line([20, GROUND - 6], [176, GROUND - 6], 3, "fig-equip")}<circle cx="182" cy={GROUND - 16} r="11" className="fig-equip-fill" /></g>);
  }
  void far; void K;
  return out;
}

function Figure({ pat, pose, hi }) {
  const s = skeleton(pose, pat);
  const c = (part) => (hi.includes(part) ? "fig hi" : "fig");
  return (
    <>
      <line x1="6" x2="194" y1={GROUND} y2={GROUND} className="fig-ground" />
      <g className="far">
        {poly([s.H, s.K2, s.A2, s.T2], 8, c("legs"))}
        {poly([s.S, s.E2, s.W2], 6, c("arms"))}
      </g>
      <Props pat={pat} s={s} />
      {poly([s.H, s.K, s.A, s.T], 9, c("legs"))}
      {line(s.H, s.S, 13, c("torso"))}
      <circle cx={s.head[0]} cy={s.head[1]} r={L.head} className={"fig-head " + (hi.includes("torso") ? "" : "")} />
      {poly([s.S, s.E, s.W], 7, c("arms"))}
    </>
  );
}

// The box that holds the figure in every frame, so it fills the space without jumping around.
function frameBox(pat, pad = 22) {
  const xs = [], ys = [];
  for (const k of [0, 0.5, 1]) {
    const s = skeleton(blend(pat.a, pat.b, k), pat);
    for (const p of Object.values(s)) { xs.push(p[0]); ys.push(p[1]); }
  }
  let x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(GROUND + 4, Math.max(...ys) + pad);
  const w = x1 - x0, h = y1 - y0, side = Math.max(w, h);
  x0 -= (side - w) / 2; y0 -= (side - h) / 2;
  return `${x0.toFixed(1)} ${y0.toFixed(1)} ${side.toFixed(1)} ${side.toFixed(1)}`;
}

export function useMotionPattern(e) {
  return useMemo(() => {
    const name = patternFor(e);
    const pat = PATTERNS[name];
    return { name, pat, box: frameBox(pat), thumbBox: frameBox(pat, 15), hi: HIGHLIGHT[e.muscle] || [] };
  }, [e]);
}

// Standing still: used for the round pictures in lists.
export function Pose({ e, k = 0.65 }) {
  const { pat, thumbBox, hi } = useMotionPattern(e);
  return (
    <svg viewBox={thumbBox} className="motion still" aria-hidden="true">
      <Figure pat={pat} pose={blend(pat.a, pat.b, ease(k))} hi={hi} />
    </svg>
  );
}

// Moving: about two seconds per rep. Pauses when off screen and for reduced-motion settings.
export default function Motion({ e, label }) {
  const { pat, box, hi } = useMotionPattern(e);
  const ref = useRef(null);
  const [k, setK] = useState(0.5);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setK(0.65); return; }
    let raf, visible = true, t0 = performance.now();
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    if (ref.current) io.observe(ref.current);
    const tick = (t) => {
      if (visible) {
        const ph = ((t - t0) / 2400) % 1;
        // hold briefly at each end, like a controlled rep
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
      <Figure pat={pat} pose={blend(pat.a, pat.b, k)} hi={hi} />
    </svg>
  );
}
