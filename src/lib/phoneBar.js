// The strip behind your phone's clock and battery matches a page with its own color, so the clock turns white on dark ones and
// black on light ones. `color` is the color itself, or the name of the CSS variable that holds it on `page`. `slide`
// says when to look again.
import { useEffect } from "react";
import { isDark } from "./theme.js";

export function usePhoneBar(color, page, slide) {
  useEffect(() => {
    const bar = color && document.querySelector('meta[name="theme-color"]'), el = page && document.querySelector(page);
    if (!bar) return;
    bar.content = color.startsWith("--") ? (el && getComputedStyle(el).getPropertyValue(color).trim()) || bar.content : color;
    return () => { bar.content = isDark() ? "#11121a" : "#ffffff"; };
  }, [color, page, slide]); // eslint-disable-line react-hooks/exhaustive-deps
}
