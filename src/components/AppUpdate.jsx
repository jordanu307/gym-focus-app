// iPhone app only: a newer Spotter is downloaded and one tap away. It waits until your workout is over.
import { useSyncExternalStore } from "react";
import { updates } from "../lib/native.js";
import { haptic } from "../lib/haptics.js";

export default function AppUpdate({ busy }) {
  const waiting = useSyncExternalStore(updates.subscribe, updates.waiting);
  if (!waiting || busy) return null;
  return <div className="app-update" role="status"><b>New version ready</b><button className="btn accent small" onClick={() => { haptic("success"); updates.use(); }}>Update</button></div>;
}
