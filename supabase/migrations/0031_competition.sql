-- Kagainz 0031: rekabet. Sunucunun hesapladığı puan, haftalık ligler, düello. Tekrar çalıştırılabilir.
-- Puanı telefon yazamaz: istemci sadece ham kaydı (antrenman, tartı, günün özeti) gönderir,
-- puanı, sınırları ve hileye karşı kontrolleri aşağıdaki fonksiyonlar uygular.
-- Hafta ve gün Türkiye saatine göredir (pazartesi 00:00 TR yeni hafta).

create or replace function public.tr_today() returns date
language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

create or replace function public.tr_week() returns date
language sql stable as $$ select date_trunc('week', public.tr_today())::date $$;

-- Hediye Pro süresini de sayan, herhangi bir üyenin paketi (zamanlanmış işler auth.uid() olmadan çalışır).
create or replace function public.tier_of(uid uuid) returns public.tier
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case when tier = 'free' and bonus_until > now() then 'pro'::public.tier else tier end
     from public.profiles where id = uid),
    'free'::public.tier)
$$;
revoke execute on function public.tier_of(uuid) from public, anon, authenticated;

-- ───────────────────────── Kayıtlar ve puan defteri ─────────────────────────

create table if not exists public.workout_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id text not null check (length(client_id) between 1 and 64),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  sets int not null default 0,
  volume numeric not null default 0,
  points int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);
create index if not exists workout_logs_user_started on public.workout_logs (user_id, started_at desc);
alter table public.workout_logs enable row level security;
drop policy if exists "antrenman kaydını gör" on public.workout_logs;
create policy "antrenman kaydını gör" on public.workout_logs for select using (user_id = auth.uid());

-- Hareket başına en iyi tahmini 1RM: rekor (PR) kontrolü sunucudaki geçmişe göre yapılır.
create table if not exists public.exercise_bests (
  user_id uuid not null references public.profiles (id) on delete cascade,
  exercise_id text not null check (length(exercise_id) between 1 and 64),
  e1rm numeric not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, exercise_id)
);
alter table public.exercise_bests enable row level security;
drop policy if exists "rekorlarını gör" on public.exercise_bests;
create policy "rekorlarını gör" on public.exercise_bests for select using (user_id = auth.uid());

create table if not exists public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  week date not null,
  kind text not null check (kind in ('workout', 'pr', 'nutrition', 'weight', 'streak')),
  ref text not null,
  points int not null check (points between 1 and 60),
  created_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
create index if not exists points_ledger_week on public.points_ledger (week, user_id);
create index if not exists points_ledger_user_created on public.points_ledger (user_id, created_at);
alter table public.points_ledger enable row level security;
drop policy if exists "puanlarını gör" on public.points_ledger;
create policy "puanlarını gör" on public.points_ledger for select using (user_id = auth.uid());

-- ───────────────────────── Ligler ─────────────────────────
-- division: 0 Bronz, 1 Gümüş, 2 Altın, 3 Elmas. Bir lig en fazla 25 kişi.

create table if not exists public.league_status (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  division smallint not null default 0 check (division between 0 and 3),
  shield_month date
);
alter table public.league_status enable row level security;
drop policy if exists "lig durumunu gör" on public.league_status;
create policy "lig durumunu gör" on public.league_status for select using (user_id = auth.uid());

