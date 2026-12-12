import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { IconClose } from "./icons.jsx";

// Bottom sheet. Closes on Escape or the close button.
export default function Sheet({ title, onClose, children, tall = false }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Rendered at the end of <body> so it always sits above the camera and the tab bar.
  return createPortal(
    <div className="sheet-wrap" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={"sheet" + (tall ? " tall" : "")} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="sheet-head">
          <h2>{title}</h2>
          {onClose && <button className="icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>}
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
