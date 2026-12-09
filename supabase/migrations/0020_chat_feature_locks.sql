-- Kagainz 0020: chat özelliklerini seviyeye göre açma (sunucuda zorunlu). Tekrar çalıştırılabilir.
-- Önce 0004 ve 0009 çalışmış olmalı.
--
-- Kural (uygulamadaki lib/chatLocks.ts ile aynı):
--   yanıt/alıntı/@bahsetme Lv 2, fotoğraf Lv 3, GIF/çıkartma Lv 5, sesli mesaj Lv 7.
--   Pro ve Plus: her kilit 1 seviye erken. Max: hepsi açık. Koç ve moderatör: hepsi açık.
-- Seviye n için 10 × (n-1)² XP gerekir (lib/levels.ts).

-- ───────────────────────── Moderatör rolü ─────────────────────────
-- Koçtan ayrı: kilitlere takılmaz. Mesaj silme, susturma, yavaş mod yetkileri 5. aşamada eklenecek.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('member', 'coach', 'moderator'));

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('coach', 'moderator'))
$$;
revoke execute on function public.is_staff() from anon, public;
grant execute on function public.is_staff() to authenticated;

-- ───────────────────────── Eşikler ─────────────────────────
-- Eşiği değiştirmek için sadece bu tabloyu güncellemek yeter; uygulama da buradan okur.
create table if not exists public.chat_feature_levels (
  feature text primary key,
  min_level int not null check (min_level between 1 and 30),
  label text not null
);
alter table public.chat_feature_levels enable row level security;
drop policy if exists "eşikleri herkes okur" on public.chat_feature_levels;
create policy "eşikleri herkes okur" on public.chat_feature_levels for select using (true);
revoke insert, update, delete on public.chat_feature_levels from anon, authenticated;

insert into public.chat_feature_levels (feature, min_level, label) values
  ('reply', 2, 'Yanıt, alıntı ve @bahsetme'),
  ('photo', 3, 'Fotoğraf'),
  ('gif', 5, 'GIF ve çıkartma'),
  ('voice', 7, 'Sesli mesaj')
on conflict (feature) do nothing;

create or replace function public.level_of(xp int) returns int
language sql immutable as $$
  select least(30, floor(sqrt(greatest(coalesce(xp, 0), 0) / 10.0))::int + 1)
$$;

-- Pakete göre gereken seviye. Bilinmeyen özellik kilitli kalır (99).
create or replace function public.feature_level(f text, t public.tier) returns int
language sql stable security definer set search_path = public as $$
  select case
    when t = 'max' then 1
    when t in ('pro', 'plus') then greatest(1, coalesce((select min_level from public.chat_feature_levels where feature = f), 100) - 1)
    else coalesce((select min_level from public.chat_feature_levels where feature = f), 99)
  end
$$;

create or replace function public.can_use_feature(f text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff()
    or public.level_of((select xp from public.profiles where id = auth.uid())) >= public.feature_level(f, public.my_tier())
$$;
revoke execute on function public.can_use_feature(text) from anon, public;
grant execute on function public.can_use_feature(text) to authenticated;

-- 0009'daki Max kuralının yerine: ses artık seviyeyle açılır (Max'ta zaten hep açık).
create or replace function public.can_send_voice() returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_use_feature('voice')
$$;

-- @bahsetme: boşluktan sonra @ ve en az 2 karakter (lib/chatLocks.ts MENTION ile aynı).
create or replace function public.has_mention(body text) returns boolean
language sql immutable as $$
  select coalesce(body ~ '(^|\s)@[A-Za-z0-9._]{2,}', false)
$$;

-- ───────────────────────── Mesaj yazma kuralı ─────────────────────────
-- 0009'daki kural aynen, artı her medya türü kendi seviyesine bağlı.
drop policy if exists "doğrulanmış kullanıcı yazar" on public.messages;
create policy "doğrulanmış kullanıcı yazar" on public.messages for insert with check (
  auth.uid() = user_id
  and public.can_post()
  and public.can_read_room(room_id)
  and not pinned
  and not hidden
  and (image_path is null or (public.can_use_feature('photo') and image_path like room_id || '/' || auth.uid()::text || '/%'))
  and (audio_path is null or (public.can_use_feature('voice') and audio_path like room_id || '/' || auth.uid()::text || '/%'))
  and ((reply_to is null and not public.has_mention(body)) or public.can_use_feature('reply'))
  and (reply_to is null or exists (select 1 from public.messages r where r.id = messages.reply_to and r.room_id = messages.room_id))
  and (meta is null or not (meta ? 'gif' or meta ? 'sticker') or public.can_use_feature('gif'))
  and (meta is null or pg_column_size(meta) <= 8192)
);

-- ───────────────────────── Depo (chat) ─────────────────────────
-- API'yi doğrudan çağıran da seviyesi yetmeyen dosyayı yükleyemesin.
drop policy if exists "chat fotoğrafı yükle" on storage.objects;
create policy "chat fotoğrafı yükle" on storage.objects for insert with check (
  bucket_id = 'chat'
  and (storage.foldername(name))[2] = auth.uid()::text
  and public.can_post()
  and public.can_read_room((storage.foldername(name))[1])
  and case
    when name ~* '\.(m4a|webm|aac)$' then public.can_use_feature('voice')
    when name ~* '\.gif$' then public.can_use_feature('gif')
    else public.can_use_feature('photo')
  end
);

-- ───────────────────────── Kilit açılınca bildirim ─────────────────────────
-- Seviye atlayınca o seviyede açılan her özellik için bir bildirim (push webhook'u notifications'ı dinliyor).
create or replace function public.notify_unlock() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  t public.tier := case when new.tier = 'free' and new.bonus_until > now() then 'pro'::public.tier else new.tier end;
  old_level int := public.level_of(old.xp);
  new_level int := public.level_of(new.xp);
begin
  if new_level > old_level and new.role = 'member' then
    insert into public.notifications (user_id, title, body, data)
    select new.id, '🔓 ' || f.label || ' açıldı',
      'Seviye ' || new_level || ' oldun. Artık chat''te kullanabilirsin.',
      jsonb_build_object('route', '/community', 'unlock', f.feature)
    from public.chat_feature_levels f
    where public.feature_level(f.feature, t) > old_level and public.feature_level(f.feature, t) <= new_level;
  end if;
  return new;
end $$;
drop trigger if exists notify_unlock on public.profiles;
create trigger notify_unlock after update of xp on public.profiles
  for each row when (new.xp > old.xp) execute function public.notify_unlock();
