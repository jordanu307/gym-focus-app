// Talks to the iPhone app (ios/Spotter/WebScreen.swift). On the website there's nobody to talk to: IN_APP is false, every
// ask() answers null right away, and callers do what the browser can do instead.
const port = typeof window !== "undefined" ? window.webkit?.messageHandlers?.spotter : null;
export const IN_APP = !!port;
// The page Google sign-in comes back to. Supabase only allows addresses on its list (Authentication, URL Configuration).
export const APP_RETURN = "io.github.jordanu307.spotter://signed-in";
// Links people share always go to the website. Inside the app, location would be an address that only works there.
export const SITE_URL = "https://jordanu307.github.io/gym-focus-app/";

export const ask = async (what, more = {}) => {
  if (!port) return null;
  try { return await port.postMessage({ do: what, ...more }); } catch { return null; } // an older app that can't do this yet
};

// Is this color dark? Then the phone's clock and battery need to be white.
export const isDarkColor = (hex) => {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || "");
  return !!m && 0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16) < 128;
};

// ---------- A newer version, downloaded and waiting ----------
let waiting = false;
const listeners = new Set();
const ready = () => { waiting = true; listeners.forEach((l) => l()); };
export const updates = { subscribe: (l) => (listeners.add(l), () => listeners.delete(l)), waiting: () => waiting, use: () => ask("update") };

// Called once the app is on the screen. Telling the iPhone app it worked is also what stops it from going back a version.
export function startNative() {
  if (!port) return;
  window.addEventListener("spotter-update", ready);
  ask("ready").then((update) => { if (update === true) ready(); });
  const bar = document.querySelector('meta[name="theme-color"]'), match = () => ask("clock", { light: isDarkColor(bar.content) });
  match();
  new MutationObserver(match).observe(bar, { attributes: true, attributeFilter: ["content"] });
}

// ---------- Things that work in both ----------
// Keeps the screen on until you call what it returns.
export function keepAwake() {
  if (port) { ask("awake", { on: true }); return () => ask("awake", { on: false }); }
  let lock = null, over = false;
  const grab = async () => { try { lock = await navigator.wakeLock?.request("screen"); if (over) lock?.release(); } catch { /* unsupported */ } };
  const back = () => document.visibilityState === "visible" && grab(); // the browser lets go when you leave the page
  grab();
  document.addEventListener("visibilitychange", back);
  return () => { over = true; document.removeEventListener("visibilitychange", back); lock?.release?.().catch?.(() => {}); };
}

export const canShareLinks = () => IN_APP || !!navigator.share;
// Opens the share sheet for a link. False if it was closed.
export async function shareLink(text, url = SITE_URL) {
  if (port) return !!(await ask("share", { text, url }));
  try { await navigator.share({ title: "Spotter", text, url }); return true; } catch { return false; }
}

const toText = (blob) => new Promise((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
// Sends a video or picture through the iPhone's share sheet. null on the website.
export async function shareFile(blob, name) {
  if (!port) return null;
  return (await ask("share", { name, data: await toText(blob) })) ? "shared" : "cancelled";
}
