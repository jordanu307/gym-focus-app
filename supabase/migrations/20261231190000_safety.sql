-- Safety: less for strangers to see, a way to block and report, and limits so nobody can flood the app.
-- Apply after threaded_comments. tests/database/rules.mjs tries to break every rule here on a throwaway database.

-- ---------- 1. Only exactly what the app needs ----------
-- The rules (RLS) already stop people from touching other people's rows. This also takes away the abilities the app
-- never uses, and makes every future table closed until it's opened on purpose.
revoke all on public.profiles, public.friendships, public.workouts from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (username, name, avatar, updated_at) on public.profiles to authenticated;
grant select, delete on public.friendships to authenticated;
grant insert (requester, addressee, status) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
grant select, insert, update, delete on public.workouts to authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------- 2. Blocking ----------
create table public.blocks (
  blocker uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index blocks_blocked on public.blocks (blocked);
alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocked) on public.blocks to authenticated;
-- The other person can't look up that they were blocked.
create policy "You can see who you blocked" on public.blocks for select to authenticated using (blocker = (select auth.uid()));
create policy "You can block someone" on public.blocks for insert to authenticated with check (blocker = (select auth.uid()));
create policy "You can unblock someone" on public.blocks for delete to authenticated using (blocker = (select auth.uid()));

-- Is there a block between these two, whoever made it?
create or replace function private.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks x where (x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a));
$$;
revoke all on function private.is_blocked(uuid, uuid) from public, anon;
grant execute on function private.is_blocked(uuid, uuid) to authenticated;

-- Blocking someone ends the friendship, or a request waiting between you, right away.
create or replace function private.after_block()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships f
  where (f.requester = new.blocker and f.addressee = new.blocked) or (f.requester = new.blocked and f.addressee = new.blocker);
  return new;
end $$;
revoke all on function private.after_block() from public, anon, authenticated;
create trigger on_block after insert on public.blocks for each row execute function private.after_block();

create policy "No requests across a block" on public.friendships as restrictive for insert to authenticated
  with check (not private.is_blocked(requester, addressee));
create policy "No accepting across a block" on public.friendships as restrictive for update to authenticated
  using (not private.is_blocked(requester, addressee)) with check (not private.is_blocked(requester, addressee));
create policy "No comments from someone you blocked" on public.workout_responses as restrictive for select to authenticated
  using (not private.is_blocked((select auth.uid()), author_id));

