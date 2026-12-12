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
  -- Panelden yüklenen küçük ürün fotoğrafı: 'prizes' kovasında yol (herkese açık).
  image_path text check (image_path is null or image_path ~ '^[0-9]{4}-[0-9]{2}-01/[1-3]-[A-Za-z0-9_-]{1,40}\.(jpg|png|webp)$'),
  primary key (season, place)
);
alter table public.season_prizes add column if not exists image_path text
  check (image_path is null or image_path ~ '^[0-9]{4}-[0-9]{2}-01/[1-3]-[A-Za-z0-9_-]{1,40}\.(jpg|png|webp)$');

-- Ödül fotoğrafları: herkes görür, sadece koç yükler/siler. En fazla 1 MB, sadece resim.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('prizes', 'prizes', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "ödül fotoğraflarını gör" on storage.objects;
create policy "ödül fotoğraflarını gör" on storage.objects for select using (bucket_id = 'prizes');
drop policy if exists "ödül fotoğrafı yükle" on storage.objects;
create policy "ödül fotoğrafı yükle" on storage.objects for insert to authenticated with check (bucket_id = 'prizes' and public.is_coach());
drop policy if exists "ödül fotoğrafı sil" on storage.objects;
create policy "ödül fotoğrafı sil" on storage.objects for delete to authenticated using (bucket_id = 'prizes' and public.is_coach());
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

-- Kazananın kargo bilgisi. Sadece kendisi ve koç görür. Koç kargo takip numarasını girer.
create table if not exists public.prize_claims (
  season date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  first_name text not null check (length(first_name) between 2 and 40),
  last_name text not null check (length(last_name) between 2 and 40),
  phone text not null check (phone ~ '^0?5[0-9]{9}$'),
  city text not null check (length(city) between 2 and 30),
  district text not null check (length(district) between 2 and 40),
  address text not null check (length(address) between 10 and 300),
  status text not null default 'waiting' check (status in ('waiting', 'shipped')),
  tracking_code text check (tracking_code is null or length(tracking_code) between 3 and 40),
  created_at timestamptz not null default now(),
  shipped_at timestamptz,
  primary key (season, user_id),
  foreign key (season, user_id) references public.season_results (season, user_id) on delete cascade
);
alter table public.prize_claims enable row level security;
drop policy if exists "kargo bilgimi gör" on public.prize_claims;
create policy "kargo bilgimi gör" on public.prize_claims for select to authenticated using (user_id = auth.uid() or is_coach());
-- Doğrudan yazma yok: üye claim_prize, koç mark_prize_shipped ile yazar.
drop policy if exists "kargo durumunu koç günceller" on public.prize_claims;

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
      select sp.title into prize from season_prizes sp where sp.season = ssn and sp.place = r.rank;
      insert into season_results (season, user_id, rank, points, trophy, prize)
      values (ssn, r.user_id, r.rank, r.points,
              case r.rank when 1 then 'gold' when 2 then 'silver' when 3 then 'bronze' else 'finalist' end, prize)
      on conflict do nothing;
      insert into notifications (user_id, title, body, data) values (
        r.user_id,
        case when r.rank <= 3 then 'Sezon kupası senin!' else 'Sezon finalistisin' end,
        case when prize is not null then format('Ayı %s. bitirdin. Ödülün: %s. Dokun, kargo bilgini gir.', r.rank, prize)
             else format('Ayı %s. bitirdin, kupan profiline eklendi.', r.rank) end,
        jsonb_build_object('route', case when prize is not null then '/prize/' || ssn::text else '/season' end, 'kind', 'season'));
    end loop;
    closed_count := closed_count + 1;
  end loop;
  return closed_count;
end $$;
revoke execute on function public.close_season() from public, anon, authenticated;

-- Kazanan kargo bilgisini girer (ödülü olan sezonlar için). Kargolanana kadar düzeltebilir.
create or replace function public.claim_prize(p_season date, p_first text, p_last text, p_phone text,
                                              p_city text, p_district text, p_address text) returns void
language plpgsql security definer set search_path = public as $$
declare
  ph text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  if p_season < (tr_season() - interval '1 month')::date then
    raise exception 'Bu ödülün kargo bilgisi süresi doldu.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from season_results where season = p_season and user_id = auth.uid() and prize is not null) then
    raise exception 'Bu sezon için ödülün yok.' using errcode = 'P0001';
  end if;
  if ph ~ '^90' and length(ph) = 12 then ph := '0' || substr(ph, 3); end if;
  if ph !~ '^0?5[0-9]{9}$' then
    raise exception 'Telefon numarası 05XX XXX XX XX biçiminde olmalı.' using errcode = 'P0001';
  end if;
  insert into prize_claims (season, user_id, first_name, last_name, phone, city, district, address)
  values (p_season, auth.uid(), trim(p_first), trim(p_last), ph, trim(p_city), trim(p_district), trim(p_address))
  on conflict (season, user_id) do update
    set first_name = excluded.first_name, last_name = excluded.last_name, phone = excluded.phone,
        city = excluded.city, district = excluded.district, address = excluded.address
    where prize_claims.status = 'waiting';
end $$;
revoke execute on function public.claim_prize(date, text, text, text, text, text, text) from public, anon;
grant execute on function public.claim_prize(date, text, text, text, text, text, text) to authenticated;

-- Koç ödülü kargoladı olarak işaretler; kazanana takip numarasıyla bildirim gider.
create or replace function public.mark_prize_shipped(p_season date, p_user uuid, p_tracking text) returns void
language plpgsql security definer set search_path = public as $$
declare
  t text := nullif(trim(coalesce(p_tracking, '')), '');
begin
  if not is_coach() then raise exception 'Sadece koçlar.' using errcode = 'P0001'; end if;
  update prize_claims set status = 'shipped', tracking_code = t, shipped_at = now()
  where season = p_season and user_id = p_user;
  if not found then raise exception 'Kargo bilgisi bulunamadı.' using errcode = 'P0001'; end if;
  insert into notifications (user_id, title, body, data) values (
    p_user, 'Ödülün kargoda!',
    case when t is null then 'Ödülün yola çıktı.' else format('Ödülün yola çıktı. Takip numarası: %s', t) end,
    jsonb_build_object('route', '/prize/' || p_season::text, 'kind', 'season'));
end $$;
revoke execute on function public.mark_prize_shipped(date, uuid, text) from public, anon;
grant execute on function public.mark_prize_shipped(date, uuid, text) to authenticated;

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

-- ───────────────────────── 4. Yönetim paneli: chat seviye eşikleri ─────────────────────────
-- Koç, panelden özellik başına gereken seviyeyi değiştirebilir (sadece min_level sütunu).
grant update (min_level) on public.chat_feature_levels to authenticated;
drop policy if exists "eşikleri koç değiştirir" on public.chat_feature_levels;
create policy "eşikleri koç değiştirir" on public.chat_feature_levels for update to authenticated
  using (public.is_coach()) with check (public.is_coach());

-- ───────────────────────── 5. Kullanım analizi (panel > Analiz) ─────────────────────────
-- Dış servis yok: uygulama açılışı ve özellik kullanımı günlük sayaç olarak burada tutulur.
-- Üye kendi satırlarını bile okuyamaz; panel sadece toplu sayıları (admin_stats) görür.

create table if not exists public.app_activity (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
create index if not exists app_activity_day on public.app_activity (day);
alter table public.app_activity enable row level security;

create table if not exists public.usage_events (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  feature text not null check (feature in ('open', 'workout', 'meal', 'weight', 'water', 'chat', 'duel', 'league', 'season',
    'ghost', 'share', 'plans', 'purchase', 'checkin', 'form_check', 'program', 'library', 'progress', 'leaderboard')),
  n int not null default 1,
  primary key (user_id, day, feature)
);
create index if not exists usage_events_day on public.usage_events (day, feature);
alter table public.usage_events enable row level security;

-- Uygulama her açılışta ve önemli anlarda çağırır. Gün başına özellik sayacı en fazla 500.
create or replace function public.track_usage(p_feature text) returns void
language plpgsql security definer set search_path = public as $$
declare
  d date := tr_today();
begin
  if auth.uid() is null then return; end if;
  insert into app_activity (user_id, day) values (auth.uid(), d) on conflict do nothing;
  if p_feature is null or p_feature not in ('open', 'workout', 'meal', 'weight', 'water', 'chat', 'duel', 'league', 'season',
    'ghost', 'share', 'plans', 'purchase', 'checkin', 'form_check', 'program', 'library', 'progress', 'leaderboard') then
    return;
  end if;
  insert into usage_events (user_id, day, feature) values (auth.uid(), d, p_feature)
  on conflict (user_id, day, feature) do update set n = least(usage_events.n + 1, 500);
end $$;
revoke execute on function public.track_usage(text) from public, anon;
grant execute on function public.track_usage(text) to authenticated;

-- Panel için toplu istatistik. Sadece koç. Kişi bazında veri döndürmez.
create or replace function public.admin_stats(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  d date := tr_today();
  span int := least(greatest(coalesce(p_days, 30), 7), 90);
  out jsonb;
begin
  if not is_coach() then raise exception 'Sadece koçlar.' using errcode = 'P0001'; end if;
  select jsonb_build_object(
    'members', (select count(*) from profiles where role <> 'coach'),
    'new_7', (select count(*) from profiles where role <> 'coach' and created_at >= now() - interval '7 days'),
    'new_30', (select count(*) from profiles where role <> 'coach' and created_at >= now() - interval '30 days'),
    'dau', (select count(*) from app_activity where day = d),
    'wau', (select count(distinct user_id) from app_activity where day > d - 7),
    'mau', (select count(distinct user_id) from app_activity where day > d - 30),
    -- Düzenli: son 7 günün en az 3'ünde uygulamayı açan.
    'regular', (select count(*) from (select user_id from app_activity where day > d - 7 group by user_id having count(*) >= 3) r),
    'tiers', (select coalesce(jsonb_object_agg(t, c), '{}'::jsonb) from (
       select tier_of(id)::text as t, count(*) as c from profiles where role <> 'coach' group by 1) x),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', g::date, 'users',
       (select count(*) from app_activity a where a.day = g::date),
       'new', (select count(*) from profiles p where p.role <> 'coach' and (p.created_at at time zone 'Europe/Istanbul')::date = g::date)) order by g), '[]'::jsonb)
       from generate_series(d - (span - 1), d, interval '1 day') g),
    'features', (select coalesce(jsonb_agg(jsonb_build_object('feature', feature, 'users', users, 'total', total) order by users desc), '[]'::jsonb) from (
       select e.feature, count(distinct e.user_id) as users, sum(e.n) as total from usage_events e
       where e.day > d - span and e.feature <> 'open' group by e.feature) f),
    -- Geri gelme: kayıttan N gün sonra (o gün) uygulamayı açanların oranı; son 90 günde kaydolanlar.
    'retention', (select jsonb_build_object(
       'd1', ret(1), 'd7', ret(7), 'd30', ret(30)) from (select 1) z)
  ) into out;
  return out;
