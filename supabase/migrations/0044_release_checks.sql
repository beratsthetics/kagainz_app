-- Yayın öncesi düzeltmeler (tekrar çalıştırılabilir).
-- 1. İnternetsiz yapılan antrenman 72 saate kadar puan alabilir (önceden 36 saat; hafta sonu internetsiz kalan kaybetmesin).
-- 2. Koç paneli > Yayın kontrolü: SQL'ler, zamanlanmış görevler (pg_cron) ve bildirim tetikleyicisi kurulu mu?

-- ─────────────── 1. Antrenman gönderme süresi ───────────────

-- 0043'teki fonksiyonun aynısı; tek fark 36 saat yerine 72 saat.
create or replace function public.submit_workout(p_client_id text, p_started timestamptz, p_ended timestamptz, p_exercises jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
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
  suspicious boolean;
  got int := 0;
  pr_count int := 0;
  pr_week int;
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  select * into existing from workout_logs where user_id = uid and client_id = p_client_id;
  if existing.id is not null then return jsonb_build_object('points', existing.points, 'prs', 0, 'duplicate', true); end if;
  if p_started is null or p_ended is null or p_ended <= p_started
     or p_ended > now() + interval '5 minutes' or p_ended < now() - interval '72 hours' then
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

  suspicious := n_sets > 0 and (minutes * 60 / n_sets < 40 or vol / greatest(minutes, 1) > 1500);
  qualifies := not suspicious and minutes >= 15 and n_sets >= 6
    and (select count(*) from workout_logs where user_id = uid and points > 0
         and (started_at at time zone 'Europe/Istanbul')::date = (p_started at time zone 'Europe/Istanbul')::date) < 2
    and not exists (select 1 from workout_logs where user_id = uid and points > 0
                    and started_at > p_started - interval '4 hours' and started_at < p_started + interval '4 hours');

  if qualifies then
    got := award_points(uid, 'workout', p_client_id, 10 + least(n_sets, 25));
  end if;
  insert into workout_logs (user_id, client_id, started_at, ended_at, sets, volume, points, flagged)
  values (uid, p_client_id, p_started, p_ended, n_sets, vol, got, suspicious);

  -- Sıralamadaki haftalık antrenman sayısı sunucudaki kayıtlara göre güncellenir (koruyucu tetikleyici sınırlar, XP'yi tetikleyici verir).
  update leaderboard set week_workouts = 21, streak = streak where user_id = uid;

  -- Rekorlar: ilk kayıt sadece başlangıç noktasıdır, puan vermez. Şüpheli antrenman rekor yazmaz.
  if not suspicious then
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
  end if;

  return jsonb_build_object('points', got, 'prs', pr_count, 'qualified', qualifies, 'flagged', suspicious);
end $$;

-- ─────────────── 2. Yayın kontrolü ───────────────

-- Koça kurulumun eksik parçalarını gösterir. Tablo ya da şema yoksa hata vermez, "yok" der.
create or replace function public.setup_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  has_cron boolean := exists (select 1 from pg_extension where extname = 'pg_cron');
  jobs text[] := '{}';
  hook boolean;
begin
  if not is_coach() then raise exception 'Sadece koçlar.' using errcode = 'P0001'; end if;
  if has_cron then
    begin
      execute 'select coalesce(array_agg(jobname::text), ''{}'') from cron.job where jobname like ''kagainz-%''' into jobs;
    exception when others then jobs := '{}';
    end;
  end if;
  -- Supabase > Database > Webhooks ile kurulan tetikleyici supabase_functions şemasındaki bir fonksiyonu çağırır.
  select exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_proc p on p.oid = t.tgfoid
    join pg_namespace pn on pn.oid = p.pronamespace
    where n.nspname = 'public' and c.relname = 'notifications' and not t.tgisinternal
      and (pn.nspname in ('supabase_functions', 'net') or p.proname like '%http%')
  ) into hook;
  return jsonb_build_object(
    'sql_0039', to_regprocedure('public.athlete_stats(uuid)') is not null,
    'sql_0041', to_regclass('public.blocked_words') is not null,
    -- 0042, 0038'deki fonksiyonu yalnız Max'a açacak şekilde değiştirdi.
    'sql_0042', coalesce((select pg_get_functiondef(p.oid) not like '%''plus''%'
                          from pg_proc p where p.oid = to_regprocedure('public.can_add_checkin()')), false),
    'sql_0043', to_regprocedure('public.season_flags(date)') is not null,
    'cron', has_cron,
    'cron_jobs', to_jsonb(jobs),
    'push_hook', hook,
    'push_tokens', (select count(*) from push_tokens)
  );
end $$;

revoke execute on function public.setup_status() from public, anon;
grant execute on function public.setup_status() to authenticated;
