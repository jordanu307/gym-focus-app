import { createContext, useContext, useEffect, useState } from "react";

const Check = createContext(null);
export const useCheck = () => useContext(Check);
const empty = { sore: [], sleep: "", pulse: "", pain: false };

// Shared with Recovery. Never write daily responses into a profile or workout.
export function CheckProvider({ children }) {
  const [day, setDay] = useState(new Date().toDateString());
  const [check, set] = useState(empty);
  useEffect(() => {
    const refresh = () => {
      const date = new Date().toDateString();
      if (date !== day) { set(empty); setDay(date); }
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
  const update = patch => set(prev => ({ ...prev, ...patch }));
  return <Check.Provider value={{ check, update, day }}>{children}</Check.Provider>;
}
