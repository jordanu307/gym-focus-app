-- Apply after workout_responses. Removing a parent leaves the replies as comments.
alter table public.workout_responses
  add column parent_id uuid references public.workout_responses(id) on delete set null,
  add constraint replies_have_text check (parent_id is null or body is not null);
create index response_parent on public.workout_responses(parent_id);
grant insert(parent_id) on public.workout_responses to authenticated;

-- Match only a visible top-level comment on this same workout. SELECT on
-- workout_responses continues to use its existing visibility policy.
create policy "Reply within the same shared workout" on public.workout_responses
  as restrictive for insert to authenticated with check (
    parent_id is null or exists (
      select 1 from public.workout_responses parent
      where parent.id = workout_responses.parent_id
        and parent.owner_id = workout_responses.owner_id
        and parent.workout_id = workout_responses.workout_id
        and parent.body is not null and parent.parent_id is null
    )
  );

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