create table if not exists public.leagues (
  id bigint generated always as identity primary key,
  week date not null,
  division smallint not null check (division between 0 and 3),
  closed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists leagues_week on public.leagues (week, division) where not closed;
alter table public.leagues enable row level security;

create table if not exists public.league_members (
  league_id bigint not null references public.leagues (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  joined_at timestamptz not null default now(),
  final_rank int,
  final_points int,
  result text check (result in ('up', 'down', 'stay')),
  shield_used boolean not null default false,
  primary key (league_id, user_id),
  unique (user_id, week)
);
alter table public.league_members enable row level security;
drop policy if exists "lig üyeliğini gör" on public.league_members;
create policy "lig üyeliğini gör" on public.league_members for select using (user_id = auth.uid());

-- Haftanın ilk puanında üyeyi kendi seviyesindeki, dolmamış bir lige yerleştirir.
create or replace function public.ensure_league(uid uuid, w date) returns void
language plpgsql security definer set search_path = public as $$
declare
  dv smallint;
  lid bigint;
begin
  if exists (select 1 from league_members where user_id = uid and week = w) then return; end if;
  insert into league_status (user_id) values (uid) on conflict (user_id) do nothing;
  select division into dv from league_status where user_id = uid;
  perform pg_advisory_xact_lock(hashtext('league:' || w::text || ':' || dv::text));
  select l.id into lid from leagues l
  where l.week = w and l.division = dv and not l.closed
    and (select count(*) from league_members m where m.league_id = l.id) < 25
  order by l.id limit 1;
  if lid is null then
    insert into leagues (week, division) values (w, dv) returning id into lid;
  end if;
  insert into league_members (league_id, user_id, week) values (lid, uid, w) on conflict do nothing;
end $$;
revoke execute on function public.ensure_league(uuid, date) from public, anon, authenticated;

-- Tek puan yazma yolu. Aynı (tür, ref) iki kez yazılmaz; günde 60, haftada 300 sınırı burada.
-- 7 gün üst üste puan alan üye o hafta bir kez 10 seri puanı alır.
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
  return give;
end $$;
revoke execute on function public.award_points(uuid, text, text, int) from public, anon, authenticated;

-- ───────────────────────── İstemcinin çağırdığı kayıt fonksiyonları ─────────────────────────

-- Biten antrenman. exercises: [{ "id": "bench", "sets": [{ "kg": 80, "reps": 8 }, ...] }] (sadece biten çalışma setleri).
-- Puan: en az 15 dk ve 6 set ise 10 + set başına 1 (en fazla 25 set). Günde en fazla 2 puanlı antrenman,
-- puanlı iki antrenman arası en az 4 saat. 500 kg üstü ya da 100 tekrar üstü set sayılmaz.
-- Rekor: önceki en iyiyi geçen hareket başına 5 puan, haftada en fazla 5 rekor; %20'den büyük sıçrama sayılmaz.
create or replace function public.submit_workout(p_client_id text, p_started timestamptz, p_ended timestamptz, p_exercises jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  existing public.workout_logs;
  minutes numeric;
  n_sets int := 0;
  vol numeric := 0;
  ex jsonb;
  s jsonb;
  kg numeric;
  reps int;
  best numeric;
  prev numeric;
  qualifies boolean;
  got int := 0;
  pr_count int := 0;
  pr_week int;
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  select * into existing from workout_logs where user_id = uid and client_id = p_client_id;
  if existing.id is not null then return jsonb_build_object('points', existing.points, 'prs', 0, 'duplicate', true); end if;
  if p_started is null or p_ended is null or p_ended <= p_started
     or p_ended > now() + interval '5 minutes' or p_ended < now() - interval '36 hours' then
    raise exception 'Antrenman zamanı geçersiz.' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_exercises) <> 'array' or jsonb_array_length(p_exercises) > 40 then
    raise exception 'Antrenman verisi geçersiz.' using errcode = 'P0001';
  end if;
  minutes := extract(epoch from (least(p_ended, p_started + interval '5 hours') - p_started)) / 60;

  for ex in select * from jsonb_array_elements(p_exercises) loop
    if jsonb_typeof(ex->'sets') <> 'array' then continue; end if;
    for s in select * from jsonb_array_elements(ex->'sets') loop
      kg := case when jsonb_typeof(s->'kg') = 'number' then (s->>'kg')::numeric else 0 end;
      reps := case when jsonb_typeof(s->'reps') = 'number' then floor((s->>'reps')::numeric)::int else 0 end;
      if kg < 0 or kg > 500 or reps < 1 or reps > 100 then continue; end if;
      n_sets := n_sets + 1;
      vol := vol + kg * reps;
    end loop;
  end loop;

  qualifies := minutes >= 15 and n_sets >= 6
    and (select count(*) from workout_logs where user_id = uid and points > 0
         and (started_at at time zone 'Europe/Istanbul')::date = (p_started at time zone 'Europe/Istanbul')::date) < 2
    and not exists (select 1 from workout_logs where user_id = uid and points > 0
                    and started_at > p_started - interval '4 hours' and started_at < p_started + interval '4 hours');

  if qualifies then
    got := award_points(uid, 'workout', p_client_id, 10 + least(n_sets, 25));
  end if;
  insert into workout_logs (user_id, client_id, started_at, ended_at, sets, volume, points)
  values (uid, p_client_id, p_started, p_ended, n_sets, vol, got);

  -- Rekorlar: ilk kayıt sadece başlangıç noktasıdır, puan vermez.
  for ex in select * from jsonb_array_elements(p_exercises) loop
    if jsonb_typeof(ex->'sets') <> 'array' or coalesce(length(ex->>'id'), 0) not between 1 and 64 then continue; end if;
    select max(case when (x->>'reps')::numeric = 1 then (x->>'kg')::numeric
                    else (x->>'kg')::numeric * (1 + (x->>'reps')::numeric / 30) end)
      into best
    from jsonb_array_elements(ex->'sets') x
    where jsonb_typeof(x->'kg') = 'number' and jsonb_typeof(x->'reps') = 'number'
      and (x->>'kg')::numeric between 1 and 500 and (x->>'reps')::numeric between 1 and 100;
    if best is null then continue; end if;
    select e1rm into prev from exercise_bests where user_id = uid and exercise_id = ex->>'id';
    if prev is not null and best > prev and best <= prev * 1.2 and qualifies then
      select count(*) into pr_week from points_ledger where user_id = uid and kind = 'pr' and week = tr_week();
      if pr_week < 5 and award_points(uid, 'pr', p_client_id || ':' || (ex->>'id'), 5) > 0 then
        got := got + 5;
        pr_count := pr_count + 1;
      end if;
    end if;
    insert into exercise_bests (user_id, exercise_id, e1rm) values (uid, ex->>'id', best)
    on conflict (user_id, exercise_id) do update set e1rm = greatest(exercise_bests.e1rm, excluded.e1rm), updated_at = now();
  end loop;

  return jsonb_build_object('points', got, 'prs', pr_count, 'qualified', qualifies);
end $$;
revoke execute on function public.submit_workout(text, timestamptz, timestamptz, jsonb) from public, anon;
grant execute on function public.submit_workout(text, timestamptz, timestamptz, jsonb) to authenticated;

-- Tartı: günde 1 puan, haftada en fazla 3.
create or replace function public.submit_weight(p_kg numeric) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  if p_kg is null or p_kg < 25 or p_kg > 350 then return 0; end if;
  if (select count(*) from points_ledger where user_id = uid and kind = 'weight' and week = tr_week()) >= 3 then return 0; end if;
  return award_points(uid, 'weight', tr_today()::text, 1);
end $$;
revoke execute on function public.submit_weight(numeric) from public, anon;
grant execute on function public.submit_weight(numeric) to authenticated;

-- Beslenme günü: en az 3 öğün ve kalori hedefin %80-120'si ise günde bir kez 5 puan.
-- Öğün ve kalori telefondaki günlükten gelir; sınırlar sunucuda: günde en fazla 5 puan.
create or replace function public.submit_nutrition(p_meals int, p_kcal int, p_target int) returns int
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  if p_meals is null or p_meals < 3 or p_target is null or p_target < 1000 or p_target > 6000 then return 0; end if;
  if p_kcal < p_target * 0.8 or p_kcal > p_target * 1.2 then return 0; end if;
  return award_points(uid, 'nutrition', tr_today()::text, 5);
end $$;
revoke execute on function public.submit_nutrition(int, int, int) from public, anon;
grant execute on function public.submit_nutrition(int, int, int) to authenticated;

-- Bu haftanın puanı ve türlere göre dağılımı.
create or replace function public.my_week_points()
returns table (kind text, points int)
language sql stable security definer set search_path = public as $$
  select kind, sum(points)::int from points_ledger
  where user_id = auth.uid() and week = tr_week()
  group by kind
$$;
revoke execute on function public.my_week_points() from public, anon;
grant execute on function public.my_week_points() to authenticated;

-- ───────────────────────── Lig ekranı ─────────────────────────

-- Bu haftaki ligin tablosu (üye henüz lige girmediyse boş döner).
create or replace function public.my_league()
returns table (rank bigint, user_id uuid, username text, avatar_url text, tier public.tier, points int, is_me boolean,
               division smallint, size bigint, week date)
language sql stable security definer set search_path = public as $$
  with me as (
    select m.league_id from league_members m where m.user_id = auth.uid() and m.week = tr_week()
  ),
  pts as (
    select m.user_id, m.joined_at, m.week,
      coalesce((select sum(p.points) from points_ledger p where p.user_id = m.user_id and p.week = m.week), 0)::int as points
    from league_members m where m.league_id = (select league_id from me)
  )
  select row_number() over (order by s.points desc, s.joined_at), s.user_id, pr.username, pr.avatar_url, pr.tier, s.points,
         s.user_id = auth.uid(), l.division, count(*) over (), s.week
  from pts s
  join profiles pr on pr.id = s.user_id
  join leagues l on l.id = (select league_id from me)
  order by 1
$$;
revoke execute on function public.my_league() from public, anon;
grant execute on function public.my_league() to authenticated;

-- Son kapanan haftanın sonucu.
create or replace function public.my_league_result()
returns table (week date, division smallint, new_division smallint, final_rank int, final_points int, result text,
               shield_used boolean, size bigint)
language sql stable security definer set search_path = public as $$
  select m.week, l.division, s.division, m.final_rank, m.final_points, m.result, m.shield_used,
         (select count(*) from league_members x where x.league_id = m.league_id)
  from league_members m
  join leagues l on l.id = m.league_id
  left join league_status s on s.user_id = m.user_id
  where m.user_id = auth.uid() and m.result is not null
  order by m.week desc limit 1
$$;
revoke execute on function public.my_league_result() from public, anon;
grant execute on function public.my_league_result() to authenticated;

-- Bölge kuralı (lib/league.ts zoneFor ile aynı): ilk 5 ve puanı > 0 ise yükselir (Elmas hariç);
-- Bronz dışında, puanı 0 olan ya da 10+ kişilik ligde son 5'te olan düşer.
create or replace function public.league_zone(rnk int, n int, pts int, dv int) returns text
language sql immutable as $$
  select case
    when dv < 3 and rnk <= 5 and pts > 0 then 'up'
    when dv > 0 and (pts = 0 or (n >= 10 and rnk > n - 5)) then 'down'
    else 'stay' end
$$;

-- Haftayı kapatır: sıra, sonuç, kalkan (Plus/Max ayda 1 düşüşü engeller), yeni seviye, bildirim.
-- Zamanlanmış iş pazartesi 00:01 TR'de çağırır; kapanmamış geçmiş haftaların hepsini kapatır.
create or replace function public.close_week() returns int
language plpgsql security definer set search_path = public as $$
declare
  l record;
  m record;
  res text;
  shield boolean;
  month_start date := date_trunc('month', tr_today())::date;
  names text[] := array['Bronz', 'Gümüş', 'Altın', 'Elmas'];
  closed_count int := 0;
begin
  for l in select * from leagues where week < tr_week() and not closed order by id for update loop
    for m in
      select x.user_id, x.points, x.rnk, count(*) over () as n from (
        select lm.user_id,
          coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0)::int as points,
          row_number() over (order by coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0) desc, lm.joined_at)::int as rnk
        from league_members lm where lm.league_id = l.id
      ) x
    loop
      res := league_zone(m.rnk, m.n::int, m.points, l.division);
      shield := false;
      if res = 'down' and tier_of(m.user_id) in ('plus', 'max')
         and coalesce((select shield_month from league_status where user_id = m.user_id), '1900-01-01') < month_start then
        res := 'stay';
        shield := true;
        update league_status set shield_month = month_start where user_id = m.user_id;
      end if;
      update league_members set final_rank = m.rnk, final_points = m.points, result = res, shield_used = shield
      where league_id = l.id and user_id = m.user_id;
      update league_status
      set division = l.division + case res when 'up' then 1 when 'down' then -1 else 0 end
      where user_id = m.user_id;
      insert into notifications (user_id, title, body, data) values (
        m.user_id,
        case res when 'up' then 'Yükseldin!' when 'down' then 'Lig sonucu' else 'Lig sonucu' end,
        case
          when res = 'up' then format('%s. oldun, %s ligine yükseldin.', m.rnk, names[l.division + 2])
          when res = 'down' then format('%s. oldun, %s ligine düştün. Bu hafta geri al.', m.rnk, names[l.division])
          when shield then format('%s. oldun. Lig kalkanın seni düşmekten korudu.', m.rnk)
          else format('%s. oldun, %s liginde kaldın.', m.rnk, names[l.division + 1])
        end,
        jsonb_build_object('route', '/league')
      );
    end loop;
    update leagues set closed = true where id = l.id;
    closed_count := closed_count + 1;
  end loop;
  return closed_count;
