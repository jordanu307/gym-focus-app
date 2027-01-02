// Shared clips: the small copy of a workout's timelapse that friends can watch (about 1.3 MB).
//
// They live in Supabase Storage, in a private "clips" folder per person. The database rules decide
// who can watch: you, and your friends for 7 days. Each person can keep at most 12 there, so the
// free 1 GB can't fill up. The full-quality video never leaves your phone.
//
// A clip only goes up if you turned on "Share the video too" for that workout. It goes through: "ready" (made on this
// phone) -> "shared" (uploaded) -> gone after 7 days. Turning it off, or making the workout private, takes it back down.
import { supabase } from "./supabase.js";
import { getAccount } from "./account.js";
import { getState, setTimelapse, IS_DEMO } from "./store.js";
import { loadClip, deleteClip } from "./frames.js";

const BUCKET = "clips";
const DAYS = 7;
const KEEP = 10; // stay under the database's limit of 12
const day = 864e5;

const ext = (type) => (type.includes("mp4") ? "mp4" : "webm");
const wanted = (w) => w.shareVideo === true && w.visibility !== "private";
const age = (w) => Date.now() - (w.endedAt || w.startedAt);

let running = null;
let again = false;

// Uploads clips that are ready, takes down clips of workouts made private, and tidies old ones.
// Runs after your workouts are saved online (account.js) and after a new video is made (videos.js).
export function uploadPendingClips() {
  const user = getAccount().user;
  if (IS_DEMO || !user) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    try {
      for (const w of getState().workouts) {
        if (user.id !== getAccount().user?.id) return;
        const t = w.timelapse;
        if (!t?.clip) continue;
        // Older than 7 days: friends can't watch it anymore, so the copies go.
        if (age(w) > DAYS * day) {
          if (t.clipPath) await supabase.storage.from(BUCKET).remove([t.clipPath]);
          if (user.id !== getAccount().user?.id) return;
          await deleteClip(w.id);
          if (user.id !== getAccount().user?.id) return;
          setTimelapse(w.id, { clip: null, clipPath: null, clipUntil: null });
          continue;
        }
        if (t.clip === "ready" && wanted(w)) await share(user.id, w);
        else if (t.clip === "shared" && !wanted(w)) await unshare(user.id, w);
      }
      if (user.id === getAccount().user?.id) await tidy(user.id);
    } catch (e) {
      console.warn("Spotter: sharing clips will be tried again later.", e);
    } finally {
      running = null;
      if (again) { again = false; setTimeout(uploadPendingClips, 1000); }
    }
  })();
  return running;
}

async function share(uid, w) {
  // Only upload once the workout itself is saved online (saving runs this again when it's done).
  const { data: row } = await supabase.from("workouts").select("id").eq("user_id", uid).eq("id", w.id).maybeSingle();
  if (!row || uid !== getAccount().user?.id) return;
  const blob = await loadClip(w.id);
  if (uid !== getAccount().user?.id) return;
  if (!blob) { setTimelapse(w.id, { clip: null }); return; }
  const path = `${uid}/${w.id}.${ext(blob.type)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) return; // for example the 12-clip limit: tidy() makes room and it's tried again later
  const until = new Date((w.endedAt || w.startedAt) + DAYS * day).toISOString();
  // Tell friends' apps where the clip is. If the workout isn't saved online yet, try again later.
  const { data } = await supabase.from("workouts").update({ video_key: path, video_expires_at: until })
    .eq("user_id", uid).eq("id", w.id).select("id");
  if (!data?.length || uid !== getAccount().user?.id) return;
  setTimelapse(w.id, { clip: "shared", clipPath: path, clipUntil: until });
}

async function unshare(uid, w) {
  await supabase.storage.from(BUCKET).remove([w.timelapse.clipPath]);
  await supabase.from("workouts").update({ video_key: null, video_expires_at: null }).eq("user_id", uid).eq("id", w.id);
  if (uid !== getAccount().user?.id) return;
  setTimelapse(w.id, { clip: "ready", clipPath: null, clipUntil: null });
}

// Removes clips that are too old or whose workout was deleted, and keeps at most 10.
async function tidy(uid) {
  const { data: files } = await supabase.storage.from(BUCKET).list(uid, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
  if (!files?.length || uid !== getAccount().user?.id) return;
  const mine = new Map(getState().workouts.map((w) => [w.id, w]));
  const drop = files.filter((f, i) => {
    const w = mine.get(f.name.replace(/\.\w+$/, ""));
    return i >= KEEP || !w || age(w) > DAYS * day || Date.now() - new Date(f.created_at) > DAYS * day;
  });
  if (drop.length) await supabase.storage.from(BUCKET).remove(drop.map((f) => `${uid}/${f.name}`));
}

// Deletes every clip you've shared (used when deleting your account).
export async function removeAllClips() {
  const uid = getAccount().user?.id;
  if (!uid) return;
  const { data: files, error } = await supabase.storage.from(BUCKET).list(uid, { limit: 100 });
  if (error) throw error;
  if (!files?.length) return;
  const gone = await supabase.storage.from(BUCKET).remove(files.map((f) => `${uid}/${f.name}`));
  if (gone.error) throw gone.error;
}

// A link to watch a friend's clip. It works for 10 minutes, and only if the rules let you see it.
const links = new Map();
export async function clipUrl(path) {
  const hit = links.get(path);
  if (hit && hit.until > Date.now() + 60e3) return hit.url;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 600);
  if (error || !data?.signedUrl) return null;
  links.set(path, { url: data.signedUrl, until: Date.now() + 600e3 });
  return data.signedUrl;
}
