import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The only other computers the finished app may talk to: Spotter's own Supabase project, and YouTube's privacy player
// inside its frame. The browser enforces this list, so code that got in some other way couldn't send anything out.
const supabase = readFileSync(new URL("./src/lib/supabase.js", import.meta.url), "utf8").match(/SUPABASE_URL = "(https:\/\/[a-z0-9]+\.supabase\.co)"/)[1];
export const POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "manifest-src 'self'", "worker-src 'none'",
  "img-src 'self' data: blob:", `media-src 'self' blob: ${supabase}`, `connect-src 'self' ${supabase}`,
  "frame-src 'self' https://www.youtube-nocookie.com", "object-src 'none'", "base-uri 'none'", "form-action 'none'",
].join("; ");
const safety = {
  name: "spotter-safety", apply: "build",
  transformIndexHtml: { order: "pre", handler: () => [
    { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: POLICY }, injectTo: "head-prepend" },
    { tag: "meta", attrs: { name: "referrer", content: "strict-origin-when-cross-origin" }, injectTo: "head-prepend" },
  ] },
};

// base "./" lets the same build work at https://<user>.github.io/<repo>/ and on localhost.
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), safety],
  // Two pages, built one after the other: the app, then the website about it (--mode site). Built together they share
  // style files, which changes the order the app's styles load in and lets old ones win.
  ...(mode === "site" ? { build: { emptyOutDir: false, copyPublicDir: false, rolldownOptions: { input: fileURLToPath(new URL("./about.html", import.meta.url)) } } } : {}),
  server: { host: true },
}));