end $$;
revoke execute on function public.close_week() from public, anon, authenticated;

-- Pazar akşamı: yükselme ve düşme bölgesindekilere bildirim.
create or replace function public.warn_league_zones() returns int
language plpgsql security definer set search_path = public as $$
declare
  m record;
  sent int := 0;
begin
  for m in
    select x.*, league_zone(x.rnk, x.n::int, x.points, x.division) as zone from (
      select lm.user_id, l.division,
        coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0)::int as points,
        row_number() over (partition by l.id order by coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0) desc, lm.joined_at)::int as rnk,
        count(*) over (partition by l.id) as n
      from league_members lm join leagues l on l.id = lm.league_id
      where l.week = tr_week() and not l.closed
    ) x
  loop
    if m.zone = 'stay' then continue; end if;
    insert into notifications (user_id, title, body, data) values (
      m.user_id,
      case m.zone when 'up' then 'Yükselme bölgesindesin' else 'Düşme bölgesindesin' end,
      case m.zone when 'up' then format('%s. sıradasın. Lig bu gece yarısı kapanıyor, yerini koru.', m.rnk)
                  else format('%s. sıradasın. Lig bu gece yarısı kapanıyor, bir antrenman seni kurtarabilir.', m.rnk) end,
      jsonb_build_object('route', '/league')
    );
    sent := sent + 1;
  end loop;
  return sent;
