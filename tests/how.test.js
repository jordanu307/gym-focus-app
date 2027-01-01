// "How Spotter works" tells people what goes in, never the exact math, and the public website doesn't point at the code.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("the page for everyone gives no thresholds or percents", () => {
  const s = read("src/screens/HowItWorks.jsx"), words = [...s.matchAll(/<(?:p|dd|dt|h2)[^>]*>([^<{]+)</g)].map((m) => m[1]).concat([...s.matchAll(/^ {2}\["[^"]+", "([^"]+)"\]/gm)].map((m) => m[1]).filter((t) => !t.startsWith("http")));
  assert.ok(words.length > 18, String(words.length));
  for (const t of words) { const left = t.replace("0 to 100", "").replace("10+ means at least 10", "").replace("Under 18", "").replace("under 18", ""); assert.ok(!/\d|percent|%/.test(left), t); }
});
test("the website and app don't link to the code", () => {
  for (const f of ["src/site/Site.jsx", "src/screens/Settings.jsx", "src/screens/HowItWorks.jsx", "public/privacy.html", "public/terms.html", "about.html", "index.html"]) assert.ok(!/github\.com\/jordanu307|code is public/i.test(read(f)), f);
});