end $$;

-- Yardımcı: kayıttan k gün sonra geri gelme oranı (%), payda: o güne ulaşmış kayıtlar.
create or replace function public.ret(k int) returns jsonb
language sql stable security definer set search_path = public as $$
  with c as (
    select p.id, (p.created_at at time zone 'Europe/Istanbul')::date as d0 from profiles p
    where p.role <> 'coach' and p.created_at >= now() - interval '90 days'
      and (p.created_at at time zone 'Europe/Istanbul')::date + k <= tr_today()
  )
  select jsonb_build_object('base', count(*),
    'rate', case when count(*) = 0 then null
                 else round(100.0 * count(*) filter (where exists (select 1 from app_activity a where a.user_id = c.id and a.day = c.d0 + k)) / count(*)) end)
  from c
$$;
revoke execute on function public.ret(int) from public, anon, authenticated;
revoke execute on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;

-- ───────────────────────── Zamanlanmış iş ─────────────────────────
-- Her gece 00:10 TR (21:10 UTC): biten ayı kapat.
do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'kagainz-season-close';
  perform cron.schedule('kagainz-season-close', '10 21 * * *', 'select public.close_season()');
exception when others then
  raise notice 'pg_cron yok (%). Database > Extensions > pg_cron açıp bu bloğu tekrar çalıştır.', sqlerrm;
end $$;
