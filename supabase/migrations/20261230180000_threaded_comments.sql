-- Apply after workout_responses. Removing a parent leaves the replies as comments.
alter table public.workout_responses
  add column parent_id uuid references public.workout_responses(id) on delete set null,
  add constraint replies_have_text check (parent_id is null or body is not null);
create index response_parent on public.workout_responses(parent_id);
grant insert(parent_id) on public.workout_responses to authenticated;

-- A reply has to answer a top-level comment on this same workout. The look-up lives in its own function, because a rule
-- on this table that reads this table would go around in circles and stop every comment from saving.
create or replace function private.can_reply(parent uuid, owner uuid, workout text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workout_responses r
    where r.id = parent and r.owner_id = owner and r.workout_id = workout and r.body is not null and r.parent_id is null
  );
$$;
revoke all on function private.can_reply(uuid, uuid, text) from public, anon;
grant execute on function private.can_reply(uuid, uuid, text) to authenticated;
create policy "Reply within the same shared workout" on public.workout_responses
  as restrictive for insert to authenticated with check (parent_id is null or private.can_reply(parent_id, owner_id, workout_id));

create table public.comment_hearts (
  comment_id uuid not null references public.workout_responses(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key(comment_id, author_id)
);
alter table public.comment_hearts enable row level security;
revoke all on public.comment_hearts from anon, authenticated;
grant select, delete on public.comment_hearts to authenticated;
grant insert(comment_id) on public.comment_hearts to authenticated;
create policy "Read hearts on visible comments" on public.comment_hearts for select to authenticated
  using (exists (select 1 from public.workout_responses r where r.id = comment_id and r.body is not null));
create policy "Heart a visible comment" on public.comment_hearts for insert to authenticated
  with check (author_id = (select auth.uid()) and exists (
    select 1 from public.workout_responses r where r.id = comment_id and r.body is not null
  ));
create policy "Remove own heart" on public.comment_hearts for delete to authenticated
  using (author_id = (select auth.uid()));
