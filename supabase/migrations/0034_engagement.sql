-- Kagainz 0034: "seni geçti" bildirimleri, aylık sezon + ödüller (protein tozu, kreatin...), hayalet antrenman.
-- 0031_competition.sql'den sonra çalıştır. Tekrar çalıştırılabilir.

-- ───────────────────────── 1. "Seni geçti" bildirimleri ─────────────────────────
-- Puan alan üye, ligde veya düelloda birini geçerse geçilen kişiye bildirim gider.
-- Aynı kişiye 3 saatte en fazla 1 bu tür bildirim (spam olmasın).

create or replace function public.notify_overtakes(uid uuid, give int) returns void
language plpgsql security definer set search_path = public as $$
declare
  w date := tr_week();
  me_name text;
  new_pts int;
  old_pts int;
  v record;
begin
  if give <= 0 then return; end if;
  select coalesce(username, 'Bir üye') into me_name from profiles where id = uid;

  -- Lig: bu haftaki puanı eski puanımla yeni puanım arasında kalan lig arkadaşları geçildi.
  select coalesce(sum(points), 0)::int into new_pts from points_ledger where user_id = uid and week = w;
  old_pts := new_pts - give;
  for v in
    select m2.user_id
    from league_members m1
    join league_members m2 on m2.league_id = m1.league_id and m2.user_id <> uid
    cross join lateral (
      select coalesce(sum(p.points), 0)::int as pts from points_ledger p where p.user_id = m2.user_id and p.week = w
    ) o
    where m1.user_id = uid and m1.week = w and o.pts > 0 and o.pts >= old_pts and o.pts < new_pts
  loop
    if not exists (select 1 from notifications where user_id = v.user_id and data->>'kind' = 'overtake'
                   and created_at > now() - interval '3 hours') then
      insert into notifications (user_id, title, body, data) values (
        v.user_id, 'Seni geçti!',
        format('@%s ligde seni geçti. Bir antrenmanla yerini geri al.', me_name),
        jsonb_build_object('route', '/league', 'kind', 'overtake'));
    end if;
  end loop;

  -- Düello: süren düellolarda rakibin puanını geçtiysem.
  for v in
    select o.other as them,
      coalesce((select sum(x.points) from points_ledger x where x.user_id = uid
                and x.created_at >= d.starts_at and x.created_at < d.ends_at), 0)::int as mine,
      coalesce((select sum(x.points) from points_ledger x where x.user_id = o.other
                and x.created_at >= d.starts_at and x.created_at < d.ends_at), 0)::int as theirs
    from duels d
    cross join lateral (select case when d.challenger = uid then d.opponent else d.challenger end as other) o
    where (d.challenger = uid or d.opponent = uid) and d.opponent is not null and now() between d.starts_at and d.ends_at
  loop
    if v.theirs >= v.mine - give and v.theirs < v.mine
       and not exists (select 1 from notifications where user_id = v.them and data->>'kind' = 'overtake'
                       and created_at > now() - interval '3 hours') then
      insert into notifications (user_id, title, body, data) values (
        v.them, 'Düelloda öne geçti!',
        format('@%s düelloda %s-%s öne geçti. Cevap ver.', me_name, v.mine, v.theirs),
        jsonb_build_object('route', '/duel', 'kind', 'overtake'));
    end if;
  end loop;
end $$;
revoke execute on function public.notify_overtakes(uuid, int) from public, anon, authenticated;

-- 0031'deki award_points ile aynı; sadece sonunda notify_overtakes çağrılır.
create or replace function public.award_points(uid uuid, k text, r text, pts int) returns int
language plpgsql security definer set search_path = public as $$
declare
  d date := tr_today();
  w date := tr_week();
  day_sum int;
  week_sum int;
  give int;
