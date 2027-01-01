// Tries to break the database rules, on a throwaway Postgres that runs inside Node. It never touches the real database.
//   npm install --no-save --ignore-scripts @electric-sql/pglite     (Apache-2.0, made by ElectricSQL; not part of the app)
//   node tests/database/rules.mjs
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
const { PGlite } = await import(process.env.PGLITE || "@electric-sql/pglite");

const dir = new URL("../../supabase/migrations/", import.meta.url), db = new PGlite();
// The few parts of Supabase the rules lean on.
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; create schema storage; grant usage on schema auth, storage, public to anon, authenticated;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.user', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, created_at timestamptz default now());
  alter table storage.objects enable row level security; grant select, insert, update, delete on storage.objects to authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
`);
for (const file of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(file, dir), "utf8"));

const id = (n) => `${String(n).padStart(8, "0")}-${String(n).padStart(4, "0")}-4000-8000-000000000000`, [ANA, BEN, CAM, EVE] = [1, 2, 3, 4].map(id);
const as = async (user, sql, params = []) => {
  await db.exec(`begin; set local role ${user ? "authenticated" : "anon"}; select set_config('app.user', '${user || ""}', true);`);
  try { const r = await db.query(sql, params); await db.exec("commit"); return r.rows.length ? r.rows : r.affectedRows ?? 0; } catch (e) { await db.exec("rollback"); throw e; }
};
const rows = async (...a) => { const r = await as(...a); return Array.isArray(r) ? r : []; };
const no = async (label, ...a) => { await assert.rejects(as(...a), undefined, label); };
const nothing = async (label, ...a) => { const r = await as(...a); assert.ok(r === 0 || (Array.isArray(r) && !r.length), label); };
let done = 0; const ok = (text) => { done++; console.log("ok", text); };

for (const [who, name] of [[ANA, "Ana Maria Lopez"], [BEN, "Ben"], [CAM, "Cam Stone"], [EVE, "Eve"]]) await db.query("insert into auth.users values ($1, $2)", [who, { full_name: name }]);
assert.equal((await rows(ANA, "select name from public.profiles where id = $1", [ANA]))[0].name, "Ana"); ok("a new account starts with a first name, not a full name");
for (const [who, u] of [[ANA, "ana.lifts"], [BEN, "ben.lifts"], [CAM, "cam.lifts"]]) await as(who, "update public.profiles set username = $1 where id = $2", [u, who]);

// Nobody signed in: nothing at all.
for (const t of ["profiles", "friendships", "workouts", "workout_responses", "comment_hearts", "blocks", "reports", "backups"]) await no(t, null, `select * from public.${t}`);
await no("find_people", null, "select * from public.find_people('ana')"); ok("without an account you can read nothing");

// Strangers.
assert.equal((await rows(EVE, "select * from public.profiles")).length, 1); ok("you can't list everyone's profile");
assert.equal((await rows(EVE, "select * from public.find_people('ana')"))[0].username, "ana.lifts");
for (const q of ["an", "", "%", "ana%", "maria", "Ana Maria", "user"]) await nothing("search " + q, EVE, "select * from public.find_people($1)", [q]); ok("search needs the start of a username, and real names don't work");
await no("other profile", EVE, "insert into public.profiles (id, username) values ($1, 'evil')", [id(9)]);
await nothing("edit someone else", EVE, "update public.profiles set name = 'hacked' where id = $1", [ANA]);
await no("delete a profile", EVE, "delete from public.profiles where id = $1", [ANA]);
await no("change your id", EVE, "update public.profiles set id = $1 where id = $2", [id(9), EVE]); ok("nobody can change someone else's profile");
for (const a of ["https://evil.example/track.png", "data:image/svg+xml;base64,PHN2Zz4=", "data:text/html;base64,AAAA", "javascript:alert(1)"]) await no("avatar " + a, EVE, "update public.profiles set avatar = $1 where id = $2", [a, EVE]);
await as(ANA, "update public.profiles set avatar = $1 where id = $2", ["data:image/jpeg;base64,/9j/4AAQ==", ANA]); ok("a profile picture has to be a real picture, never a link");

// Workouts.
const workout = (who, wid, visibility = "friends") => as(who, "insert into public.workouts (user_id, id, title, started_at, visibility, data) values ($1, $2, 'Push day', now(), $3, '{}')", [who, wid, visibility]);
await workout(ANA, "w1"); await workout(ANA, "secret", "private");
await no("post as someone else", EVE, "insert into public.workouts (user_id, id, started_at, data) values ($1, 'x', now(), '{}')", [ANA]);
await nothing("read", EVE, "select * from public.workouts"); await nothing("change", EVE, "update public.workouts set title = 'x'"); await nothing("delete", EVE, "delete from public.workouts");
await no("empty the table", EVE, "truncate public.workouts"); ok("strangers can't read, change or delete workouts");

// Friend requests.
await no("friend without asking", EVE, "insert into public.friendships (requester, addressee, status) values ($1, $2, 'accepted')", [EVE, ANA]);
await no("ask as someone else", EVE, "insert into public.friendships (requester, addressee) values ($1, $2)", [BEN, ANA]);
await as(BEN, "insert into public.friendships (requester, addressee) values ($1, $2)", [BEN, ANA]);
await nothing("accept your own request", BEN, "update public.friendships set status = 'accepted' where requester = $1", [BEN]);
await nothing("see while waiting", BEN, "select * from public.workouts");
await no("backdate", EVE, "insert into public.friendships (requester, addressee, created_at) values ($1, $2, '2020-01-01')", [EVE, CAM]);
await as(ANA, "update public.friendships set status = 'accepted' where requester = $1", [BEN]);
assert.deepEqual((await rows(BEN, "select id from public.workouts")).map((x) => x.id), ["w1"]); ok("only an accepted friend sees shared workouts, and never private ones");

// Clips.
const clip = `${ANA}/w1.mp4`;
await as(ANA, "insert into storage.objects (bucket_id, name) values ('clips', $1)", [clip]);
await no("upload into someone's folder", EVE, "insert into storage.objects (bucket_id, name) values ('clips', $1)", [`${ANA}/x.mp4`]);
await nothing("not linked yet", BEN, "select * from storage.objects");
await as(ANA, "update public.workouts set video_key = $1, video_expires_at = now() + interval '7 days' where id = 'w1'", [clip]);
assert.equal((await rows(BEN, "select * from storage.objects")).length, 1); await nothing("stranger", EVE, "select * from storage.objects"); await nothing("friend can't delete it", BEN, "delete from storage.objects");
await as(ANA, "update public.workouts set visibility = 'private' where id = 'w1'"); await nothing("private", BEN, "select * from storage.objects"); await as(ANA, "update public.workouts set visibility = 'friends' where id = 'w1'"); ok("a clip closes the moment its workout is private");
await db.exec("update storage.objects set created_at = now() - interval '8 days'"); await nothing("8 days", BEN, "select * from storage.objects"); await db.exec("update storage.objects set created_at = now()"); ok("friends can't open a clip after 7 days");
for (let i = 0; i < 11; i++) await as(ANA, "insert into storage.objects (bucket_id, name) values ('clips', $1)", [`${ANA}/n${i}.mp4`]);
await no("13th clip", ANA, "insert into storage.objects (bucket_id, name) values ('clips', $1)", [`${ANA}/n12.mp4`]); ok("12 clips at most");

// Comments, replies and hearts.
const say = async (who, body, parent = null) => (await rows(who, "insert into public.workout_responses (owner_id, workout_id, body, parent_id) values ($1, 'w1', $2, $3) returning id", [ANA, body, parent]))[0].id;
const c1 = await say(BEN, "Nice squat");
await no("stranger comments", EVE, "insert into public.workout_responses (owner_id, workout_id, body) values ($1, 'w1', 'hi')", [ANA]);
await no("sign as someone else", BEN, "insert into public.workout_responses (owner_id, workout_id, body, author_id) values ($1, 'w1', 'hi', $2)", [ANA, ANA]);
await no("on a private workout", BEN, "insert into public.workout_responses (owner_id, workout_id, body) values ($1, 'secret', 'hi')", [ANA]);
await no("edit a comment", ANA, "update public.workout_responses set body = 'x'"); ok("only friends can comment, and only as themselves");
await say(ANA, "Thanks", c1); await as(ANA, "insert into public.comment_hearts (comment_id) values ($1)", [c1]); await no("stranger hearts", EVE, "insert into public.comment_hearts (comment_id) values ($1)", [c1]); ok("replies and hearts follow the same rule");
// Two friends of Ana who don't know each other see each other's name next to a comment, and nothing else.
await as(CAM, "insert into public.friendships (requester, addressee) values ($1, $2)", [CAM, ANA]); await as(ANA, "update public.friendships set status = 'accepted' where requester = $1", [CAM]);
assert.ok((await rows(CAM, "select username from public.profiles")).some((x) => x.username === "ben.lifts")); await workout(BEN, "b1"); assert.ok(!(await rows(CAM, "select * from public.workouts")).some((x) => x.id === "b1")); ok("a friend of a friend stays a stranger");

// Your backup: yours alone, even from friends.
await as(ANA, "insert into public.backups (data) values ($1)", ['{"routines":[]}']); assert.equal((await rows(ANA, "select data from public.backups")).length, 1);
await nothing("friend reads it", BEN, "select * from public.backups"); await nothing("friend changes it", BEN, "update public.backups set data = '{}'"); await nothing("friend deletes it", BEN, "delete from public.backups");
await no("save as someone else", EVE, "insert into public.backups (user_id, data) values ($1, '{}')", [CAM]); await no("a list", EVE, "insert into public.backups (data) values ('[]')");
await no("a huge backup", EVE, "insert into public.backups (data) values ($1)", [JSON.stringify({ x: "a".repeat(500000) })]); await no("fake the time", ANA, "update public.backups set updated_at = '2000-01-01'");
await as(ANA, "insert into public.backups (data) values ($1) on conflict (user_id) do update set data = excluded.data", ['{"routines":[1]}']); assert.deepEqual((await rows(ANA, "select data from public.backups"))[0].data, { routines: [1] }); ok("a backup can only be read or changed by the person who made it");

// Bad words, in comments, names and workout titles. (Built from pieces here so this file stays clean too.)
const F = "fu" + "ck", rude = [F, F.toUpperCase() + "!!!", "you " + F + "ing suck", "f" + "u".repeat(6) + "ck", "p0" + "rn", "kill yourself", "KYS", "r3t" + "ard", "abc" + F + "xyz"].filter((x) => x.length > 2);
for (const body of rude) await no("comment: " + body, BEN, "insert into public.workout_responses (owner_id, workout_id, body) values ($1, 'w1', $2)", [ANA, body]);
const fine = ["455 for 5!", "Nice snatch PR", "clean and jerk, assisted pull ups", "that set sucks", "8x8 @ 135, 5x5", "therapist said rest", "Great class, big bass", "cocky but strong", "Peacock squat", "grapes after", "Butt lift bridge", "shuttle runs", "Dickinson gym", "José, buenísimo", "💪🔥", "analysis of my form", "Essex", "Saturday cardio"];
for (const body of fine) await say(BEN, body);
for (const [col, v] of [["username", F + "er99"], ["username", "x." + "f.u" + ".c.k"], ["name", F]]) await no(`${col} ${v}`, EVE, `update public.profiles set ${col} = $1 where id = $2`, [v, EVE]);
for (const [col, v] of [["username", "ishita.lifts"], ["username", "cassidy"], ["name", "Hancock"], ["name", "Assata"], ["username", "eve.lifts"], ["name", "Eve"]]) await as(EVE, `update public.profiles set ${col} = $1 where id = $2`, [v, EVE]);
await as(ANA, "insert into public.workouts (user_id, id, title, started_at, visibility, data) values ($1, 'w9', $2, now(), 'friends', $3)", [ANA, F + " day", JSON.stringify({ title: F + " day", exercises: [] })]);
assert.deepEqual((await rows(BEN, "select title, data ->> 'title' as inside from public.workouts where id = 'w9'"))[0], { title: "Workout", inside: "Workout" }); await as(ANA, "delete from public.workouts where id = 'w9'");
// Things people really type in a gym, and every exercise name. Nobody should be told off for "455 x 5".
const { EXERCISES, fullName } = await import("../../src/data/exercises.js");
const gym = ["Push day 455 x 5, nice work!", "x", "X", "53x", "717s", "5x5x", "3 x 10 x 135", "s", "a s s", "53x10", "RPE 8, RIR 2", "xs shirt", "xxx"];
for (let a = 1; a <= 1000; a++) for (const u of ["x", "lb", "lbs", "kg", "s", "m", "k", "rm", "reps", "th"]) gym.push(a + u, a + " " + u); for (let a = 1; a <= 30; a++) for (let b = 1; b <= 500; b++) gym.push(`${a}x${b}`);
const caught = async (list, joined) => (await db.query("select t from unnest($1::text[]) as x (t) where private.is_rude(t, $2)", [list, joined])).rows.map((r) => r.t);
assert.deepEqual(await caught([...gym, ...EXERCISES.map(fullName)], false), []);
assert.deepEqual(await caught(["Cummings", "ava.cummings", "Dickson", "Hancock", "Cassidy", "Sussex"], true), []);
if (process.env.ENGLISH) console.log("English words it stops:", (await caught(readFileSync(process.env.ENGLISH, "latin1").toLowerCase().split(/\s+/).filter((w) => /^[a-z]+$/.test(w)), false)).filter((w, i, a) => a.indexOf(w) === i).join(" "));
await no("read the word list", EVE, "select * from private.bad_words"); await no("test words", EVE, "select private.is_rude('x')"); ok("bad words are stopped, gym words and real names aren't");

// Reports.
await as(CAM, "insert into public.reports (person, response_id, reason, details) values ($1, $2, 'bullying', 'mean')", [BEN, c1]);
await no("read reports", CAM, "select * from public.reports"); await no("made-up evidence", CAM, "insert into public.reports (person, reason, evidence) values ($1, 'other', 'he said it')", [BEN]);
await as(CAM, "insert into public.reports (person, response_id, reason) values ($1, $2, 'other')", [EVE, c1]);
const reports = (await db.query("select person, evidence, reporter from public.reports order by created_at, evidence nulls last")).rows;
assert.deepEqual(reports.map((r) => [r.person, r.evidence, r.reporter]), [[BEN, "Nice squat", CAM], [EVE, null, CAM]]); ok("a report keeps what was really said, and only you can read it");
for (let i = 0; i < 18; i++) await as(CAM, "insert into public.reports (person, reason) values ($1, 'spam')", [BEN]); await no("21st report", CAM, "insert into public.reports (person, reason) values ($1, 'spam')", [BEN]); ok("20 reports a day");

// Blocking.
await as(ANA, "insert into public.blocks (blocked) values ($1)", [BEN]);
await nothing("workouts", BEN, "select * from public.workouts where user_id = $1", [ANA]); await nothing("clips", BEN, "select * from storage.objects"); await nothing("search", BEN, "select * from public.find_people('ana')");
await nothing("friendship gone", BEN, "select * from public.friendships"); await no("ask again", BEN, "insert into public.friendships (requester, addressee) values ($1, $2)", [BEN, ANA]);
await nothing("can't tell", BEN, "select * from public.blocks"); assert.ok(!(await rows(ANA, "select body from public.workout_responses")).some((x) => x.body === "Nice squat"));
await no("block as someone else", EVE, "insert into public.blocks (blocker, blocked) values ($1, $2)", [ANA, CAM]); ok("blocking ends it all, both ways, and they can't tell");
await as(ANA, "delete from public.blocks where blocked = $1", [BEN]); await as(BEN, "insert into public.friendships (requester, addressee) values ($1, $2)", [BEN, ANA]); ok("unblocking lets them ask again");

// Floods.
for (let n = 10; n < 60; n++) await db.query("insert into auth.users values ($1, '{}')", [id(n * 100)]);
let sent = 0; for (let n = 10; n < 60; n++) try { await as(EVE, "insert into public.friendships (requester, addressee) values ($1, $2)", [EVE, id(n * 100)]); sent++; } catch { break; }
assert.equal(sent, 40); ok("40 friend requests a day, then it stops");
await no("a huge workout", EVE, "insert into public.workouts (user_id, id, started_at, data) values ($1, 'big', now(), $2)", [EVE, JSON.stringify({ x: Array.from({ length: 60000 }, () => Math.random().toString(36)).join("") })]); ok("a workout can't be used to store big files");

// New tables start closed.
await db.exec("create table public.later (secret text); insert into public.later values ('x')"); await no("new table", EVE, "select * from public.later"); await no("new table", null, "select * from public.later"); ok("a new table is closed until it's opened on purpose");

// Deleting your account.
await as(ANA, "select public.delete_my_account()"); await no("signed out", null, "select public.delete_my_account()");
assert.equal((await db.query("select (select count(*) from public.profiles where id = $1) + (select count(*) from public.workouts where user_id = $1) + (select count(*) from public.friendships where $1 in (requester, addressee)) + (select count(*) from public.workout_responses where owner_id = $1) + (select count(*) from public.backups where user_id = $1) as n", [ANA])).rows[0].n, 0); ok("deleting an account deletes everything in it, and nobody else's");
assert.ok((await rows(BEN, "select id from public.workouts")).length); console.log(`\n${done} checks passed`);
