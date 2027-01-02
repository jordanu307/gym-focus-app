// Push-up answers, 0 to 100. 100 stands for "100 or more". No React here, so it's testable.
export const MOST_PUSH_UPS = 100;
// Older answers were "1 to 10" (5), "More than 10" (10), or yes and no.
export const pushUpCount = (v) => (v === true ? 10 : v === false ? 0 : v == null || v === "" ? null : Math.max(0, Math.min(MOST_PUSH_UPS, Math.round(+v) || 0)));
export const pushUpWords = (n) => (n === 0 ? "None yet" : n >= MOST_PUSH_UPS ? "100+" : String(n));
