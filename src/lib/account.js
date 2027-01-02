// Accounts: "Sign in with Google" through Supabase, your profile, and saving your workouts online.
//
// The app still works the same without signing in: everything is kept on the phone first. Signing in
// adds a copy in your account, so workouts, routines and your plan survive a new phone, and friends can see your workouts.
// Who can see what is decided by the database rules in supabase/migrations, not by this file.
import { useSyncExternalStore } from "react";
import { supabase } from "./supabase.js";
import { selectAccount, readSync, writeSync } from "./localAccount.js";
import { loadAccountState, applyBackup, getState, subscribe, updateProfile, mergeWorkouts, takeEdits, IS_DEMO } from "./store.js";
import { gradeWorkout } from "./grade.js";
import { workoutVolume } from "./stats.js";
import { findExercise } from "../data/exercises.js";
import { removeAllClips, uploadPendingClips } from "./clips.js";
import { cleanBackup, cleanWorkout, forOnline, mergeBackups, safePicture } from "./clean.js";
import { clearSocial, refreshSocial } from "./social.js";
import { APP_RETURN, IN_APP, ask } from "./native.js";
import { eraseFrames } from "./frames.js";

const AUTO_USERNAME = /^user[0-9a-f]{10}$/; // the temporary username a new account starts with
// Friends are found by username, so a new account isn't findable until you pick one.
export const needsUsername = (account) => !!account.user && AUTO_USERNAME.test(account.profile?.username || "");
const USERNAME = /^[a-z0-9._]{3,20}$/;

let sessionScope = new AbortController();
let acct = { slotVersion: 0, ready: IS_DEMO, user: null, profile: null, syncing: false, note: "" };
const listeners = new Set();
const set = (patch) => { acct = { ...acct, ...patch }; listeners.forEach((l) => l()); };

export function useAccount() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => acct);
}
export const getAccount = () => acct;

// ---------- Signing in and out ----------
export async function signInWithGoogle() {
  if (IN_APP) return signInFromApp();
  // Come back to the page you're on (the Spotter site, or the test copy on a laptop).
  const back = location.origin + location.pathname;
  const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back } });
  if (error) set({ note: "Couldn't open Google sign-in. Check your connection and try again." });
}

// In the iPhone app, Google opens in Apple's sign-in window. It hands back a one-time code, which only this phone can use.
async function signInFromApp() {
  const sorry = () => set({ note: "Google sign-in didn't finish. Check your connection and try again." });
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: APP_RETURN, skipBrowserRedirect: true } });
  if (error || !data?.url) return sorry();
  const back = await ask("signIn", { url: data.url });
  if (typeof back !== "string") return; // you closed it
  const code = back.startsWith(APP_RETURN) && new URL(back).searchParams.get("code");
  if (!code || (await supabase.auth.exchangeCodeForSession(code)).error) return sorry();
  set({ note: "" });
  return true;
}

export async function signOut() {
  await supabase.auth.signOut();
  clearSocial();
  set({ user: null, profile: null, note: "" });
}

// Deletes your account and everything saved in it. Workouts on this phone stay on this phone.
export async function deleteAccount() {
  const { signal } = sessionScope;
  // Shared clips first (they're files, not database rows), then the account and everything in it. If the clips can't
  // be deleted, stop: once the account is gone nobody could delete them anymore.
  try { await removeAllClips(); } catch { return "Your shared clips couldn't be deleted. Check your connection and try again."; }
  if (signal.aborted) return "The signed-in account changed.";
  const { error } = await supabase.rpc("delete_my_account").abortSignal(signal);
  if (signal.aborted) return "The signed-in account changed.";
  if (error) return error.message;
  await supabase.auth.signOut();
  clearSocial();
  // The workouts stay on this phone. A new account never just inherits them, because it may be someone else's: LeftBehind asks.
  try { writeSync({ ...readSync(), gone: 1 }); } catch { /* full */ }
  set({ user: null, profile: null, note: "" });
  return null;
}

// Clears everything Spotter saved on this phone (for selling it, or if someone else uses it). Your account isn't touched.
export async function eraseThisPhone() {
  if (!IS_DEMO) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    await eraseFrames().catch(() => {});
  }
  const mine = IS_DEMO ? ["spotter.demo"] : ["spotter.", "sb-"];
  for (const key of Object.keys(localStorage)) if (mine.some((m) => key.startsWith(m))) localStorage.removeItem(key);
  location.replace(location.pathname + (IS_DEMO ? "?demo" : ""));
}

