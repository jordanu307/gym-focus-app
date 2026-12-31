import { createContext, useContext, useEffect, useState } from "react";
import { useStore, updateProfile, getState } from "../lib/store.js";
import { freshCheckIn } from "../lib/checkin.js";

const Check = createContext(null);
export const useCheck = () => useContext(Check);
const SAVED = ["sore", "pain", "feel"];

// What today's workout and Recovery share. How you feel (sore spots, pain, how hard the last workout was) is
// saved on this phone for two days. What you picked for today (muscles, time, swaps) lasts until reload or midnight.
export function CheckProvider({ children }) {
  const [day, setDay] = useState(new Date().toDateString());
  const [today, setToday] = useState({});
  const saved = useStore((s) => s.profile.checkIn);
  useEffect(() => {
    const refresh = () => {
      const date = new Date().toDateString();
      if (date !== day) { setToday({}); setDay(date); }
    };
    const timer = setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [day]);
  const update = (patch) => {
    const feel = Object.fromEntries(Object.entries(patch).filter(([k]) => SAVED.includes(k)));
    const rest = Object.fromEntries(Object.entries(patch).filter(([k]) => !SAVED.includes(k)));
    if (Object.keys(feel).length) updateProfile({ checkIn: { ...freshCheckIn(getState().profile.checkIn), ...feel, at: Date.now() } });
    if (Object.keys(rest).length) setToday((prev) => ({ ...prev, ...rest }));
  };
  return <Check.Provider value={{ check: { ...freshCheckIn(saved), ...today }, update, day }}>{children}</Check.Provider>;
}
