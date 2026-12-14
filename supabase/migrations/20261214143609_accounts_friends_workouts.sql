-- Spotter accounts: profiles, friends and workouts.
-- Row level security (RLS) is on for every table: each rule below says exactly who can read or
-- change a row. Nobody can see anything without signing in, and workouts are only visible to
-- their owner and the owner's accepted friends.
-- (Already applied to the Supabase project "spotter". Kept here as a record.)

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- Profiles ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._]{3,20}$'),
  name text not null default '' check (char_length(name) <= 40),
  avatar text check (avatar is null or char_length(avatar) <= 80000), -- small picture (data URL)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "Signed-in people can find profiles" on public.profiles
  for select to authenticated using (true);
create policy "You can edit your own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- A profile is made automatically when someone signs up, with a temporary username they can change.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, name)
  values (
    new.id,
    'user' || substr(replace(new.id::text, '-', ''), 1, 10),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 40)
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- Friends ----------
-- A request from requester to addressee. The addressee can accept it; either person can remove it.
create table public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- Only one friendship per pair, whichever way the request went.
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);
alter table public.friendships enable row level security;

create policy "You can see your own friendships" on public.friendships
  for select to authenticated using ((select auth.uid()) in (requester, addressee));
create policy "You can send a friend request" on public.friendships
  for insert to authenticated with check (requester = (select auth.uid()) and status = 'pending');
create policy "You can accept a request sent to you" on public.friendships
  for update to authenticated using (addressee = (select auth.uid()))
  with check (addressee = (select auth.uid()) and status = 'accepted');
create policy "You can remove a friend or a request" on public.friendships
  for delete to authenticated using ((select auth.uid()) in (requester, addressee));
-- Accepting can only change the status, never who the friendship is between.
revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;

create or replace function private.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;
grant usage on schema private to authenticated;
grant execute on function private.are_friends(uuid, uuid) to authenticated;

-- ---------- Workouts ----------
-- `data` is the whole workout as the app stores it (exercises and sets).
create table public.workouts (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  title text not null default '' check (char_length(title) <= 80),
  started_at timestamptz not null,
  ended_at timestamptz,
  grade smallint check (grade between 0 and 100),
  volume real,
  visibility text not null default 'friends' check (visibility in ('private', 'friends')),
  data jsonb not null check (pg_column_size(data) < 200000),
  video_key text,                 -- where the shared video is in Cloudflare, if there is one
  video_expires_at timestamptz,   -- shared videos are deleted after 7 days
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index workouts_recent on public.workouts (user_id, started_at desc);
alter table public.workouts enable row level security;

create policy "You and your friends can see your workouts" on public.workouts
  for select to authenticated using (
    user_id = (select auth.uid())
    or (visibility = 'friends' and private.are_friends((select auth.uid()), user_id))
  );
create policy "You can add your workouts" on public.workouts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "You can change your workouts" on public.workouts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "You can delete your workouts" on public.workouts
  for delete to authenticated using (user_id = (select auth.uid()));

-- Nothing is readable without signing in.
revoke all on public.profiles, public.friendships, public.workouts from anon;
