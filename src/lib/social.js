// Friends: finding people, friend requests, and friends' workouts.
//
// Everything here goes through the database rules (supabase/migrations), so the app can only ever
// see what those rules allow: profiles are searchable when you're signed in, and a workout shows up
// only for its owner and the owner's accepted friends (and never if it's marked private).
import { useSyncExternalStore } from "react";
import { supabase } from "./supabase.js";
import { getAccount } from "./account.js";
import { IS_DEMO } from "./store.js";

const PROFILE = "id, username, name, avatar";
const WORKOUT = "user_id, id, title, started_at, ended_at, grade, volume, visibility, data, video_key, video_expires_at";

let social = { loaded: false, friends: [], incoming: [], outgoing: [], workouts: [], error: "" };
let loadedAt = 0;
const listeners = new Set();
const set = (patch) => { social = { ...social, ...patch }; listeners.forEach((l) => l()); };

export function useSocial() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => social);
}
export const getSocial = () => social;
export const clearSocial = () => { loadedAt = 0; set({ loaded: false, friends: [], incoming: [], outgoing: [], workouts: [], error: "" }); };

const me = () => getAccount().user?.id;

// A friend's workout as the app's usual workout shape, plus who it belongs to.
export const fromRow = (r) => ({ ...r.data, id: r.id, owner: r.user_id, grade: r.grade, timelapse: null, video: r.video_key && new Date(r.video_expires_at) > new Date() ? r.video_key : null });

// Reloads friends, requests and friends' recent workouts. Quiet if it ran in the last `maxAge` ms.
let running = null;
export function refreshSocial(maxAge = 0) {
  if (IS_DEMO || !me()) return Promise.resolve();
  if (running) return running;
  if (maxAge && Date.now() - loadedAt < maxAge) return Promise.resolve();
  running = (async () => {
    try {
      const id = me();
      const { data: links, error } = await supabase.from("friendships")
        .select(`requester, addressee, status, created_at, from:profiles!friendships_requester_fkey(${PROFILE}), to:profiles!friendships_addressee_fkey(${PROFILE})`);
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
        if (wErr) throw wErr;
        workouts = data || [];
      }
      friends.sort((a, b) => (a.name || a.username).localeCompare(b.name || b.username));
      loadedAt = Date.now();
      set({ loaded: true, friends, incoming, outgoing, workouts, error: "" });
    } catch {
      set({ loaded: true, error: "Couldn't load your friends. Check your connection." });
    } finally {
      running = null;
    }
  })();
  return running;
}

// ---------- Finding people ----------
export async function searchPeople(text) {
  const q = text.trim().toLowerCase().replace(/^@/, "").replace(/[%_,()]/g, "");
  if (q.length < 2 || !me()) return [];
  const { data } = await supabase.from("profiles").select(PROFILE)
    .or(`username.ilike.${q}*,name.ilike.*${q}*`).neq("id", me()).order("username").limit(20);
  return data || [];
}

export async function getProfile(id) {
  const { data } = await supabase.from("profiles").select(PROFILE).eq("id", id).single();
  return data || null;
}

// A friend's workouts (only works for friends, because of the database rules).
export async function getWorkoutsOf(id, limit = 60) {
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
