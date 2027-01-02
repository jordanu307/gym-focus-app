import test from "node:test";
import assert from "node:assert/strict";

function storage(t, initial = {}) {
  const data = new Map(Object.entries(initial));
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v),
  } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else delete globalThis.localStorage;
  });
  return data;
}

test("first sign-in claims offline data before the network responds, other accounts get separate keys", async t => {
  storage(t);
  const a = await import("../src/lib/localAccount.js?first");
  assert.equal(a.selectAccount("a"), false);
  assert.equal(a.readSync().user, "a");
  a.writeSync({ user: "a", done: { lift: "saved" } });
  assert.equal(a.selectAccount("b"), true);
  assert.equal(a.readSync(), null);
  a.writeSync({ user: "b", done: {} });
  const reloaded = await import("../src/lib/localAccount.js?reload");
  assert.equal(reloaded.phoneKey(), "spotter.v4.b");
  assert.equal(reloaded.selectAccount("a"), true);
  assert.equal(reloaded.phoneKey(), "spotter.v4");
  assert.deepEqual(reloaded.readSync().done, { lift: "saved" });
  assert.equal(a.readSync().user, "b"); // another tab still using b
});

test("an old switch with unknown ownership never adopts or deletes the previous local copy", async t => {
  const data = storage(t, { "spotter.v4": "private", "spotter.sync.v1": JSON.stringify({ user: "b", backup: { at: null } }) });
  const account = await import("../src/lib/localAccount.js?legacy");
  for (const id of ["b", "a", "b"]) {
    assert.ok(account.selectAccount(id));
    assert.notEqual(account.phoneKey(), "spotter.v4");
  }
  assert.equal(data.get("spotter.v4"), "private");
});

test("unreadable ownership information blocks account adoption", async t => {
  storage(t, { "spotter.sync.v1": "{" });
  const account = await import("../src/lib/localAccount.js?invalid");
  assert.throws(() => account.selectAccount("new"), SyntaxError);
});
