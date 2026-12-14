-- Kagainz 0043: güvenlik taramasındaki bulguların sunucu tarafı düzeltmeleri.
-- 0042'den sonra çalıştır. Tekrar çalıştırılabilir. Eski uygulama sürümleri çalışmaya devam eder.
--   1. XP ve sıralama hilesi: haftalık antrenman sayısı sunucuya gönderilen antrenmanlarla sınırlanır, seri günde bir kez
--      artar ve hesabın yaşını geçemez, haftalık görev haftada bir kez ve sadece bu haftanınki yazılabilir.
--   2. Sahte antrenman: insan temposuna sığmayan antrenmanlar işaretlenir, puan ve rekor vermez; koç panelde görür.
--   5. Profil listesi: profiller sadece giriş yapmış üyelere görünür.
--   6. Mesaj gizleme: koç ve moderatör mesajları otomatik gizlenmez; şikayetin sayılması için hesap en az 3 günlük olmalı.
--   7. Küfür filtresi: Kiril harf, tam genişlik harf, ikiye bölünmüş kelime ve büyük harfle yazılan ı'lı kelimeler yakalanır.
--   8. Sohbet dosyaları: sadece yazabildiğin odaya ve günde en fazla 100 dosya yüklenebilir.

-- ─────────────── 1. Sıralama satırı ───────────────

alter table public.leaderboard add column if not exists streak_day date;
alter table public.workout_logs add column if not exists flagged boolean not null default false;

-- Haftanın sayılan antrenmanları: işaretlenmemiş, en az 15 dakika ve 6 setlik kayıtlar, günde en fazla 3.
create or replace function public.server_week_workouts(p_user uuid, p_from date) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(n), 0)::int from (
    select least(3, count(*)) as n from public.workout_logs w
    where w.user_id = p_user and not w.flagged and w.sets >= 6
      and w.ended_at - w.started_at >= interval '15 minutes'
      and (w.started_at at time zone 'Europe/Istanbul')::date >= p_from
    group by (w.started_at at time zone 'Europe/Istanbul')::date
  ) d
$$;
revoke execute on function public.server_week_workouts(uuid, date) from public, anon, authenticated;

-- Hafta her zaman sunucunun haftasıdır (sıralama sorgusuyla aynı). Antrenman sayısı sunucuya gönderilmiş
-- antrenmanları geçemez ve hafta içinde düşürülüp tekrar artırılamaz. Seri günde en fazla bir kez artar,
-- yeni satırın serisi hesabın kaç günlük olduğunu geçemez.
create or replace function public.leaderboard_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  age_days int;
begin
  new.updated_at := now();
  new.week_start := (date_trunc('week', now()))::date;
  new.week_workouts := least(new.week_workouts, public.server_week_workouts(new.user_id, new.week_start), 21);
  if tg_op = 'INSERT' then
    select greatest(1, public.tr_today() - (p.created_at at time zone 'Europe/Istanbul')::date + 1) into age_days
    from public.profiles p where p.id = new.user_id;
    new.streak := least(new.streak, coalesce(age_days, 1), 400);
    new.streak_day := case when new.streak > 0 then public.tr_today() end;
    return new;
  end if;
  if old.week_start = new.week_start then
    new.week_workouts := greatest(old.week_workouts, new.week_workouts);
  end if;
  if new.streak > old.streak then
    if old.streak_day is not null and old.streak_day >= public.tr_today() then
      new.streak := old.streak;
    else
      new.streak := least(new.streak, old.streak + greatest(1, public.tr_today() - coalesce(old.streak_day, old.updated_at::date)));
      new.streak_day := public.tr_today();
    end if;
  else
    new.streak_day := old.streak_day;
  end if;
  return new;
end $$;

-- ─────────────── 1. Haftalık görev ───────────────

-- Anahtar "<görev>:<yıl>-W<hafta>" biçiminde ve bu haftanın (İstanbul saatine göre bir gün tolerans) olmalı.
-- Aynı haftadan ikinci bir görev yazılamaz.
create or replace function public.challenge_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  wk text := split_part(new.challenge_key, ':', 2);
begin
  if new.challenge_key !~ '^[a-z0-9_-]{1,40}:[0-9]{4}-W[0-9]{2}$'
     or wk not in (to_char(public.tr_today() - 1, 'IYYY-"W"IW'), to_char(public.tr_today(), 'IYYY-"W"IW'),
                   to_char(public.tr_today() + 1, 'IYYY-"W"IW')) then
    raise exception 'Bu görev şu an tamamlanamaz.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.challenge_completions c
             where c.user_id = new.user_id and split_part(c.challenge_key, ':', 2) = wk
               and c.challenge_key <> new.challenge_key) then
    raise exception 'Bu haftanın görevini zaten tamamladın.' using errcode = 'P0001';
  end if;
  new.created_at := now();
  return new;
end $$;
drop trigger if exists challenge_guard on public.challenge_completions;
create trigger challenge_guard before insert on public.challenge_completions
  for each row execute function public.challenge_guard();

-- ─────────────── 2. Sahte antrenman ───────────────

-- 0031'deki fonksiyonun aynısı; ek olarak insan temposuna sığmayan antrenman (set başına 40 saniyeden az
-- ya da dakikada 1500 kg'dan fazla hacim) işaretlenir, puan ve rekor vermez. Antrenman sayısı sıralamaya yazılır.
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

