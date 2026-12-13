-- Kagainz 0037: Topluluk kanalları. Tekrar çalıştırılabilir. Önce 0020 ve 0021 çalışmış olmalı.
--
-- Mevcut odalar (genel, pro, plus, max) ve içlerindeki mesajlar olduğu gibi kalır.
-- Yeni kanallar: #duyurular (sadece koç/moderatör yazar), #öğünler, #antrenmanlar,
-- #koça-sor (herkes okur, Max üyeler ve koçlar yazar).
-- Uygulamadaki karşılığı: lib/channels.ts.

-- ───────────────────────── Yazma kuralı sütunları ─────────────────────────
-- post_min_tier: yazmak için gereken en düşük paket (boşsa okuma paketi, min_tier, geçerli).
-- staff_only_post: sadece koç ve moderatör yazar.
alter table public.chat_rooms add column if not exists post_min_tier public.tier;
alter table public.chat_rooms add column if not exists staff_only_post boolean not null default false;

insert into public.chat_rooms (id, name, description, min_tier, sort) values
  ('duyurular', 'duyurular', 'Koçtan duyurular. Sadece koçlar yazar.', 'free', -1),
  ('ogunler', 'öğünler', 'Öğünlerini paylaş, fikir al.', 'free', 1),
  ('antrenmanlar', 'antrenmanlar', 'Antrenmanlar, rekorlar ve form videoları.', 'free', 2),
  ('koca-sor', 'koça-sor', 'Koça soru sor. Herkes okur, Max üyeler yazar.', 'free', 3)
on conflict (id) do nothing;

update public.chat_rooms set staff_only_post = true where id = 'duyurular';
update public.chat_rooms set post_min_tier = 'max' where id = 'koca-sor';

create or replace function public.can_write_room(room text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() or coalesce((
    select not r.staff_only_post
       and public.tier_rank(public.my_tier()) >= public.tier_rank(coalesce(r.post_min_tier, r.min_tier))
    from public.chat_rooms r
    where r.id = room
  ), false)
$$;
revoke execute on function public.can_write_room(text) from anon, public;
grant execute on function public.can_write_room(text) to authenticated;

-- ───────────────────────── Mesaj yazma kuralı ─────────────────────────
-- 0020'deki kural aynen, artı kanalın yazma kuralı (can_write_room).
drop policy if exists "doğrulanmış kullanıcı yazar" on public.messages;
create policy "doğrulanmış kullanıcı yazar" on public.messages for insert with check (
  auth.uid() = user_id
  and public.can_post()
  and public.can_read_room(room_id)
  and public.can_write_room(room_id)
  and not pinned
  and not hidden
  and (image_path is null or (public.can_use_feature('photo') and image_path like room_id || '/' || auth.uid()::text || '/%'))
  and (audio_path is null or (public.can_use_feature('voice') and audio_path like room_id || '/' || auth.uid()::text || '/%'))
  and ((reply_to is null and not public.has_mention(body)) or public.can_use_feature('reply'))
  and (reply_to is null or exists (select 1 from public.messages r where r.id = messages.reply_to and r.room_id = messages.room_id))
  and (meta is null or not (meta ? 'gif' or meta ? 'sticker') or public.can_use_feature('gif'))
  and (meta is null or pg_column_size(meta) <= 8192)
);

-- ───────────────────────── Kanal listesi önizlemesi ─────────────────────────
-- Her kanalın son mesajı (sadece okuyabildiğin kanallarda) ve koçun sabitlediği son mesaj.
-- Kilitli kanalda mesajların kendisi dönmez; sadece koçun sabitlediği tanıtım mesajı döner.
create or replace function public.room_previews()
returns table (room_id text, last_at timestamptz, last_kind text, last_body text, last_user text, pinned_body text)
language sql stable security definer set search_path = public as $$
  select r.id, lm.created_at, lm.kind, lm.body, lm.username, pm.body
  from public.chat_rooms r
  left join lateral (
    select m.created_at, m.kind::text as kind, public.snip(m.body) as body, p.username
    from public.messages m
    left join public.profiles p on p.id = m.user_id
    where m.room_id = r.id
      and public.can_read_room(r.id)
      and m.deleted_at is null
      and not m.hidden
      and not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = m.user_id)
    order by m.id desc
    limit 1
  ) lm on true
  left join lateral (
    select public.snip(m.body) as body
    from public.messages m
    join public.profiles p on p.id = m.user_id
    where m.room_id = r.id
      and m.pinned
      and m.deleted_at is null
      and not m.hidden
      and p.role in ('coach', 'moderator')
    order by m.id desc
    limit 1
  ) pm on true
  where auth.uid() is not null
$$;
revoke execute on function public.room_previews() from anon, public;
grant execute on function public.room_previews() to authenticated;
