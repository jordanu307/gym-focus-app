-- Apply once after the existing three migrations. Workout visibility is checked by
-- the existing workouts SELECT policy. Restrict responses to current friends.
create table public.workout_responses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  workout_id text not null,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text check (body is null or char_length(trim(body)) between 1 and 400),
  created_at timestamptz not null default now(),
  foreign key (owner_id, workout_id) references public.workouts(user_id,id) on delete cascade
);
-- A null body is a prop. A nonempty body is a comment.
create unique index workout_one_prop on public.workout_responses(owner_id,workout_id,author_id) where body is null;
create index workout_thread on public.workout_responses(owner_id,workout_id,created_at);
alter table public.workout_responses enable row level security;
revoke all on public.workout_responses from anon, authenticated;
grant select, delete on public.workout_responses to authenticated;
grant insert(owner_id, workout_id, body) on public.workout_responses to authenticated;

create policy "Visible workout conversations" on public.workout_responses
for select to authenticated using (
  exists (select 1 from public.workouts w where w.user_id = owner_id and w.id = workout_id and w.visibility = 'friends')
  and (author_id = owner_id or private.are_friends(author_id,owner_id))
);
create policy "Respond on a shared workout" on public.workout_responses
for insert to authenticated with check (
  author_id = (select auth.uid()) and
  exists (select 1 from public.workouts w where w.user_id = owner_id and w.id = workout_id and w.visibility = 'friends')
);
create policy "Remove own response or moderate own workout" on public.workout_responses
for delete to authenticated using ((select auth.uid()) in (author_id,owner_id));
