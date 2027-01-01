// "How it works", next to the Next time suggestions. Opens the full page at that part.
import { Suspense, lazy, useState } from "react";
const HowItWorks = lazy(() => import("../screens/HowItWorks.jsx"));

export default function HowNext() {
  const [open, setOpen] = useState(false);
  return <>
    <button className="how-btn" onClick={() => setOpen(true)}>How it works</button>
    {open && <Suspense fallback={null}><HowItWorks at="next" onBack={() => setOpen(false)} /></Suspense>}
  </>;
}