end $$;
revoke execute on function public.warn_league_zones() from public, anon, authenticated;

-- ───────────────────────── Düello ─────────────────────────
-- Davet linkiyle 7 günlük birebir puan yarışı. Ücretsiz üye haftada 1 düello başlatır, Pro ve üstü sınırsız.

create table if not exists public.duels (
  id bigint generated always as identity primary key,
  code text not null unique default substr(md5(gen_random_uuid()::text), 1, 8),
  challenger uuid not null references public.profiles (id) on delete cascade,
  opponent uuid references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  starts_at timestamptz,
  ends_at timestamptz,
  check (opponent is null or opponent <> challenger)
);
create index if not exists duels_challenger on public.duels (challenger, created_at desc);
create index if not exists duels_opponent on public.duels (opponent);
alter table public.duels enable row level security;
drop policy if exists "düellolarını gör" on public.duels;
create policy "düellolarını gör" on public.duels for select using (challenger = auth.uid() or opponent = auth.uid());

create or replace function public.create_duel() returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  week_start timestamptz := tr_week()::timestamp at time zone 'Europe/Istanbul';
  c text;
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  if (select count(*) from duels where challenger = uid and opponent is null and created_at > now() - interval '7 days') >= 5 then
    raise exception 'Kabul edilmemiş 5 davetin var. Önce onları paylaş.' using errcode = 'P0001';
  end if;
  if tier_of(uid) = 'free' and not is_coach()
     and exists (select 1 from duels where challenger = uid and created_at >= week_start) then
    raise exception 'Ücretsiz üyelikte haftada 1 düello başlatabilirsin. Sınırsız düello Pro ile.' using errcode = 'P0001';
  end if;
  insert into duels (challenger) values (uid) returning code into c;
  return c;