begin
  perform pg_advisory_xact_lock(hashtext('points:' || uid::text));
  if exists (select 1 from points_ledger where user_id = uid and kind = k and ref = r) then return 0; end if;
  select coalesce(sum(points), 0) into day_sum from points_ledger where user_id = uid and day = d;
  select coalesce(sum(points), 0) into week_sum from points_ledger where user_id = uid and week = w;
  give := greatest(0, least(pts, 60 - day_sum, 300 - week_sum));
  if give = 0 then return 0; end if;
  insert into points_ledger (user_id, day, week, kind, ref, points) values (uid, d, w, k, r, give);
  perform ensure_league(uid, w);
  if k <> 'streak'
     and (select count(distinct day) from points_ledger where user_id = uid and day between d - 6 and d) = 7 then
    give := give + award_points(uid, 'streak', w::text, 10);
  end if;
  -- Seri puanı iç çağrıda değil, dıştaki toplamla bir kez bildirilir.
  if k <> 'streak' then perform notify_overtakes(uid, give); end if;
  return give;
end $$;
revoke execute on function public.award_points(uuid, text, text, int) from public, anon, authenticated;

-- ───────────────────────── 2. Aylık sezon ve ödüller ─────────────────────────
-- Sezon = takvim ayı (TR saati). Sezon puanı = o ay kazanılan sunucu puanı.
-- Ay bitince ilk 3 kupa alır, 4-10 finalist madalyası. 1., 2. ve 3.'nün fiziksel ödülünü
-- (protein tozu, kreatin...) koç her ay panelden (kagainz.com/panel) girer.

create table if not exists public.season_prizes (
  season date not null check (extract(day from season) = 1),
  place smallint not null check (place between 1 and 3),
  title text not null check (length(title) between 1 and 80),
  emoji text not null default '🎁' check (length(emoji) <= 8),
  primary key (season, place)
);
alter table public.season_prizes enable row level security;
drop policy if exists "ödülleri herkes görür" on public.season_prizes;
create policy "ödülleri herkes görür" on public.season_prizes for select to authenticated using (true);
drop policy if exists "ödülleri koç yönetir" on public.season_prizes;
create policy "ödülleri koç yönetir" on public.season_prizes for all to authenticated using (is_coach()) with check (is_coach());

create table if not exists public.season_results (
  season date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rank int not null,
  points int not null,
  trophy text not null check (trophy in ('gold', 'silver', 'bronze', 'finalist')),
  prize text,
  primary key (season, user_id)
);
create index if not exists season_results_user on public.season_results (user_id, season desc);
alter table public.season_results enable row level security;
-- Kupalar profilde herkese görünür.
drop policy if exists "kupaları herkes görür" on public.season_results;
create policy "kupaları herkes görür" on public.season_results for select to authenticated using (true);

-- Kazananın kargo bilgisi. Sadece kendisi ve koç görür.
create table if not exists public.prize_claims (
  season date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  full_name text not null check (length(full_name) between 3 and 80),
  phone text not null check (length(phone) between 7 and 20),
  address text not null check (length(address) between 10 and 400),
  status text not null default 'waiting' check (status in ('waiting', 'shipped')),
  created_at timestamptz not null default now(),
  primary key (season, user_id),
  foreign key (season, user_id) references public.season_results (season, user_id) on delete cascade
);
alter table public.prize_claims enable row level security;
drop policy if exists "kargo bilgimi gör" on public.prize_claims;
create policy "kargo bilgimi gör" on public.prize_claims for select to authenticated using (user_id = auth.uid() or is_coach());
drop policy if exists "kargo durumunu koç günceller" on public.prize_claims;
create policy "kargo durumunu koç günceller" on public.prize_claims for update to authenticated using (is_coach()) with check (is_coach());

create or replace function public.tr_season() returns date
language sql stable as $$ select date_trunc('month', public.tr_today())::date $$;

