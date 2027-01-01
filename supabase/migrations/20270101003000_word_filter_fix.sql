-- Fixes the word filter from backup_and_words. It called "455 x 5" rude: the list has "xxx", and squeezing repeated letters
-- made that "x". It also refused the last name Cummings, and read 53x as a word.
create or replace function private.is_rude(said text, joined boolean default false)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare plain text; word text; words text[] := '{}';
begin
  if said is null or said = '' then return false; end if;
  plain := regexp_replace(lower(normalize(said, NFKD)), '[\u0300-\u036f\u200b-\u200f\ufeff]', '', 'g');
  if plain ~ '(kill|hang|off) +(yourself|urself|yourselves)' then return true; end if;
  foreach word in array regexp_split_to_array(plain, '[^a-z0-9@$!]+') loop
    word := rtrim(word, '!');
    -- 0 for o, 1 for i and so on, but only inside words: 455 is a weight, and so is 53x10.
    if word ~ '[a-z].*[a-z]' then word := regexp_replace(translate(word, '0134578@$!', 'oieastbasi'), '(.)\1{2,}', '\1', 'g'); end if;
    if word ~ '[a-z]' then words := words || word; end if;
  end loop;
  if exists (
    select 1 from unnest(words) as x (w) join private.bad_words b on b.code in (md5(x.w), md5(rtrim(x.w, 's')))
    where x.w not in ('x', 'xs', 'cummings')
  ) then return true; end if;
  if joined then words := words || array_to_string(words, ''); end if;
  return exists (
    select 1 from unnest(words) as x (w) cross join generate_series(4, 10) as size
    cross join lateral generate_series(1, char_length(x.w) - size + 1) as at
    join private.bad_words b on b.anywhere and b.code = md5(substr(x.w, at, size))
  );
end $$;
revoke all on function private.is_rude(text, boolean) from public, anon, authenticated;
