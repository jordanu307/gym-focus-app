import { useEffect, useState } from "react";

// The current time, refreshed every `ms`. Only the small component that shows a clock re-renders,
// not the whole screen, which keeps taps instant.
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