-- Bu ayın sıralaması (ilk 50 + ben), ödüller ve kalan gün.
create or replace function public.season_board()
returns table (rank bigint, user_id uuid, username text, avatar_url text, tier public.tier, points int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with s as (
    select p.user_id, sum(p.points)::int as points, max(p.created_at) as last_at
    from points_ledger p
    left join leaderboard l on l.user_id = p.user_id
    where p.day >= tr_season() and coalesce(l.visible, true)
    group by p.user_id
  ),
  ranked as (
    select row_number() over (order by s.points desc, s.last_at) as rank, s.user_id, pr.username, pr.avatar_url, pr.tier, s.points
    from s join profiles pr on pr.id = s.user_id
    where pr.username is not null
  )
  select r.rank, r.user_id, r.username, r.avatar_url, r.tier, r.points, r.user_id = auth.uid()
  from ranked r where r.rank <= 50 or r.user_id = auth.uid()
  order by r.rank
$$;
revoke execute on function public.season_board() from public, anon;
grant execute on function public.season_board() to authenticated;

-- Geçmiş ayları kapatır. Her gece çalışır; kapanmış ay tekrar kapanmaz.
create or replace function public.close_season() returns int
language plpgsql security definer set search_path = public as $$
declare
  ssn date;
  r record;
  closed_count int := 0;
  prize text;
begin
  for ssn in
    select distinct date_trunc('month', p.day)::date from points_ledger p
    where p.day < tr_season()
      and not exists (select 1 from season_results x where x.season = date_trunc('month', p.day)::date)
    order by 1
  loop
    for r in
      select x.user_id, x.points, x.rank from (
        select p.user_id, sum(p.points)::int as points,
               row_number() over (order by sum(p.points) desc, max(p.created_at))::int as rank
        from points_ledger p
        join profiles pr on pr.id = p.user_id and pr.username is not null
        left join leaderboard l on l.user_id = p.user_id
        where p.day >= ssn and p.day < (ssn + interval '1 month')::date and coalesce(l.visible, true)
        group by p.user_id
      ) x where x.rank <= 10
    loop
      prize := null;
      select sp.emoji || ' ' || sp.title into prize from season_prizes sp where sp.season = ssn and sp.place = r.rank;
      insert into season_results (season, user_id, rank, points, trophy, prize)
      values (ssn, r.user_id, r.rank, r.points,
              case r.rank when 1 then 'gold' when 2 then 'silver' when 3 then 'bronze' else 'finalist' end, prize)
      on conflict do nothing;
      insert into notifications (user_id, title, body, data) values (
        r.user_id,
        case when r.rank <= 3 then 'Sezon kupası senin!' else 'Sezon finalistisin' end,
        case when prize is not null then format('Ayı %s. bitirdin. Ödülün: %s. Kargo bilgini gir.', r.rank, prize)
             else format('Ayı %s. bitirdin, kupan profiline eklendi.', r.rank) end,
        jsonb_build_object('route', '/season', 'kind', 'season'));
    end loop;
    closed_count := closed_count + 1;
  end loop;
  return closed_count;
end $$;
revoke execute on function public.close_season() from public, anon, authenticated;

-- Kazanan kargo bilgisini girer (ödülü olan sezonlar için).
create or replace function public.claim_prize(p_season date, p_name text, p_phone text, p_address text) returns void
language plpgsql security definer set search_path = public as $$
begin
  -- Kargo bilgisi, sezon bittikten sonraki ayın sonuna kadar girilebilir.
  if p_season < (tr_season() - interval '1 month')::date then
    raise exception 'Bu ödülün kargo bilgisi süresi doldu.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from season_results where season = p_season and user_id = auth.uid() and prize is not null) then
    raise exception 'Bu sezon için ödülün yok.' using errcode = 'P0001';
  end if;
  insert into prize_claims (season, user_id, full_name, phone, address)
  values (p_season, auth.uid(), trim(p_name), trim(p_phone), trim(p_address))
  on conflict (season, user_id) do update
    set full_name = excluded.full_name, phone = excluded.phone, address = excluded.address
    where prize_claims.status = 'waiting';
end $$;
revoke execute on function public.claim_prize(date, text, text, text) from public, anon;
grant execute on function public.claim_prize(date, text, text, text) to authenticated;

-- ───────────────────────── 3. Hayalet antrenman ─────────────────────────
-- Biten antrenmanın setleri (puan yok, sadece karşılaştırma için). Üye başına son 10 kayıt.
-- Karşılıklı takipleşen arkadaş son antrenmanını "hayalet" olarak çağırabilir.

create table if not exists public.ghost_runs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id text not null check (length(client_id) between 1 and 64),
  title text not null check (length(title) between 1 and 80),
  exercises jsonb not null check (jsonb_typeof(exercises) = 'array' and pg_column_size(exercises) < 20000),
  ended_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists ghost_runs_user on public.ghost_runs (user_id, ended_at desc);
alter table public.ghost_runs enable row level security;

create or replace function public.save_ghost(p_client_id text, p_title text, p_exercises jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  clean jsonb;
begin
  if auth.uid() is null or coalesce(length(p_client_id), 0) not between 1 and 64 then return; end if;
  if jsonb_typeof(p_exercises) <> 'array' or jsonb_array_length(p_exercises) > 40 then return; end if;
  -- Arkadaşın telefonunda gösterilecek: sadece doğrulanmış id + kg/tekrar saklanır (en fazla 20 set).
  select coalesce(jsonb_agg(jsonb_build_object('id', e->>'id', 'sets', st.sets)), '[]'::jsonb) into clean
  from jsonb_array_elements(p_exercises) e
  cross join lateral (
    select jsonb_agg(jsonb_build_object('kg', round((x->>'kg')::numeric, 2), 'reps', floor((x->>'reps')::numeric)::int)) as sets
    from (select x from jsonb_array_elements(case when jsonb_typeof(e->'sets') = 'array' then e->'sets' else '[]'::jsonb end) x limit 20) q
    where jsonb_typeof(x->'kg') = 'number' and jsonb_typeof(x->'reps') = 'number'
      and (x->>'kg')::numeric between 0 and 500 and (x->>'reps')::numeric between 1 and 100
  ) st
  where jsonb_typeof(e) = 'object' and coalesce(e->>'id', '') ~ '^[A-Za-z0-9_-]{1,64}$' and st.sets is not null;
  if jsonb_array_length(clean) = 0 then return; end if;
  insert into ghost_runs (user_id, client_id, title, exercises)
  values (auth.uid(), p_client_id, left(coalesce(nullif(trim(p_title), ''), 'Antrenman'), 80), clean)
  on conflict (user_id, client_id) do nothing;
  delete from ghost_runs where user_id = auth.uid()
    and id not in (select id from ghost_runs where user_id = auth.uid() order by ended_at desc limit 10);
end $$;
revoke execute on function public.save_ghost(text, text, jsonb) from public, anon;
grant execute on function public.save_ghost(text, text, jsonb) to authenticated;

-- Hayalet seçilebilecek arkadaşlar: karşılıklı takip + son 30 günde antrenman.
create or replace function public.ghost_friends()
returns table (username text, avatar_url text, title text, ended_at timestamptz, exercises jsonb)
language sql stable security definer set search_path = public as $$
  select distinct on (p.id) p.username, p.avatar_url, g.title, g.ended_at, g.exercises
  from follows a
  join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id
  join profiles p on p.id = a.followee_id
  join ghost_runs g on g.user_id = p.id and g.ended_at > now() - interval '30 days'
  where a.follower_id = auth.uid() and p.username is not null
  order by p.id, g.ended_at desc
  limit 30
$$;
revoke execute on function public.ghost_friends() from public, anon;
grant execute on function public.ghost_friends() to authenticated;

-- ───────────────────────── Zamanlanmış iş ─────────────────────────
-- Her gece 00:10 TR (21:10 UTC): biten ayı kapat.
do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'kagainz-season-close';
  perform cron.schedule('kagainz-season-close', '10 21 * * *', 'select public.close_season()');
exception when others then
  raise notice 'pg_cron yok (%). Database > Extensions > pg_cron açıp bu bloğu tekrar çalıştır.', sqlerrm;
end $$;