if (!IS_DEMO) {
  supabase.auth.onAuthStateChange((event, session) => {
    const user = session?.user || null;
    if (user?.id !== acct.user?.id) {
      sessionScope.abort();
      sessionScope = new AbortController();
      clearSocial();
      let changed = false;
      try { changed = user && selectAccount(user.id); }
      catch {
        // If we can't prove who owns local data, never sync it.
        set({ ready: true, user: null, profile: null, syncing: false, note: "Can’t open this account. Check browser storage and try again." });
        return;
      }
      if (changed) loadAccountState();
      set({ profile: null, note: "", slotVersion: acct.slotVersion + (changed ? 1 : 0), user });
    }
    set({ ready: true, user });
    // Supabase asks that nothing else is awaited inside this callback, so the work starts right after.
    if (user && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
      const { signal } = sessionScope;
      setTimeout(() => afterSignIn(user, signal), 0);
    }
    if (!user) set({ profile: null });
  });
}

async function afterSignIn(user, signal) {
  if (signal.aborted) return;
  // Tidy the address bar after coming back from Google.
  if (location.search.includes("code=")) history.replaceState(null, "", location.pathname);
  await loadProfile(user, signal);
  if (signal.aborted) return;
  await syncNow();
  if (!signal.aborted) refreshSocial();
}

// ---------- Profile ----------
async function loadProfile(user, signal) {
  const { data: server, error } = await supabase.from("profiles").select("id, username, name, avatar").eq("id", user.id).single();
  if (signal.aborted || error || !server) return;
  const local = getState().profile;
  if (AUTO_USERNAME.test(server.username) && (USERNAME.test(local.username || "") || (local.name && local.name !== server.name))) {
    // A new account: bring over the profile you already set up on this phone, not your full Google name.
    const res = await saveProfileOnline({ username: local.username, name: local.name || server.name, photo: local.photo }, user.id);
    if (signal.aborted) return;
    const note = res.error?.startsWith("That name") ? res.error : res.taken ? `Someone already has @${local.username}. Pick a new username in Edit profile so friends can find you.` : res.error || "";
    set({ profile: res.profile || server, note });
    return;
  }
  // An account that already has a profile: show it on this phone too.
  updateProfile({
    username: (AUTO_USERNAME.test(server.username) ? local.username : server.username) || "",
    name: server.name || local.name || "",
    photo: safePicture(server.avatar) || local.photo || "",
  });
  set({ profile: server });
}

// Saves your name, username and photo on this phone and, if you're signed in, to your account.
// Returns an error message to show, or null.
export async function saveProfile({ name, username, photo }) {
  updateProfile({ name, username, photo });
  if (!acct.user) return null;
  const { signal } = sessionScope;
  const res = await saveProfileOnline({ name, username, photo }, acct.user.id);
  if (signal.aborted) return null;
  if (res.profile) set({ profile: res.profile, note: acct.note.startsWith("Someone already has") ? "" : acct.note });
  return res.error;
}

async function saveProfileOnline({ name, username, photo }, id) {
  const row = { name: (name || "").slice(0, 40), avatar: photo ? await smallAvatar(photo) : null, updated_at: new Date().toISOString() };
  if (USERNAME.test(username || "")) row.username = username;
  const { data, error } = await supabase.from("profiles").update(row).eq("id", id).select("id, username, name, avatar").single();
  if (error?.code === "23505") return { error: "That username is taken. Try another one.", taken: true };
  if (error?.message === "rude_words") return { error: "That name or username isn't allowed. Pick another one.", taken: true };
  if (error) return { error: "Your profile couldn't be saved online. It's still saved on this phone." };
  return { profile: data, error: null };
}

// The profile photo goes online as a small picture (about 10 KB).
async function smallAvatar(dataUrl) {
  try {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    c.getContext("2d").drawImage(img, 0, 0, 160, 160);
    return c.toDataURL("image/jpeg", 0.8);
  } catch {
    return null;
  }
}

