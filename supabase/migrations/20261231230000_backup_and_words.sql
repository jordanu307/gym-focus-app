-- Two things: a private backup of your routines and training plan, and a filter for bad words where other people can
-- read them. Apply after safety. tests/database/rules.mjs tries to break every rule here on a throwaway database.

-- ---------- 1. Your backup ----------
-- One row per person: routines, exercises you made, and training settings. Only you can read it, not friends. The app
-- decides what goes in (cleanBackup in src/lib/clean.js): never notes, birthday, measurements, heart rate or check-ins.
create table public.backups (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 400000),
  updated_at timestamptz not null default now()
);
alter table public.backups enable row level security;
revoke all on public.backups from anon, authenticated;
grant select, delete on public.backups to authenticated;
grant insert (data), update (data) on public.backups to authenticated;
create policy "You can read your backup" on public.backups for select to authenticated using (user_id = (select auth.uid()));
create policy "You can save your backup" on public.backups for insert to authenticated with check (user_id = (select auth.uid()));
create policy "You can update your backup" on public.backups for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "You can delete your backup" on public.backups for delete to authenticated using (user_id = (select auth.uid()));
create or replace function private.stamp_backup()
returns trigger language plpgsql set search_path = '' as $$ begin new.updated_at := clock_timestamp(); return new; end $$;
revoke all on function private.stamp_backup() from public, anon, authenticated;
create trigger on_backup before insert or update on public.backups for each row execute function private.stamp_backup();