end $$;
revoke execute on function public.create_duel() from public, anon;
grant execute on function public.create_duel() to authenticated;

-- Davet linkini açan kişiye düelloyu kimin başlattığını gösterir.
create or replace function public.duel_invite(p_code text)
returns table (username text, avatar_url text, open boolean, mine boolean)
language sql stable security definer set search_path = public as $$
  select p.username, p.avatar_url, d.opponent is null and d.created_at > now() - interval '7 days', d.challenger = auth.uid()
  from duels d join profiles p on p.id = d.challenger
  where d.code = p_code
$$;
revoke execute on function public.duel_invite(text) from public, anon;
grant execute on function public.duel_invite(text) to authenticated;

create or replace function public.accept_duel(p_code text) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  d public.duels;
  me_name text;
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  select * into d from duels where code = p_code for update;
  if d.id is null then raise exception 'Düello bulunamadı.' using errcode = 'P0001'; end if;
  if d.challenger = uid then raise exception 'Kendi düellonu kabul edemezsin.' using errcode = 'P0001'; end if;
  if d.opponent is not null then raise exception 'Bu düello başka biriyle başladı.' using errcode = 'P0001'; end if;
  if d.created_at < now() - interval '7 days' then raise exception 'Bu davetin süresi doldu.' using errcode = 'P0001'; end if;
  update duels set opponent = uid, starts_at = now(), ends_at = now() + interval '7 days' where id = d.id;
  select coalesce(username, 'Bir üye') into me_name from profiles where id = uid;
  insert into notifications (user_id, title, body, data)
  values (d.challenger, 'Düello başladı', format('@%s davetini kabul etti. 7 gün, en çok puan alan kazanır.', me_name),
          jsonb_build_object('route', '/duel'));
  return d.id;
