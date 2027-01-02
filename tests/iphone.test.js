// The iPhone app: the page and the Swift side have to agree with each other. Nothing here needs a Mac.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { APP_RETURN, IN_APP, SITE_URL, ask, isDarkColor, shareFile } from "../src/lib/native.js";

const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), web = read("ios/Spotter/WebScreen.swift"), site = read("ios/Spotter/Site.swift"), project = read("ios/Spotter.xcodeproj/project.pbxproj");

test("on the website the iPhone part does nothing", async () => { assert.equal(IN_APP, false); assert.equal(await ask("haptic"), null); assert.equal(await shareFile({}, "x"), null); });
test("the phone's clock is white on dark pages", () => { assert.ok(isDarkColor("#11121a") && isDarkColor("#000000")); assert.ok(!isDarkColor("#ffffff") && !isDarkColor("#fafafd") && !isDarkColor("") && !isDarkColor("white")); });
test("both sides use the same names and addresses", () => {
  const scheme = APP_RETURN.split("://")[0]; assert.ok(web.includes(`callbackURLScheme: "${scheme}"`)); assert.equal(project.split(`PRODUCT_BUNDLE_IDENTIFIER = ${scheme};`).length, 3);
  assert.ok(site.includes(`URL(string: "${SITE_URL}")`)); const host = read("src/lib/supabase.js").match(/https:\/\/([a-z0-9]+\.supabase\.co)/)[1]; assert.ok(web.includes(`url.host() == "${host}"`), "sign-in only ever opens Spotter's own Supabase");
  const src = readdirSync(new URL("../src", import.meta.url), { recursive: true }).filter((f) => /\.jsx?$/.test(f)).map((f) => read("src/" + f)).join("\n");
  const asked = new Set([...src.matchAll(/\bask(?:Phone)?\("([a-zA-Z]+)"/g)].map((m) => m[1])), known = new Set([...web.matchAll(/case "([a-zA-Z]+)":/g)].map((m) => m[1]));
  for (const job of asked) assert.ok(known.has(job), `the app doesn't know "${job}"`); for (const job of ["ready", "update", "haptic", "awake", "clock", "alerts", "rest", "signIn", "share"]) assert.ok(asked.has(job) && known.has(job), job);
});
test("only Spotter's own page can use the iPhone features, and it has no outside code", () => {
  assert.match(web, /isMainFrame, message\.frameInfo\.securityOrigin\.protocol == Site\.scheme/); assert.doesNotMatch(project, /XCRemoteSwiftPackageReference|Podfile|\.xcframework/); assert.doesNotMatch(web + site, /NSAllowsArbitraryLoads|http:\/\//);
  for (const f of readdirSync(new URL("../ios/Spotter", import.meta.url)).filter((f) => f.endsWith(".swift"))) { assert.ok(project.includes(`${f} in Sources`), f); for (const [, lib] of read("ios/Spotter/" + f).matchAll(/^import (\w+)/gm)) assert.ok(["UIKit", "WebKit", "Foundation", "CryptoKit", "AuthenticationServices", "SafariServices", "UserNotifications"].includes(lib), lib); }
});
test("the finished app lists its files for the iPhone app", { skip: !existsSync(new URL("../dist/app-files.json", import.meta.url)) }, () => {
  const { id, built, files } = JSON.parse(read("dist/app-files.json")); assert.match(id, /^[0-9a-f]{16}$/); assert.ok(built > 1.7e9); assert.ok(files["index.html"] && files["icon-180.png"]);
  for (const f of Object.keys(files)) assert.ok(existsSync(new URL("../dist/" + f, import.meta.url)), f); assert.ok(!Object.keys(files).some((f) => /about|^site\//.test(f)));
  for (const [, f] of read("dist/index.html").matchAll(/(?:src|href)="\.\/([^"]+)"/g)) assert.ok(files[f], f);
  for (const kind of new Set(Object.keys(files).map((f) => f.split(".").pop()))) assert.ok(site.includes(`"${kind}": "`), `Site.swift doesn't know .${kind} files`);
});
