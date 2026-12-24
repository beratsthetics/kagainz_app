-- Kagainz 0063: fotoğraf taraması, ban ve itiraz, küfürde susturma, kullanıcı adında küfür engeli.
-- 0062'den sonra çalıştır. Tekrar çalıştırılabilir.
--
-- Fotoğraf taraması kapalı başlar. `moderate` fonksiyonunu yükleyip OPENAI_API_KEY'i girdikten sonra aç:
--   update public.moderation_settings set photo_scan = true;
-- Açıkken sohbet fotoğrafı ve profil fotoğrafı taramadan geçene kadar başkasına görünmez.

create table if not exists public.moderation_settings (
  id boolean primary key default true check (id),
  photo_scan boolean not null default false
);
insert into public.moderation_settings (id) values (true) on conflict do nothing;
alter table public.moderation_settings enable row level security;

create or replace function public.photo_scan_on() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select photo_scan from public.moderation_settings), false)
$$;

alter table public.profiles add column if not exists banned_at timestamptz;

create table if not exists public.moderation_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('photo_ban', 'profanity', 'mute')),
  score real,
  appeal text check (appeal is null or char_length(appeal) <= 500),
  appealed_at timestamptz,
  undone_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists moderation_events_user on public.moderation_events (user_id, kind, created_at desc);
alter table public.moderation_events enable row level security; -- yalnız aşağıdaki fonksiyonlarla okunur ve yazılır

create or replace function public.notify_coaches(p_title text, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, title, body, data)
  select id, p_title, p_body, jsonb_build_object('route', '/coach') from public.profiles where role = 'coach'
$$;
revoke execute on function public.notify_coaches(text, text) from public, anon, authenticated;

-- ─────────────── Banlı üye hiçbir şey yazamaz ───────────────

create or replace function public.can_post() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.username is not null
      and p.banned_at is null
      and (p.muted_until is null or p.muted_until < now())
  )
$$;

create or replace function public.is_banned() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and banned_at is not null)
$$;

create or replace function public.block_banned() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_banned() then raise exception 'Hesabın kapatıldı.' using errcode = 'P0001'; end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['follows', 'kudos', 'duels', 'reports', 'coach_messages', 'message_reactions', 'form_checks', 'checkins'] loop
    execute format('drop trigger if exists block_banned on public.%I', t);
    execute format('create trigger block_banned before insert on public.%I for each row execute function public.block_banned()', t);
  end loop;
end $$;

-- ─────────────── Sohbet fotoğrafı: taranana kadar gizli ───────────────

-- scan: null = taranmadı (metin ya da tarama kapalı), pending, ok, review (emin değil, gizli kalır), blocked.
alter table public.messages add column if not exists scan text;

create or replace function public.hold_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.scan := null;
  if new.image_path is not null and public.photo_scan_on() and not public.is_staff() then
    new.hidden := true;
    new.scan := 'pending';
  end if;
  return new;
end $$;
drop trigger if exists hold_photo on public.messages;
create trigger hold_photo before insert on public.messages for each row execute function public.hold_photo();

