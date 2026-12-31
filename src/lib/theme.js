// Light, dark, or the same as the phone ("auto"). The choice is saved with your settings.
import { getState, subscribe } from "./store.js";
const media = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
export const isDark = () => { const t = getState().profile.theme || "auto"; return t === "dark" || (t === "auto" && !!media?.matches); };
function apply() {
  const dark = isDark(), root = document.documentElement;
  if (root.dataset.theme === (dark ? "dark" : "light")) return;
  root.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#11121a" : "#ffffff");
}
export function startTheme() {
  apply();
  subscribe(apply);
  media?.addEventListener?.("change", apply);
}
