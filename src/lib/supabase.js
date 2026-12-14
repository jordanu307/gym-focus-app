// The connection to Spotter's Supabase project (accounts, friends and workouts online).
import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = "https://lznnwetlyyshqgngfgef.supabase.co";
// The publishable key is meant to be public: it only says which project to talk to. What anyone can
// read or change is decided by the database's rules (supabase/migrations), not by this key.
const PUBLISHABLE_KEY = "sb_publishable_aEU_oduM77LcG8Ss7EYXNA_ZYWOUEKB";

export const supabase = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
  auth: {
    flowType: "pkce",          // the safer sign-in flow for apps that run in the browser
    persistSession: true,      // stay signed in on this phone
    autoRefreshToken: true,
    detectSessionInUrl: true,  // finish signing in when Google sends you back to Spotter
  },
});

// Lets the automated tests sign in with a test account while developing. Not in the real app.
if (import.meta.env.DEV && typeof window !== "undefined") window.__spotterSupabase = supabase;