-- Taranan dosya silinip aynı adla başka fotoğraf yüklenemesin.
create or replace function public.file_in_use(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_bucket
    when 'chat' then exists (select 1 from public.messages where image_path = p_name)
    else exists (select 1 from public.profiles where avatar_url = p_name)
  end
$$;

drop policy if exists "kullanılan dosyanın üstüne yazılmaz" on storage.objects;
create policy "kullanılan dosyanın üstüne yazılmaz" on storage.objects as restrictive for insert to authenticated
with check (bucket_id not in ('chat', 'avatars') or not public.file_in_use(bucket_id, name));
drop policy if exists "banlı dosya yükleyemez" on storage.objects;
create policy "banlı dosya yükleyemez" on storage.objects as restrictive for insert to authenticated
with check (not public.is_banned());

-- 0037'deki yazma kuralı; tek fark: taramayı bekleyen fotoğraf gizli yazılabilir.
drop policy if exists "doğrulanmış kullanıcı yazar" on public.messages;
create policy "doğrulanmış kullanıcı yazar" on public.messages for insert with check (
  auth.uid() = user_id
  and public.can_post()
  and public.can_read_room(room_id)
  and public.can_write_room(room_id)
  and not pinned
  and (not hidden or scan = 'pending')
  and (image_path is null or (public.can_use_feature('photo') and image_path like room_id || '/' || auth.uid()::text || '/%'))
  and (audio_path is null or (public.can_use_feature('voice') and audio_path like room_id || '/' || auth.uid()::text || '/%'))
  and ((reply_to is null and not public.has_mention(body)) or public.can_use_feature('reply'))
  and (reply_to is null or exists (select 1 from public.messages r where r.id = messages.reply_to and r.room_id = messages.room_id))
  and (meta is null or not (meta ? 'gif' or meta ? 'sticker') or public.can_use_feature('gif'))
  and (meta is null or pg_column_size(meta) <= 8192)
);

-- Profil fotoğrafı tarama açıkken yalnız `moderate` fonksiyonu (service role) yazabilir; kaldırmak serbest.
create or replace function public.guard_avatar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar_url is not null and new.avatar_url is distinct from old.avatar_url
     and auth.uid() is not null and public.photo_scan_on() and not public.is_staff() then
    raise exception 'AVATAR_SCAN' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists guard_avatar on public.profiles;
create trigger guard_avatar before update of avatar_url on public.profiles for each row execute function public.guard_avatar();

-- ─────────────── Ban, itiraz, geri alma ───────────────

-- Yalnız `moderate` fonksiyonu çağırır. Koç hesabı banlanmaz.
create or replace function public.ban_for_photo(target uuid, p_score real) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set banned_at = now() where id = target and banned_at is null and role <> 'coach';
  if not found then return; end if;
  insert into public.moderation_events (user_id, kind, score) values (target, 'photo_ban', p_score);
  perform public.notify_coaches('Bir üye banlandı', '+18 fotoğraf taraması. Koç panelinden geri alabilirsin.');
end $$;
revoke execute on function public.ban_for_photo(uuid, real) from public, anon, authenticated;
grant execute on function public.ban_for_photo(uuid, real) to service_role;

create or replace function public.appeal_ban(note text) returns void
language plpgsql security definer set search_path = public as $$
declare ev bigint;
begin
  select id into ev from public.moderation_events
  where user_id = auth.uid() and kind = 'photo_ban' and undone_at is null order by created_at desc limit 1;
  if ev is null then raise exception 'İtiraz edilecek bir ban yok.' using errcode = 'P0001'; end if;
  update public.moderation_events set appeal = left(btrim(note), 500), appealed_at = now() where id = ev and appealed_at is null;
  if not found then raise exception 'İtirazın zaten iletildi.' using errcode = 'P0001'; end if;
  perform public.notify_coaches('Ban itirazı', public.uname(auth.uid()) || ' banına itiraz etti.');
end $$;
revoke execute on function public.appeal_ban(text) from public, anon;
grant execute on function public.appeal_ban(text) to authenticated;

create or replace function public.ban_list()
returns table (user_id uuid, username text, banned_at timestamptz, score real, appeal text)
language sql stable security definer set search_path = public as $$
  select p.id, p.username, p.banned_at, e.score, e.appeal
  from public.profiles p
  left join lateral (
    select score, appeal from public.moderation_events
    where user_id = p.id and kind = 'photo_ban' and undone_at is null order by created_at desc limit 1
  ) e on true
  where p.banned_at is not null and public.is_coach()
  order by (e.appeal is null), p.banned_at desc
$$;
revoke execute on function public.ban_list() from public, anon;
grant execute on function public.ban_list() to authenticated;

create or replace function public.unban_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_coach() then raise exception 'Sadece koçlar.' using errcode = 'P0001'; end if;
  update public.profiles set banned_at = null where id = target;
  update public.moderation_events set undone_at = now() where user_id = target and kind = 'photo_ban' and undone_at is null;
  insert into public.notifications (user_id, title, body, data)
  values (target, 'Hesabın yeniden açıldı', 'Koç banını kaldırdı.', '{}'::jsonb);
end $$;
revoke execute on function public.unban_user(uuid) from public, anon;
grant execute on function public.unban_user(uuid) to authenticated;

-- ─────────────── Küfürde susturma ───────────────

-- Küfür filtresine takılan mesajı uygulama bildirir. 24 saatte 3. denemede susturur: 1 saat, tekrarında 24 saat,
-- sonrasında 7 gün (son 30 güne bakılır). Susturma süresini dakika olarak döner (0 = susturulmadı).
create or replace function public.report_profanity(body text) returns int
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  tries int;
  level int;
  mins int;
begin
  if uid is null or public.is_coach() or not public.has_profanity(body) then return 0; end if;
  insert into public.moderation_events (user_id, kind) values (uid, 'profanity');
  select count(*) into tries from public.moderation_events e
  where e.user_id = uid and e.kind = 'profanity' and e.created_at > now() - interval '24 hours'
    and e.id > coalesce((select max(id) from public.moderation_events where user_id = uid and kind = 'mute'), 0);
  if tries < 3 then return 0; end if;
  select count(*) into level from public.moderation_events
  where user_id = uid and kind = 'mute' and created_at > now() - interval '30 days';
  mins := (array[60, 1440, 10080])[least(level, 2) + 1];
  insert into public.moderation_events (user_id, kind) values (uid, 'mute');
  update public.profiles set muted_until = greatest(coalesce(muted_until, now()), now() + make_interval(mins => mins)) where id = uid;
  return mins;
end $$;
revoke execute on function public.report_profanity(text) from public, anon;
grant execute on function public.report_profanity(text) to authenticated;

-- ─────────────── Kullanıcı adında küfür ───────────────

create or replace function public.check_username_words() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.username is not null and new.username is distinct from old.username and new.role <> 'coach'
     and (public.has_profanity(new.username) or public.has_profanity(regexp_replace(new.username, '[_.0-9]+', ' ', 'g'))) then
    raise exception 'Bu kullanıcı adı alınamaz.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists check_username_words on public.profiles;
create trigger check_username_words before update of username on public.profiles for each row execute function public.check_username_words();

-- ─────────────── Yeni şikayette koça bildirim ───────────────

create or replace function public.notify_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.notify_coaches('Yeni şikayet', 'Koç panelinde bekliyor.');
  return new;
end $$;
drop trigger if exists notify_report on public.reports;
create trigger notify_report after insert on public.reports for each row execute function public.notify_report();
