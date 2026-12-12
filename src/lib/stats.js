// Numbers for the profile and leaderboard, worked out from saved sessions.
export const sessionMs = (s) => (s.endedAt || s.startedAt) - s.startedAt;
export const setReps = (set) => set.actual ?? set.counted;
export const sessionReps = (s) => s.sets.reduce((n, set) => n + setReps(set), 0);
export const sessionVolume = (s) => s.sets.reduce((n, set) => n + setReps(set) * (set.weight || 0), 0);

export function sessionQuality(s) {
  const reps = s.sets.flatMap((set) => set.reps || []);
  if (!reps.length) return null;
  return Math.round(reps.reduce((n, r) => n + r.score, 0) / reps.length);
}

export function focusPct(s) {
  const total = sessionMs(s);
  if (!total) return 100;
  return Math.max(0, Math.round(100 * (1 - (s.awayMs || 0) / total)));
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function streakDays(sessions, now = new Date()) {
  const days = new Set(sessions.map((s) => dayKey(new Date(s.startedAt))));
  let n = 0;
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1); // today not done yet: streak still counts through yesterday
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// Minutes lifted per day, Sunday to Saturday, for the week containing `ref` (offset in weeks).
export function weekMinutes(sessions, offset = 0, ref = new Date()) {
  const start = new Date(ref);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay() + offset * 7);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const days = Array(7).fill(0);
  for (const s of sessions) {
    if (s.startedAt < start || s.startedAt >= end) continue;
    days[new Date(s.startedAt).getDay()] += sessionMs(s) / 60000;
  }
  return { start, days };
}

export function totals(sessions) {
  return {
    ms: sessions.reduce((n, s) => n + sessionMs(s), 0),
    longestMs: sessions.reduce((n, s) => Math.max(n, sessionMs(s)), 0),
    reps: sessions.reduce((n, s) => n + sessionReps(s), 0),
    sets: sessions.reduce((n, s) => n + s.sets.length, 0),
  };
}

// How often the camera count matched what you said you did.
export function counterAccuracy(sessions) {
  const sets = sessions.flatMap((s) => s.sets).filter((set) => set.actual != null);
  if (!sets.length) return null;
  const exact = sets.filter((set) => set.actual === set.counted).length;
  const miss = sets.reduce((n, set) => n + Math.abs(set.actual - set.counted), 0) / sets.length;
  return { sets: sets.length, exactPct: Math.round((100 * exact) / sets.length), avgMiss: miss };
}

export function fmtDuration(ms, { seconds = false } = {}) {
  const t = Math.round(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  if (h) return `${h}h ${m}m`;
  if (seconds && m < 10) return m ? `${m}m ${s}s` : `${s}s`;
  return `${m}m`;
}

export function fmtClock(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? h + ":" : ""}${mm}:${String(s).padStart(2, "0")}`;
}
