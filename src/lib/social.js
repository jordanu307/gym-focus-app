// Friends: finding people, friend requests, and friends' workouts.
//
// Everything here goes through the database rules (supabase/migrations), so the app can only ever
// see what those rules allow: you find people by the start of their username, and a workout shows up
// only for its owner and the owner's accepted friends (and never if it's marked private).
import { useSyncExternalStore } from "react";
import { supabase } from "./supabase.js";
import { getAccount } from "./account.js";
import { IS_DEMO } from "./store.js";
import { cleanWorkout } from "./clean.js";
import { demoSocial } from "./demoFriends.js";

const PROFILE = "id, username, name, avatar";
const WORKOUT = "user_id, id, title, started_at, ended_at, grade, volume, visibility, data, video_key, video_expires_at";

let social = { loaded: false, friends: [], incoming: [], outgoing: [], workouts: [], error: "", ...(IS_DEMO ? demoSocial() : {}) };
let loadedAt = 0;
const listeners = new Set();
const set = (patch) => { social = { ...social, ...patch }; listeners.forEach((l) => l()); };

export function useSocial() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => social);
}
export const getSocial = () => social;
let revision = 0;
export function clearSocial() {
  revision++;
  running = null;
  met.clear();
  loadedAt = 0;
  set({ loaded: false, friends: [], incoming: [], outgoing: [], workouts: [], error: "" });
}

const me = () => getAccount().user?.id;

// A friend's workout as the app's usual workout shape, plus who it belongs to.
export const fromRow = (r) => ({ ...cleanWorkout(r.data, r.id), owner: r.user_id, grade: r.grade, video: r.video_key && new Date(r.video_expires_at) > new Date() ? r.video_key : null });

// Reloads friends, requests and friends' recent workouts. Quiet if it ran in the last `maxAge` ms.
let running = null;
export function refreshSocial(maxAge = 0) {
  if (IS_DEMO || !me()) return Promise.resolve();
  if (running) return running;
  if (maxAge && Date.now() - loadedAt < maxAge) return Promise.resolve();
  const started = revision;
  running = (async () => {
    try {
      const id = me();
      const { data: links, error } = await supabase.from("friendships")
        .select(`requester, addressee, status, created_at, from:profiles!friendships_requester_fkey(${PROFILE}), to:profiles!friendships_addressee_fkey(${PROFILE})`);
      if (started !== revision) return;
      if (error) throw error;
      const friends = [], incoming = [], outgoing = [];
      for (const l of links || []) {
        const other = l.requester === id ? l.to : l.from;
        if (!other) continue;
        if (l.status === "accepted") friends.push(other);
        else if (l.addressee === id) incoming.push(other);
        else outgoing.push(other);
      }
      // The last 30 days of friends' workouts: enough for the feed and this week's leaderboard.
      let workouts = [];
      if (friends.length) {
        const since = new Date(Date.now() - 30 * 864e5).toISOString();
        const { data, error: wErr } = await supabase.from("workouts").select(WORKOUT)
          .in("user_id", friends.map((f) => f.id)).gte("started_at", since).order("started_at", { ascending: false }).limit(200);
        if (started !== revision) return;
        if (wErr) throw wErr;
        workouts = data || [];
      }
      friends.sort((a, b) => (a.name || a.username).localeCompare(b.name || b.username));
      loadedAt = Date.now();
      set({ loaded: true, friends, incoming, outgoing, workouts, error: "" });
    } catch {
      if (started === revision) set({ loaded: true, error: "Couldn't load your friends. Check your connection." });
    } finally {
      if (started === revision) running = null;
    }
  })();
  return running;
}

// ---------- Finding people ----------
// The database only answers to the start of a username, so real names and long lists of people stay private.
const met = new Map(); // people from a search, so their page can open before you're connected
export async function searchPeople(text) {
  const q = text.trim().toLowerCase().replace(/^@/, "").replace(/[^a-z0-9._]/g, "").slice(0, 20);
  if (q.length < 3 || !me()) return [];
  const started = revision;
  const { data } = await supabase.rpc("find_people", { q });
  if (started !== revision) return [];
  for (const p of data || []) met.set(p.id, p);
  return data || [];
}

export async function getProfile(id) {
  if (IS_DEMO) return social.friends.find((p) => p.id === id) || null;
  if (met.has(id)) return met.get(id);
  const { data } = await supabase.from("profiles").select(PROFILE).eq("id", id).maybeSingle();
  return data || null;
}

// ---------- Blocking and reporting ----------
export async function blockPerson(id) {
  const { error } = await supabase.from("blocks").insert({ blocked: id });
  if (error && error.code !== "23505") return "That didn't work. Try again.";
  met.delete(id);
  return done(null);
}
export async function unblockPerson(id) {
  const { error } = await supabase.from("blocks").delete().eq("blocker", me()).eq("blocked", id);
  return error ? "That didn't work. Try again." : null;
}
export async function blockedPeople() {
  const { data, error } = await supabase.from("blocks").select(`blocked, person:profiles!blocks_blocked_fkey(${PROFILE})`).eq("blocker", me());
  return error ? null : (data || []).map((b) => b.person).filter(Boolean);
}
export const REASONS = { bullying: "Bullying or threats", inappropriate: "Something inappropriate", spam: "Spam", pretending: "Pretending to be someone", other: "Something else" };
export async function reportPerson({ person, response = null, reason, details = "" }) {
  const { error } = await supabase.from("reports").insert({ person, response_id: response, reason, details: details.trim().slice(0, 500) || null });
  return error ? "Your report didn't send. Check your connection and try again." : null;
}

// A friend's workouts (only works for friends, because of the database rules).
export async function getWorkoutsOf(id, limit = 60) {
  if (IS_DEMO) return social.workouts.filter((r) => r.user_id === id);
  const { data } = await supabase.from("workouts").select(WORKOUT).eq("user_id", id).order("started_at", { ascending: false }).limit(limit);
  return data || [];
}

export async function getWorkout(owner, id) {
  const { data } = await supabase.from("workouts").select(WORKOUT).eq("user_id", owner).eq("id", id).maybeSingle();
  return data || null;
}

// How you're connected to someone: "friend", "incoming" (they asked you), "outgoing" (you asked) or null.
export function relationTo(id) {
  if (social.friends.some((p) => p.id === id)) return "friend";
  if (social.incoming.some((p) => p.id === id)) return "incoming";
  if (social.outgoing.some((p) => p.id === id)) return "outgoing";
  return null;
}

// ---------- Requests ----------
const done = async (error) => { await refreshSocial(); return error ? "That didn't work. Try again." : null; };

export async function sendRequest(id) {
  const { error } = await supabase.from("friendships").insert({ requester: me(), addressee: id });
  // Already connected one way or the other: just refresh.
  if (error?.code === "23505") return done(null);
  return done(error);
}

export async function acceptRequest(id) {
  const { error } = await supabase.from("friendships").update({ status: "accepted" }).eq("requester", id).eq("addressee", me());
  return done(error);
}

// Declines a request, cancels one you sent, or removes a friend.
export async function removeFriend(id) {
  const { error } = await supabase.from("friendships").delete()
    .or(`and(requester.eq.${me()},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${me()})`);
  return done(error);
}

// Keep things fresh: when you come back to the app, and a minute after the last load.
if (!IS_DEMO && typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshSocial(60e3); });
}
