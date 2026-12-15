-- Shared workout clips: small videos people choose to share with friends.
-- Private bucket: nothing in it can be opened without signing in, and only by the rules below.
-- (Already applied to the Supabase project "spotter". Kept here as a record.)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clips', 'clips', false, 3145728, array['video/mp4', 'video/webm'])
on conflict (id) do update set public = false, file_size_limit = 3145728, allowed_mime_types = array['video/mp4', 'video/webm'];

-- How many clips someone has (used to cap it at 12, so the free 1 GB can't be filled by a few people).
create or replace function private.clip_count(uid uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::int from storage.objects
  where bucket_id = 'clips' and (storage.foldername(name))[1] = uid::text;
$$;
grant execute on function private.clip_count(uuid) to authenticated;

-- Each person's clips live in a folder named after their account id: <your id>/<workout id>.mp4
create policy "Clips: upload into your own folder, up to 12" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'clips'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.clip_count((select auth.uid())) < 12
  );
create policy "Clips: replace your own" on storage.objects
  for update to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Clips: delete your own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- You can always see your own; friends can watch for 7 days after you share.
create policy "Clips: you and your friends can watch, friends for 7 days" on storage.objects
  for select to authenticated using (
    bucket_id = 'clips' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (created_at > now() - interval '7 days'
          and private.are_friends((select auth.uid()), ((storage.foldername(name))[1])::uuid))
    )
  );