-- ---------- 2. Bad words ----------
-- Stored as md5 codes so this public file isn't a list of slurs. Made from Shutterstock's "List of Dirty, Naughty, Obscene
-- and Otherwise Bad Words" (CC BY 4.0, github.com/LDNOOBW), minus gym words and mild ones, plus a few about hate and
-- self-harm. To add a word: insert into private.bad_words values (md5('word'), false);
-- anywhere: also caught inside a longer word or a username. Only for words that aren't part of innocent ones.
create table private.bad_words (code text primary key, anywhere boolean not null default false);
revoke all on private.bad_words from public, anon, authenticated;
insert into private.bad_words select unnest(array[
  '057c4bf8701813d4113230f58faa0f8b', '170f33229ee5f9322c9af66f278d20ef', '1ac0d72d238c86b2029c8419ba2574a2',
  '37eee4e91ccb5208a77c59a84770e13f', '597a966f74d2ba82b09a0c1a81391910', '71e81af2fa76788ca1a2f0052d3338a6',
  '81b4edad08bd4c2bf11dab70a3eb1b0d', '848908bf8a95da5c02067fbb8e714f86', '89e55d4f580dd044088b9a003110b37a',
  '9271d6eecedd55fcfa6143a33029d496', '99754106633f94d350db34d548d6091a', 'a37620bc5641c271668c1cda396eeb6f',
  'aabc6da1392b193bab01b0c7abe979ed', 'acc6f2779b808637d04c71e3d8360eeb', 'b52b073595ccb35eaebb87178227b779',
  'c2fc2f64438b1eb36b7e244bdb7bd535', 'c35312fb3a7e05b7a44db2326bd29040', 'cb205edee16b24366c871cf55e781346',
  'cf9a879316551295f08c3b7a94d45598', 'd15b0ff178b085c809d334f5c5850eab', 'd70e3e0a8307881f75e3e6c88b6091f6',
  'ee2a23af409b352d8f1819405bc770b2', 'f0c46d76be98d9895eacf8620240a3f3', 'f5a890783b08320466a653dc584d0215',
  'fe325cf304ee9155d513be1044bf064b'
]), true;
insert into private.bad_words select unnest(array[
  '002cb3f32f52e20b3b34ea45b3df4c38', '0137d475906f87adef786445fdf4992d', '01925ab27a5f2a99ad64a687d09ffe30',
  '0409d65b0454d58f87c74e8dd560c99a', '066fc7b468bbf62055fe69a4f097de90', '06a48f24ecb23b71e53f2fc7602d909a',
  '077b9702050da491a9b079da5c87b87b', '079a786e5814502a15349cbab35c0919', '0a16e53db79ff99f949da0338966117e',
  '0a47484cf8a49fd036e1acf41c7619f7', '0ade91adf264e00acca80a876187c429', '0b9a54438fba2dc0d39be8f7c6c71a58',
  '0fa9d94de8921144b76e47749b4a168b', '1332dc52cfcc115ff06b5a7c67f8d5d8', '13717d35c07c02654be590b7aad8b647',
  '14bac51811c0ad286079d5b375bf3e09', '1515c90386bf4bd01c90b766b67d53df', '1589a07a9a1313276f90e6b744176dab',
  '1a1027739a3a0f60aff4cf9db5b2a3aa', '1c4dba97508186241b6b8949f5e04791', '1d123b3c5603b87fd84e1a48ba0bed6c',
  '1dea8427d5f6f77f13a6b4019b8ae6c1', '1edce1fd34d42a36402ad97089688c7b', '1f0daa69b73e40fae1a103406da1669e',
  '1f9ce98ea4df10c29981dedc7dd1412c', '1fecd17f472617f29221ab5dba35e468', '2047a58fb1c23f36d9b74d689bcc495b',
  '2384da974bf6e0cf52f25e84d6631d57', '264ac3608ac18689cf1b197cd2cbb237', '269b42acb3a371b818d716e017509c10',
  '26c634e0f756969fd0c91c738971f688', '279c23df246e3066d964dd8fe3aed001', '2828e5916d1c65c6a1b9f77a7ba39459',
  '2b5a15d9f8f1dcf9a890692de7d44477', '2c107fd444d6fd3f4ab359442548bf4e', '2c6b23086f3bd1c06a1be719f4ae2f13',
  '2d2b0783a2ca0e0df1e60fd7dd24d526', '2ea76074f435b632da8c40fed59333bf', '2f4473b9580d3d40078e7cd80c5c6265',
  '2f7ab4f1d743d69ee242eec932b19671', '2fdaed489beacc5ad0bc94569a295264', '31089fb1cf9d33369bd6666e5566f71d',
  '316121edac491a0a80932b36e01217b7', '316928e0d260556eaccb6627f2ed657b', '3221031e8ed5a17ec9a57271de7fadfe',
  '32e09232d75641f6dbdf2552b3e3319b', '3341593fadf6458cf21a6488d6b9c1e0', '33a90a48829bdfeb09dcfb1e8b3c1e44',
  '33ecee1c6ea03468b351f95aff9cbfed', '347341c085ab1ff63e8409ac9073da9f', '348a448a51d1e0f0f5eee42337d12adc',
  '34fc78f9f126ef627e826666271b7e6c', '38480f9b88277bdd11ca405dac509db5', '38fefd6b24ac5edc2f38d9fa7280cf74',
  '39a2f4db72ef0141f743e29eca9a4629', '3c3662bcb661d6de679c636744c66b62', '3c88b51b66c95449d21f55eb9425deff',
  '3f54e8369faf343db3883caaf34c1836', '40cde14fab544363abebe2568f1c2b6b', '41710b5a25ea2be4b3419d884dae232b',
  '425cdd73ff34a691da14652e2db60950', '42cfd4a9a0c5df1b457679c3e846d66b', '441407210085abe49472ef58c32042c1',
  '458abf04ae0b9d997075269f049052a4', '46d0cb1bff872c6b47284a3de08cf04f', '46f4b5abc1f9a4fa0eca0520517e5730',
  '48b70b9a717a15b8a1d868eb5f731b8a', '4b95ef29030da1947ffd9e76f719a7c3', '4d238f0545059ca02bb4f65e08dcdc74',
  '4f9bdcc4468fbfd7a8114c83498f4f61', '5049100a81203f5e073966026bf9a897', '51d5eb780accf3a9d62036fd840e04ac',
  '52fb9dccfeae3a4f88b5f9399de183e6', '5435cfddc7e1cd3c1d703f230e2113ba', '54534842859ac15744b813ab0b2437ed',
  '55d90a28286d7a9c2d330e7c264888f2', '5b375dde11a863a27294c35ba5393cf7', '5b99a89c7ea6ee4787eb53b4fc5ed47f',
  '5c157ce616cf05a467e7af785d434809', '5fa70f9072f98781ababf70b5e399285', '5ffedc3384099eba61237f0a6ee6c9b5',
  '60bf80490b1b9c680ac81f7f3eb03ad1', '61cb865d71cda30cebf08124e2100050', '628db54eac80ceb0039b7c3acb8a6821',
  '631d309bccffb83f32ab27ca0e404831', '6458a786fe6eb935a2d1188b74dc1012', '67adff7f06c2ea3ab7d8a86712ec9af7',
  '68f27253b15ccbe5688844cb88f96df0', '695a0d76b08c06746ab4f55c8850adf8', '69b9d355d674c66858a6966367f012c2',
  '6a2834fdf7e6551203cafd6450d4f258', '6a35d10190e6a4598caab2a11baa3334', '6b4730f4ef09d2de22242706c332ed4b',
  '6c60f79f3c7c8507c19a9faa8d062711', '6e9ee2a76dfff10416c54c5f582d3c8c', '714ec33505398579513799e3730dcda1',
  '7283d830b4e02f86adcf490c3d8f5d06', '73f0573cdf8c73bbb172c02401c1152f', '747fa30e21a181424149de2e174140b0',
  '748120a370bef44e29547488d3033750', '77bab07014fc7f515066f36c4cff3ea4', '78545ecf2dc9bd313ab9ec1fa6d1d08d',
  '785b86fdd4104723b2b72a268314612a', '78f33f60d5e452ac063ccaadf17d0909', '7bc66d4625c71a3bd3dd6e1505050616',
  '7c6ef011becfc666f8925a08302639b2', '7f55a0ed8b021080de00960cc73768fb', '7fc7682a6d7701b289489882770c4f3e',
  '823ef2e6030957343803e071bc0e8f0d', '8332189037ebe7b280743783345c6f5c', '842736ba327ec67b9967c7c3781f9185',
  '8561b0da13f41d736812e2f12b078a40', '860ba5c7142f7fc2f8727c2029753296', '86aefa2bf29d6c3c0435aeea0e7cc2e2',
  '884f936a366d634afbc6a8aa2aeb050f', '895bf54517df7d97f7ededad06395136', '8ad0b92690681f01013aee515276c1be',
  '8d70e0d1acb06b4648c7aa8927509660', '8d92e8b555f3cf531deb2d740025a860', '8eec5df1378a629d6a9f8e74457973a8',
  '8f99e430f3167d6bf65e0beb23896276', '8faa7fbd6f78086e379dcef9dff9ad32', '912897db01678cc0d2147154dddba25b',
  '9268d0b2d17670598c70045b0c7abf38', '93869cea3b087fa696c2d5f09062b96b', '94029131947c2f92aa432edc4f7850a6',
  '945805e27bb44fcfae21901baeef6c47', '95d9a8d21b2875741f2a85f519679593', '967697183e094509a81bf34bd5d9f19c',
  '98a72e2b19d0b3cc63c92a492ded60b3', '9caca7f2d136593e6f5a7e505dbe62b9', '9cf5fe74d04d603d8294acace4818952',
  '9dd4e461268c8034f5c8564e155c67a6', '9dea5c99a3256b083ab78ba65851ad90', '9e6c0c9f0b316f48bce8a73822b742ca',
  'a10f7ee01909f5a5603410216d31b430', 'a11c1e7006223a2a80bd295e96566d6e', 'a183e527bfb04f562c21c9c62fd1305d',
  'a6543b59ac788cc87789acd193f35a98', 'a6be98c8aea47c3b447990a9a1ced407', 'a7f76407f8c73952e5cb57743f4b44ff',
  'ab0cc3c31cfe38c8acee74de6836c86c', 'ad0e9d5ed077db5266ff315985114a4f', 'adbf67b0c537a89e68b347a574c0b809',
  'b187f5e6c83d64d9bd7c6fc602e9b132', 'b4b192f015355b2fec2a6c433e9fd5a0', 'b59f8f3854abf10b87093d912a936377',
  'ba4058c009bb4dac53ba559640e202d6', 'bbf4cf5c9c38f3b3c0ff13f0216cd275', 'bd4191c6fefeab64f3c5bdd6b8302e31',
  'be4c9ed8c204a69f91bc43835ba3d31e', 'c02b7d24a066adb747fdeb12deb21bfa', 'c11dc1247d222634037663ac82ae063b',
  'c137d413187fccdc2a0e9954df5fbad0', 'c2428b9cbd58f85ce65f7cb48004ceb3', 'c29b0f2822df70edc474f6f47d3c0dc3',
  'c30f8ee2ed675417f4520aaf01034f39', 'c34fd2bbae2c55fbb73a23ea25e4769d', 'c3734505c7e4916559bb44b99847b089',
  'c4ee0396be11b05253a0c3c2544829c8', 'c592eff5625d551b0c5be656377ff871', 'c78ee688275e241f3fa61476f88cc597',
  'ccf9f1faf2ac68a20022524533304a7d', 'ce099c57a1985099b6ee1df616d31c5c', 'cee8289955b8c477b605b86c2fa861da',
  'cf600dd806c76074e8d2641c3b1eec5c', 'd091fccc62e2d24ab101dbe01ce844f6', 'd12761d2356ddb5659c1bad9d46ebec0',
  'd2e9e45ac93890622ee2d57c6d14b66b', 'd45fd368e9049ceb5a4d6c98440e52fd', 'd628edf7c9dd0cbb3c871d262e8e29b3',
  'd658229b2239d4ac849e7af69fddd5fe', 'd7ad7fa7c66d4dbf4b2f377d4f80548d', 'd93d66a99a6b64f1411a1bd6e56a30aa',
  'db9679033bcfd3f57531fc696f64a0d5', 'de2d4dba9ca94e7cd4fc69c426449b11', 'dfcdc324303fb7b22e73e84820690256',
  'e0267dc579cdee0424847f2cd6cd6cb6', 'e20d0c88c2016a842b55200af53dccfc', 'e50b23182a9c543ba2543dae2629d326',
  'e7fd9675932fdb7e2e0ed1860613f615', 'e8377d0a6ea30b5db04b3e12802039df', 'e85336c322851f24e55b08ff11d00552',
  'e97b03344e086fb3e73a2864596d422b', 'ea9f7389802d514c4d8e8091e7f7f4de', 'ed568ded728bf4d1c56ab349fa4823c3',
  'ee8147f3ad132c3495314bb77fefa274', 'efde81f569ccb7211e56a522b8b55e5b', 'f0e96c990c4b7385b5efc667dec9d5e2',
  'f25598db3fdbdf5bd4d9db3dcc1e117b', 'f3789b3c1be47758203f9e8a4d8c6a2a', 'f42c1c50d404faaaccea615820d1bddc',
  'f4c83ee1444823434919bda3dc25b6a9', 'f7c35a9cfd54951862e895bbebef145f', 'f97ee44aefd797519351ae90825e0730',
  'f9e06fb9d5ff2500fb76873475d7636d', 'fb571e9caf661840db68c66030aa16e8', 'fb7a87790e51db69c90ceb22ef31fe17',
  'ff2afef3813a3ee662259a08a33b940e'
]), false;

