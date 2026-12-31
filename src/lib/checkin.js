// The check-in after a workout. It only steers your own suggestions, stays on this phone, and is forgotten
// after two days, about as long as soreness lasts.
export const FEELS = { easy: "Easy", right: "Just right", hard: "Hard", much: "Too much" };
const KEEP = 48 * 3600e3;
export function freshCheckIn(saved, now = Date.now()) {
  const ok = saved && now - saved.at < KEEP;
  return { sore: ok ? saved.sore ?? [] : [], pain: ok ? !!saved.pain : false, feel: ok ? saved.feel ?? "" : "" };
}
