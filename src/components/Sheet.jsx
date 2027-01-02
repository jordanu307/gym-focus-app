import { createContext, useContext, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IconArrowLeft, IconClose } from "./icons.jsx";

// Only the top-most sheet or screen reacts to Escape, and the page behind stops scrolling.
let open = 0;
function useLayer(ref, onClose) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    open++;
    document.body.classList.add("locked");
    ref.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      const layers = document.querySelectorAll("[data-layer]");
      if (layers[layers.length - 1] === ref.current) closeRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (--open === 0) document.body.classList.remove("locked");
    };
  }, [ref]);
}

// Bottom sheet for short choices and forms.
export default function Sheet({ title, onClose, children, tall = false, foot }) {
  const ref = useRef(null);
  useLayer(ref, onClose);
  return createPortal(
    <div className="sheet-wrap">
      <div className={"sheet" + (tall ? " tall" : "")} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} data-layer>
        <div className="sheet-head">
          <h2>{title}</h2>
          {onClose && <button className="round-btn sm" onClick={onClose} aria-label="Close"><IconClose size={18} /></button>}
        </div>
        <div className="sheet-body">{children}</div>
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>,
    document.body,
  );
}

// Pages you read (a workout, an exercise, Settings) keep the bar at the bottom on phones. Only the page itself: anything it
// opens on top, like an editor with a Save button, covers the whole screen so a stray tap can't lose your changes.
const Bar = createContext(false);
export const WithBar = ({ children }) => <Bar.Provider value={true}>{children}</Bar.Provider>;

// Full-screen page that slides over the tabs, with a round back button.
export function Screen({ title, serif = false, onBack, right, children, foot, label, className = "", dismiss = false, head }) {
  const ref = useRef(null);
  useLayer(ref, onBack);
  const bar = useContext(Bar);
  return createPortal(
    <Bar.Provider value={false}>
    <section className={"screen " + className + (bar ? " with-bar" : "")} role="dialog" aria-modal="true" aria-label={label || title} tabIndex={-1} ref={ref} data-layer>
      <header className="screen-head">
        <button className="round-btn" onClick={onBack} aria-label={dismiss ? "Close" : "Back"}>{dismiss ? <IconClose size={22} /> : <IconArrowLeft size={22} />}</button>
        {head || (serif ? <h1 className="title">{title}</h1> : <h1 className="screen-title">{title}</h1>)}
        <div className="screen-right">{right}</div>
      </header>
      <div className="screen-body">{children}</div>
      {foot && <div className="screen-foot">{foot}</div>}
    </section>
    </Bar.Provider>,
    document.body,
  );
}
