import { useEffect, useState } from "react";

export const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// A number that counts up to `to`. Shows the final number straight away with reduced motion.
export function useCountUp(to, { ms = 900, delay = 0 } = {}) {
  const [value, set] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (calm()) { set(to); return; }
    let frame;
    const begin = performance.now() + delay;
    const tick = (now) => {
      const t = Math.max(0, Math.min(1, (now - begin) / ms));
      set(to * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, ms, delay]);
  return value;
}