-- joined: treat the whole text as one word, for usernames and names like "b.a.d.word".
create or replace function private.is_rude(said text, joined boolean default false)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare plain text; word text; words text[] := '{}';
begin
  if said is null or said = '' then return false; end if;
  plain := regexp_replace(lower(normalize(said, NFKD)), '[\u0300-\u036f\u200b-\u200f\ufeff]', '', 'g');
  if plain ~ '(kill|hang|off) +(yourself|urself|yourselves)' then return true; end if;
  foreach word in array regexp_split_to_array(plain, '[^a-z0-9@$!]+') loop
    word := rtrim(word, '!');
    -- 0 for o, 1 for i and so on, but only inside words: 455 is a weight.
    if word ~ '[a-z]' then word := regexp_replace(translate(word, '0134578@$!', 'oieastbasi'), '(.)\1{2,}', '\1', 'g'); end if;
    if word ~ '[a-z]' then words := words || word; end if;
  end loop;
  if exists (select 1 from unnest(words) as x (w) join private.bad_words b on b.code in (md5(x.w), md5(rtrim(x.w, 's')))) then return true; end if;
  if joined then words := words || array_to_string(words, ''); end if;
  return exists (
    select 1 from unnest(words) as x (w) cross join generate_series(4, 10) as size
    cross join lateral generate_series(1, char_length(x.w) - size + 1) as at
    join private.bad_words b on b.anywhere and b.code = md5(substr(x.w, at, size))
  );
end $$;
revoke all on function private.is_rude(text, boolean) from public, anon, authenticated;

create or replace function private.keep_it_friendly()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'workout_responses' then
    if private.is_rude(new.body) then raise exception 'rude_words'; end if;
  elsif tg_table_name = 'profiles' then
    if (new.username is distinct from old.username and private.is_rude(new.username, true)) or (new.name is distinct from old.name and private.is_rude(new.name, true)) then raise exception 'rude_words'; end if;
  elsif private.is_rude(new.title) or private.is_rude(new.data ->> 'title') then
    -- A workout is never lost over its name. Friends just see "Workout".
    new.title := 'Workout';
    new.data := jsonb_set(new.data, '{title}', '"Workout"');
  end if;
  return new;
end $$;
revoke all on function private.keep_it_friendly() from public, anon, authenticated;
create trigger friendly_comments before insert on public.workout_responses for each row execute function private.keep_it_friendly();
create trigger friendly_profiles before update on public.profiles for each row execute function private.keep_it_friendly();
create trigger friendly_titles before insert or update on public.workouts for each row execute function private.keep_it_friendly();
