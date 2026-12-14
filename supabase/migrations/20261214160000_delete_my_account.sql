-- Lets a signed-in person delete their own account. Their profile, workouts and friendships go with it
-- (the tables are set to delete along with the account).
-- (Already applied to the Supabase project "spotter". Kept here as a record.)
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first.';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
