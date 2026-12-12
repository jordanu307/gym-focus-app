// Sessions and profile, saved on this device (localStorage). Accounts and friends come later
// with Supabase; keeping everything behind these functions makes that swap easy.
import { useSyncExternalStore } from "react";

const KEY = "spotter.v1";
const empty = { profile: { name: "", unit: "lb", model: "full", sound: true }, sessions: [] };

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    return raw ? { ...empty, ...raw, profile: { ...empty.profile, ...raw.profile } } : empty;
  } catch {
    return empty;
  }
}

let state = read();
const listeners = new Set();

function write(next) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  listeners.forEach((l) => l());
}

export function useStore(select = (s) => s) {
  return select(useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state));
}

export const getState = () => state;

export function updateProfile(patch) {
  write({ ...state, profile: { ...state.profile, ...patch } });
}

export function saveSession(session) {
  const others = state.sessions.filter((s) => s.id !== session.id);
  write({ ...state, sessions: [session, ...others].sort((a, b) => b.startedAt - a.startedAt) });
}

export function deleteSession(id) {
  write({ ...state, sessions: state.sessions.filter((s) => s.id !== id) });
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
