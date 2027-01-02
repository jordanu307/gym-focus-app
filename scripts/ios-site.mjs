// Puts the finished app inside the iPhone project (ios/site), so it opens without internet. Run with `npm run ios`.
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname, site = new URL("../ios/site/", import.meta.url).pathname;
const { files } = JSON.parse(readFileSync(join(dist, "app-files.json"), "utf8"));
rmSync(site, { recursive: true, force: true });
for (const f of [...Object.keys(files), "app-files.json"]) { mkdirSync(dirname(join(site, f)), { recursive: true }); cpSync(join(dist, f), join(site, f)); }
console.log("ios/site is ready. Open ios/Spotter.xcodeproj in Xcode and press Run.");