// ---------- Workouts ----------
// Remembers which version of each workout was already saved online, so only changes are sent.
// A short fingerprint of a workout, to notice when it changed.
function fingerprint(row) {
  const str = JSON.stringify(row);
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function toRow(w, all, find) {
  const g = gradeWorkout(w, all.filter((x) => x.id !== w.id), find);
  return {
    id: w.id,
    title: (w.title || "").slice(0, 80),
    started_at: new Date(w.startedAt).toISOString(),
    ended_at: w.endedAt ? new Date(w.endedAt).toISOString() : null,
    grade: g?.score ?? null,
    volume: Math.round(workoutVolume(w)),
    visibility: w.visibility === "private" ? "private" : "friends",
    data: forOnline(w),
  };
}

let syncing = null;
let again = false;
export function syncNow() {
  if (!acct.user) return Promise.resolve();
  if (syncing) { again = true; return syncing; }
  const { signal } = sessionScope;
  syncing = (async () => {
    set({ syncing: true });
    try {
      const me = acct.user.id;
      const saved = readSync() || { user: me, done: {} };
      if (saved.user !== me) throw Error("Wrong account");
      // Older builds kept a list of workouts belonging to other accounts.
      const others = new Set(saved.others || []);

      // 1. Workouts you deleted on this phone are deleted from your account first, so they don't come back.
      const localIds = new Set(getState().workouts.map((w) => w.id));
      const gone = Object.keys(saved.done).filter((id) => !localIds.has(id));
      if (gone.length) {
        const { error } = await supabase.from("workouts").delete().eq("user_id", me).in("id", gone).abortSignal(signal);
        if (signal.aborted) return;
        if (error) throw error;
        gone.forEach((id) => delete saved.done[id]);
        writeSync(saved);
      }

      // 2. Workouts in your account that aren't on this phone yet (saved from another phone).
      const { data: mine, error: pullError } = await supabase.from("workouts").select("id, data").eq("user_id", me).abortSignal(signal);
      if (signal.aborted) return;
      if (pullError) throw pullError;
      const have = new Set(getState().workouts.map((w) => w.id));
      const missing = (mine || []).filter((r) => !have.has(r.id)).map((r) => cleanWorkout(r.data, r.id));
      if (missing.length) mergeWorkouts(missing);
      // Edited on another phone: bring the edit here before anything goes up, so the old version can't replace it.
      takeEdits((mine || []).filter((r) => have.has(r.id) && r.data?.editedAt && !others.has(r.id)).map((r) => cleanWorkout(r.data, r.id)));
      // Anything in your account counts as saved, so deleting it on this phone deletes it online too.
      for (const r of mine || []) if (!saved.done[r.id]) saved.done[r.id] = "remote";

      // 3. New or changed workouts on this phone go up.
      const st = getState();
      const find = (id) => findExercise(id, st.customExercises);
      const rows = [];
      for (const w of st.workouts) {
        if (others.has(w.id) && !saved.done[w.id]) continue;
        const row = toRow(w, st.workouts, find);
        const fp = fingerprint(row);
        if (saved.done[w.id] !== fp && !missing.some((m) => m.id === w.id)) rows.push([row, fp]);
      }
      for (let i = 0; i < rows.length; i += 50) {
        const part = rows.slice(i, i + 50);
        const { error } = await supabase.from("workouts").upsert(part.map(([r]) => ({ ...r, user_id: me })), { onConflict: "user_id,id" }).abortSignal(signal);
        if (signal.aborted) return;
        if (error) throw error;
        part.forEach(([r, fp]) => { saved.done[r.id] = fp; });
      }
      writeSync(saved);
      await syncBackup(me, signal);
      if (signal.aborted) return;
      set({ note: acct.note.startsWith("Couldn't save") ? "" : acct.note });
      // Now that the workouts are online, share any clips that are waiting.
      uploadPendingClips();
    } catch {
      if (signal.aborted) return;
      set({ note: "Couldn't save your workouts online right now. They're safe on this phone and will save later." });
    } finally {
      set({ syncing: false });
      syncing = null;
      if (again) { again = false; setTimeout(syncNow, 1000); }
    }
  })();
  return syncing;
}

// Routines, exercises you made and your training settings. If only one side changed, that side is copied to the other;
// if both did, they're put together so nothing you made is lost.
async function syncBackup(me, signal) {
  const fp = () => fingerprint(cleanBackup(getState())), keep = (backup) => writeSync({ ...readSync(), backup });
  const { data: row, error } = await supabase.from("backups").select("data, updated_at").eq("user_id", me).abortSignal(signal).maybeSingle();
  if (signal.aborted || error) return; // retry backups independently of clip sharing
  const put = async () => {
    const now = fp(), sent = await supabase.from("backups").upsert({ data: cleanBackup(getState()) }, { onConflict: "user_id" }).select("updated_at").abortSignal(signal).single();
    if (signal.aborted || sent.error) return;
    keep({ fp: now, at: sent.data.updated_at });
  };
  const last = readSync()?.backup, changed = last?.fp !== fp();
  if (!row || row.updated_at === last?.at) return changed ? put() : undefined;
  const online = cleanBackup(row.data);
  if (last && !changed) { applyBackup(online); return keep({ fp: fp(), at: row.updated_at }); }
  applyBackup(mergeBackups(cleanBackup(getState()), online));
  return put();
}

// Save a couple of seconds after anything changes (a finished workout, an edit, a delete).
if (!IS_DEMO) {
  let timer = null;
  let last = getState(), trained = false;
  subscribe(() => {
    const now = getState(), before = last;
    last = now;
    if (now.workouts !== before.workouts) trained = true;
    else if (now.routines === before.routines && now.customExercises === before.customExercises && now.profile === before.profile) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Most changes to your profile (a check-in, a photo) aren't in the backup, so they don't use the internet.
      if (!acct.user) return;
      if (!trained && fingerprint(cleanBackup(getState())) === readSync()?.backup?.fp) return;
      trained = false;
      syncNow();
    }, 2500);
  });
  if (typeof window !== "undefined") window.addEventListener("online", () => syncNow());
}
