// When the live workout's screen goes dark. Every half second the app asks shouldDim(), instead of setting one alarm that
// a stray tap, an open menu or a selected box could cancel for good.
export const DIM_TIMES = [[5, "5 seconds"], [10, "10 seconds"], [15, "15 seconds"], [30, "30 seconds"], [60, "1 minute"], [120, "2 minutes"]];
// Dimming is always on. Older versions had "Never" (0) and 20 seconds.
export const dimValue = (profile) => { const s = profile.dimSec ?? 10; return DIM_TIMES.some(([v]) => v === s) ? s : s === 20 ? 15 : 10; };

// Seconds without a touch before it goes dark. Something open on top, like a menu or how to do a lift, gets longer.
export const dimAfter = (profile, { menu = false, reading = false } = {}) => Math.max(dimValue(profile), reading ? 60 : menu ? 30 : 0);

// touched: the last time you did anything. restEnds: when the rest timer runs out, if it's going. The last 5 seconds of a
// rest are always bright, and it isn't worth going dark for less than 3 seconds before that.
export const shouldDim = ({ now, touched, after, restEnds = null }) => now - touched >= after * 1000 && !(restEnds && restEnds - now <= 8000);