-- ---------- 3. Profiles ----------
-- Before: anyone signed in could read every profile. Now: only you, people you're connected to, people you blocked (so
-- you can unblock them), and people whose comments you can already see.
drop policy "Signed-in people can find profiles" on public.profiles;
create policy "You can see people you're connected to" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or exists (select 1 from public.friendships f where (f.requester = profiles.id and f.addressee = (select auth.uid())) or (f.addressee = profiles.id and f.requester = (select auth.uid())))
  or exists (select 1 from public.blocks b where b.blocker = (select auth.uid()) and b.blocked = profiles.id)
  or exists (select 1 from public.workout_responses r where r.author_id = profiles.id)
);
-- Finding a friend: you need the start of their username (3 letters or more), and get at most 10 people back.
-- Real names can't be searched, and new accounts can't be found until they pick a username.
create or replace function public.find_people(q text)
returns table (id uuid, username text, name text, avatar text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.name, p.avatar from public.profiles p
  where (select auth.uid()) is not null
    and char_length(q) between 3 and 20 and q ~ '^[a-z0-9._]+$' and starts_with(p.username, q)
    and p.username !~ '^user[0-9a-f]{10}$'
    and p.id <> (select auth.uid()) and not private.is_blocked((select auth.uid()), p.id)
  order by p.username = q desc, p.username limit 10;
$$;
revoke all on function public.find_people(text) from public, anon;
grant execute on function public.find_people(text) to authenticated;

-- A profile picture has to be a small picture. A web address here could be used to track whoever looks at it.
alter table public.profiles add constraint avatar_is_a_picture
  check (avatar is null or avatar ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$');

-- New accounts start with the first name from Google, never the full name.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, name)
  values (
    new.id,
    'user' || substr(replace(new.id::text, '-', ''), 1, 10),
    left(split_part(trim(coalesce(new.raw_user_meta_data ->> 'given_name', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), ' ', 1), 40)
  );
  return new;
end $$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

-- ---------- 4. Reports ----------
-- Anyone can send one. Nobody can read them through the app; only the owner of Spotter, in the Supabase dashboard.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid default auth.uid() references public.profiles (id) on delete set null,
  person uuid references public.profiles (id) on delete set null,
  response_id uuid references public.workout_responses (id) on delete set null,
  reason text not null check (reason in ('bullying', 'inappropriate', 'spam', 'pretending', 'other')),
  details text check (details is null or char_length(details) <= 500),
  evidence text,   -- what the comment said, copied by the database so it can't be made up or lost if it's deleted
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant insert (person, response_id, reason, details) on public.reports to authenticated;

create or replace function private.before_report()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.evidence := (select r.body from public.workout_responses r where r.id = new.response_id and r.author_id = new.person);
  if new.evidence is null then new.response_id := null; end if;
  return new;
end $$;
revoke all on function private.before_report() from public, anon, authenticated;
create trigger on_report before insert on public.reports for each row execute function private.before_report();

-- ---------- 5. Limits ----------
-- Far above what a person does by hand, low enough that a script can't flood people or fill the free storage.
create or replace function private.used_today(what text)
returns bigint language sql stable security definer set search_path = '' as $$
  select case what
    when 'requests' then (select count(*) from public.friendships f where f.requester = auth.uid() and f.created_at > now() - interval '1 day')
    when 'responses' then (select count(*) from public.workout_responses r where r.author_id = auth.uid() and r.created_at > now() - interval '1 day')
    when 'reports' then (select count(*) from public.reports r where r.reporter = auth.uid() and r.created_at > now() - interval '1 day')
    when 'blocks' then (select count(*) from public.blocks b where b.blocker = auth.uid() and b.created_at > now() - interval '1 day')
    when 'workouts' then (select count(*) from public.workouts w where w.user_id = auth.uid())
  end;
$$;
revoke all on function private.used_today(text) from public, anon;
grant execute on function private.used_today(text) to authenticated;

create policy "Up to 40 friend requests a day" on public.friendships as restrictive for insert to authenticated with check (private.used_today('requests') < 40);
create policy "Up to 300 props and comments a day" on public.workout_responses as restrictive for insert to authenticated with check (private.used_today('responses') < 300);
create policy "Up to 100 blocks a day" on public.blocks as restrictive for insert to authenticated with check (private.used_today('blocks') < 100);
create policy "Up to 20 reports a day, as yourself" on public.reports for insert to authenticated with check (reporter = (select auth.uid()) and private.used_today('reports') < 20);
create policy "Up to 5,000 workouts" on public.workouts as restrictive for insert to authenticated with check (private.used_today('workouts') < 5000);

-- ---------- 6. Clips ----------
-- Before: a friend could open any clip in your folder for 7 days. Now it also has to belong to a workout you're still
-- sharing, so making a workout private or removing a friend closes the clip at the same moment.
drop policy "Clips: you and your friends can watch, friends for 7 days" on storage.objects;
create policy "Clips: yours, and friends' while the workout is shared, for 7 days" on storage.objects for select to authenticated using (
  bucket_id = 'clips' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (created_at > now() - interval '7 days' and exists (
      select 1 from public.workouts w
      where w.user_id::text = (storage.foldername(objects.name))[1] and w.video_key = objects.name
        and w.visibility = 'friends' and w.video_expires_at > now()
        and private.are_friends((select auth.uid()), w.user_id)
    ))
  )
);