-- Koç paneli: sezon kazananlarının o ayki şüpheli ve toplam antrenman sayısı.
create or replace function public.season_flags(p_season date)
returns table (user_id uuid, flagged int, workouts int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_coach() then raise exception 'Sadece koçlar.' using errcode = 'P0001'; end if;
  return query
    select w.user_id, (count(*) filter (where w.flagged))::int, count(*)::int
    from workout_logs w
    where w.user_id in (select r.user_id from season_results r where r.season = p_season)
      and (w.started_at at time zone 'Europe/Istanbul')::date >= p_season
      and (w.started_at at time zone 'Europe/Istanbul')::date < (p_season + interval '1 month')::date
    group by w.user_id;
end $$;
revoke execute on function public.season_flags(date) from public, anon;
grant execute on function public.season_flags(date) to authenticated;

-- ─────────────── 5. Profiller ───────────────

drop policy if exists "profiller herkese açık" on public.profiles;
drop policy if exists "profiller üyelere açık" on public.profiles;
create policy "profiller üyelere açık" on public.profiles for select to authenticated using (true);

-- ─────────────── 6. Şikayetle otomatik gizleme ───────────────

create or replace function public.auto_hide_reported() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.message_id is not null
     and not exists (select 1 from public.messages m join public.profiles p on p.id = m.user_id
                     where m.id = new.message_id and p.role in ('coach', 'moderator'))
     and (select count(distinct r.reporter_id) from public.reports r
          join public.profiles p on p.id = r.reporter_id
          where r.message_id = new.message_id and r.status = 'open'
            and p.username is not null and p.created_at < now() - interval '3 days') >= 3 then
    update public.messages set hidden = true where id = new.message_id;
  end if;
  return new;
end $$;

-- ─────────────── 7. Küfür filtresi ───────────────

-- Önce Unicode düzleştirme (tam genişlik harfler normale döner), sonra Türkçe ve Kiril benzeri harfler Latin'e çevrilir.
create or replace function public.profanity_flatten(t text) returns text
language sql immutable as $$
  select lower(translate(normalize(t, NFKC), 'çğöşüâîûÇĞÖŞÜÂÎÛİI013457@$!аеорсхукмтвнАЕОРСХУКМТВНіІѕЅ', 'cgosuaiucgosuaiuiioieastasiaeopcxykmtbhaeopcxykmtbhiiss'))
$$;

-- Ek olarak: bitişik iki parça birleşince küfür oluyorsa ("sik tir") ve büyük I ile yazılmış ı'lı kelimeler ("AMINA").
create or replace function public.has_profanity(body text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  raw text;
  clean text;
  buf text := '';
  toks text[] := '{}';
  masks boolean[] := '{}';
  i int;
  tok text;
  dl text;
  col text;
  sk text;
  joined text;
begin
  if body is null or body = '' then return false; end if;
  foreach raw in array regexp_split_to_array(public.profanity_flatten(body), '\s+') loop
    clean := regexp_replace(raw, '[^a-zı]', '', 'g');
    continue when clean = '';
    if char_length(clean) = 1 then
      buf := buf || clean;
      continue;
    end if;
    if char_length(buf) >= 2 then
      toks := toks || buf;
      masks := masks || false;
    end if;
    buf := '';
    toks := toks || clean;
    masks := masks || (raw ~ '[a-zı][*._#+?-]+[a-zı]');
  end loop;
  if char_length(buf) >= 2 then
    toks := toks || buf;
    masks := masks || false;
  end if;

  for i in 1 .. coalesce(array_length(toks, 1), 0) loop
    tok := toks[i];
    dl := replace(tok, 'i', 'ı');
    col := regexp_replace(tok, '(.)\1+', '\1', 'g');
    sk := regexp_replace(tok, '[aeiouı]', '', 'g');
    if exists (
      select 1 from public.blocked_words b
      where (b.whole and (tok = b.word or col = b.word))
         or (not b.whole and (starts_with(tok, b.word) or starts_with(col, b.word)))
         or (b.word ~ 'ı' and ((b.whole and dl = b.word) or (not b.whole and starts_with(dl, b.word))))
         or (masks[i] and char_length(b.skel) >= 3
             and ((b.whole and sk = b.skel) or (not b.whole and starts_with(sk, b.skel))))
    ) then
      return true;
    end if;
    if i < array_length(toks, 1) then
      joined := tok || toks[i + 1];
      if exists (
        select 1 from public.blocked_words b
        where char_length(b.word) >= 4 and char_length(tok) < char_length(b.word)
          and ((b.whole and joined = b.word) or (not b.whole and starts_with(joined, b.word)))
      ) then
        return true;
      end if;
    end if;
  end loop;
  return false;
end $$;

-- ─────────────── 8. Sohbet dosyaları ───────────────

-- Üyenin son 24 saatte sohbete yüklediği dosya sayısı.
create or replace function public.chat_uploads_today() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = 'chat' and (storage.foldername(o.name))[2] = auth.uid()::text
    and o.created_at > now() - interval '1 day'
$$;
revoke execute on function public.chat_uploads_today() from public, anon;
grant execute on function public.chat_uploads_today() to authenticated;

drop policy if exists "chat fotoğrafı yükle" on storage.objects;
create policy "chat fotoğrafı yükle" on storage.objects for insert with check (
  bucket_id = 'chat'
  and (storage.foldername(name))[2] = auth.uid()::text
  and public.can_post()
  and public.can_read_room((storage.foldername(name))[1])
  and public.can_write_room((storage.foldername(name))[1])
  and public.chat_uploads_today() < 100
  and case
    when name ~* '\.(m4a|webm|aac)$' then public.can_use_feature('voice')
    when name ~* '\.gif$' then public.can_use_feature('gif')
    else public.can_use_feature('photo')
  end
);