end $$;
revoke execute on function public.accept_duel(text) from public, anon;
grant execute on function public.accept_duel(text) to authenticated;

-- Düellolarım: puan, düello süresince kazanılan sunucu puanıdır.
create or replace function public.my_duels()
returns table (id bigint, code text, created_at timestamptz, starts_at timestamptz, ends_at timestamptz,
               them_username text, them_avatar text, my_points int, their_points int)
language sql stable security definer set search_path = public as $$
  select d.id, d.code, d.created_at, d.starts_at, d.ends_at, p.username, p.avatar_url,
    coalesce((select sum(x.points) from points_ledger x where x.user_id = auth.uid()
              and x.created_at >= d.starts_at and x.created_at < d.ends_at), 0)::int,
    coalesce((select sum(x.points) from points_ledger x where x.user_id = o.uid
              and x.created_at >= d.starts_at and x.created_at < d.ends_at), 0)::int
  from duels d
  cross join lateral (select case when d.challenger = auth.uid() then d.opponent else d.challenger end as uid) o
  left join profiles p on p.id = o.uid
  where (d.challenger = auth.uid() or d.opponent = auth.uid())
    and (d.opponent is not null or d.created_at > now() - interval '7 days')
  order by coalesce(d.starts_at, d.created_at) desc
  limit 30
$$;
revoke execute on function public.my_duels() from public, anon;
grant execute on function public.my_duels() to authenticated;

-- ───────────────────────── Sıralama: "Bu hafta" artık sunucu puanı ─────────────────────────
drop function if exists public.leaderboard_top(text, boolean);
create or replace function public.leaderboard_top(board text, only_following boolean default false)
returns table (rank bigint, user_id uuid, username text, avatar_url text, tier public.tier, value int, is_me boolean)
language sql stable security definer set search_path = public as $$
  with scores as (
    select l.user_id, l.streak as value
    from public.leaderboard l
    where board = 'streak' and l.visible and l.streak > 0 and l.updated_at > now() - interval '2 days'
    union all
    select p.user_id, sum(p.points)::int
    from public.points_ledger p
    left join public.leaderboard l on l.user_id = p.user_id
    where board = 'week' and p.week = public.tr_week() and coalesce(l.visible, true)
    group by p.user_id
    union all
    select c.user_id, count(*)::int
    from public.challenge_completions c
    left join public.leaderboard l on l.user_id = c.user_id
    where board = 'challenge' and coalesce(l.visible, true)
    group by c.user_id
  ),
  ranked as (
    select rank() over (order by s.value desc) as rank, s.user_id, p.username, p.avatar_url, p.tier, s.value
    from scores s join public.profiles p on p.id = s.user_id
    where p.username is not null
      and (not only_following or s.user_id = auth.uid()
           or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = s.user_id))
  )
  select r.rank, r.user_id, r.username, r.avatar_url, r.tier, r.value, r.user_id = auth.uid()
  from ranked r
  where r.rank <= 50 or r.user_id = auth.uid()
  order by r.rank, r.username
$$;
revoke execute on function public.leaderboard_top(text, boolean) from anon, public;
grant execute on function public.leaderboard_top(text, boolean) to authenticated;

-- ───────────────────────── Zamanlanmış işler (pg_cron) ─────────────────────────
-- Pazartesi 00:01 TR = pazar 21:01 UTC: haftayı kapat. Pazar 18:00 TR = 15:00 UTC: bölge uyarısı.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule(jobid) from cron.job where jobname in ('kagainz-week-close', 'kagainz-week-warn');
  perform cron.schedule('kagainz-week-close', '1 21 * * 0', 'select public.close_week()');
  perform cron.schedule('kagainz-week-warn', '0 15 * * 0', 'select public.warn_league_zones()');
exception when others then
  raise notice 'pg_cron kurulamadı (%). Database > Extensions > pg_cron açıp bu bloğu tekrar çalıştır.', sqlerrm;
end $$;
