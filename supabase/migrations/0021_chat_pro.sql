-- Kagainz 0021: profesyonel chat temeli. Okundu bilgisi, okunmamış sayısı, sohbet bildirim ayarı,
-- mesaj düzenleme ve silme (herkesten / benden), tekrar göndermede çift kayıt engeli,
-- bahsetme / yanıt / yeni mesaj bildirimleri. Tekrar çalıştırılabilir. Önce 0020 çalışmış olmalı.

-- ───────────────────────── Mesaj sütunları ─────────────────────────
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists deleted_at timestamptz;
-- Uygulamanın her gönderime verdiği kimlik: bağlantı kopup tekrar gönderilse de mesaj iki kez yazılmaz.
alter table public.messages add column if not exists client_id uuid;
create unique index if not exists messages_user_client on public.messages (user_id, client_id) where client_id is not null;
-- Okunmamış sayımı ve sayfalama için.
create index if not exists messages_room_id on public.messages (room_id, id desc);

-- Başka bir kullanıcının odayı okuyup okuyamayacağı (bildirim gönderirken).
create or replace function public.user_can_read_room(uid uuid, room text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = uid
      and (p.role in ('coach', 'moderator')
        or public.tier_rank(case when p.tier = 'free' and p.bonus_until > now() then 'pro'::public.tier else p.tier end)
           >= public.tier_rank(coalesce((select min_tier from public.chat_rooms where id = room), 'max'::public.tier)))
  )
$$;
revoke execute on function public.user_can_read_room(uuid, text) from anon, authenticated, public;

-- ───────────────────────── Okundu ve sohbet ayarı ─────────────────────────
-- notify: all = her mesaj, mentions = sadece bahsetme ve yanıt (varsayılan), none = sessiz.
create table if not exists public.chat_reads (
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  room_id text not null references public.chat_rooms (id) on delete cascade,
  last_read_id bigint not null default 0,
  notify text not null default 'mentions' check (notify in ('all', 'mentions', 'none')),
  updated_at timestamptz not null default now(),
  primary key (user_id, room_id)
);
alter table public.chat_reads enable row level security;
drop policy if exists "kendi okuma kaydın" on public.chat_reads;
create policy "kendi okuma kaydın" on public.chat_reads for select using (auth.uid() = user_id);
-- Yazma sadece aşağıdaki fonksiyonlarla.
revoke insert, update, delete on public.chat_reads from anon, authenticated;

create or replace function public.mark_read(room text, last_id bigint) returns void
language sql security definer set search_path = public as $$
  insert into public.chat_reads (user_id, room_id, last_read_id)
  select auth.uid(), room, last_id where auth.uid() is not null and public.can_read_room(room)
  on conflict (user_id, room_id) do update
    set last_read_id = greatest(public.chat_reads.last_read_id, excluded.last_read_id), updated_at = now()
$$;

create or replace function public.set_room_notify(room text, mode text) returns void
language sql security definer set search_path = public as $$
  insert into public.chat_reads (user_id, room_id, notify)
  select auth.uid(), room, mode where auth.uid() is not null and public.can_read_room(room)
  on conflict (user_id, room_id) do update set notify = excluded.notify, updated_at = now()
$$;

-- Odalardaki okunmamış sayısı (en fazla 99). Hiç açılmamış odada son 24 saat sayılır.
create or replace function public.room_unread()
returns table (room_id text, unread int, notify text, last_read_id bigint)
language sql stable security definer set search_path = public as $$
  select r.id, (
      select count(*)::int from (
        select 1 from public.messages m
        where m.room_id = r.id
          and m.user_id <> auth.uid()
          and m.deleted_at is null
          and not m.hidden
          and (case when cr.user_id is null then m.created_at > now() - interval '1 day' else m.id > cr.last_read_id end)
          and not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = m.user_id)
        limit 99
      ) x
    ),
    coalesce(cr.notify, 'mentions'),
    coalesce(cr.last_read_id, 0)
  from public.chat_rooms r
  left join public.chat_reads cr on cr.room_id = r.id and cr.user_id = auth.uid()
  where auth.uid() is not null and public.can_read_room(r.id)
$$;

-- Odada başka birinin okuduğu en son mesaj: kendi mesajında "okundu" işareti için.
create or replace function public.room_seen_upto(room text) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce(max(last_read_id), 0) from public.chat_reads
  where room_id = room and user_id <> auth.uid() and public.can_read_room(room)
$$;

revoke execute on function public.mark_read(text, bigint) from anon, public;
revoke execute on function public.set_room_notify(text, text) from anon, public;
revoke execute on function public.room_unread() from anon, public;
revoke execute on function public.room_seen_upto(text) from anon, public;
grant execute on function public.mark_read(text, bigint) to authenticated;
grant execute on function public.set_room_notify(text, text) to authenticated;
grant execute on function public.room_unread() to authenticated;
grant execute on function public.room_seen_upto(text) to authenticated;

-- ───────────────────────── Benden sil ─────────────────────────
create table if not exists public.message_hides (
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  message_id bigint not null references public.messages (id) on delete cascade,
  primary key (user_id, message_id)
);
alter table public.message_hides enable row level security;
drop policy if exists "kendi gizlediklerin" on public.message_hides;
create policy "kendi gizlediklerin" on public.message_hides for select using (auth.uid() = user_id);
drop policy if exists "benden sil" on public.message_hides;
create policy "benden sil" on public.message_hides for insert with check (
  auth.uid() = user_id and exists (select 1 from public.messages m where m.id = message_id)
);

-- ───────────────────────── Düzenle ve herkesten sil ─────────────────────────
-- Düzenleme süresi 15 dakika (lib/chat.ts EDIT_WINDOW_MIN ile aynı).
create or replace function public.edit_message(mid bigint, new_body text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.messages;
begin
  select * into m from public.messages where id = mid;
  if m.id is null or m.user_id <> auth.uid() then raise exception 'Bu mesajı düzenleyemezsin.' using errcode = 'P0001'; end if;
  if m.deleted_at is not null then raise exception 'Silinmiş mesaj düzenlenemez.' using errcode = 'P0001'; end if;
  if m.created_at < now() - interval '15 minutes' then raise exception 'Mesaj ancak ilk 15 dakikada düzenlenebilir.' using errcode = 'P0001'; end if;
  if m.audio_path is not null then raise exception 'Sesli mesaj düzenlenemez.' using errcode = 'P0001'; end if;
  new_body := btrim(new_body);
  if char_length(new_body) not between 1 and 2000 then raise exception 'Mesaj 1 ile 2000 karakter arası olmalı.' using errcode = 'P0001'; end if;
  if public.has_mention(new_body) and not public.can_use_feature('reply') then
    raise exception 'Bahsetme henüz açılmadı.' using errcode = 'P0001';
  end if;
  if not public.can_post() then raise exception 'Şu an yazamazsın.' using errcode = 'P0001'; end if;
  update public.messages set body = new_body, edited_at = now() where id = mid;
end $$;

-- Sahibi ya da koç/moderatör. Metin ve medya yolu temizlenir, "Bu mesaj silindi" olarak kalır.
-- Depodaki dosyayı uygulama siler (Supabase depo dosyalarının SQL'den silinmesine izin vermiyor).
create or replace function public.delete_message(mid bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.messages
  set deleted_at = now(), body = '—', image_path = null, audio_path = null, audio_ms = null, macros = null, meta = null,
      pinned = false, edited_at = null
  where id = mid and deleted_at is null and (user_id = auth.uid() or public.is_staff());
  if not found then raise exception 'Bu mesajı silemezsin.' using errcode = 'P0001'; end if;
  delete from public.message_reactions where message_id = mid;
end $$;

revoke execute on function public.edit_message(bigint, text) from anon, public;
revoke execute on function public.delete_message(bigint) from anon, public;
grant execute on function public.edit_message(bigint, text) to authenticated;
grant execute on function public.delete_message(bigint) to authenticated;

-- Kendi chat dosyanı silebilirsin (herkesten silerken).
drop policy if exists "chat dosyanı sil" on storage.objects;
create policy "chat dosyanı sil" on storage.objects for delete using (
  bucket_id = 'chat' and (storage.foldername(name))[2] = auth.uid()::text
);

-- ───────────────────────── Bildirimler ─────────────────────────
-- Yanıt ve @bahsetme: sohbet "sessiz" değilse. Yeni mesaj: sadece "tümü" seçenler, 10 dakikada en fazla 1.
-- Engellediğin kişiden bildirim gelmez. Bir mesaj için kişi başına tek bildirim.
create or replace function public.notify_room_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  route text := '/chat/' || new.room_id;
  sender text := public.uname(new.user_id);
  preview text := public.snip(case when new.audio_path is not null then '🎤 Sesli mesaj' when new.image_path is not null and new.body = '📷' then '📷 Fotoğraf' else new.body end);
begin
  insert into public.notifications (user_id, title, body, data)
  select t.uid, t.title, preview, jsonb_build_object('route', route, 'message_id', new.id)
  from (
    select distinct on (uid) uid, title from (
      -- 1) yanıtlanan kişi
      select m.user_id as uid, sender || ' yanıtladı' as title, 1 as prio
      from public.messages m where new.reply_to is not null and m.id = new.reply_to
      union all
      -- 2) bahsedilenler
      select p.id, sender || ' senden bahsetti', 2
      from public.profiles p
      where public.has_mention(new.body)
        and p.username in (select lower(x[2]) from regexp_matches(new.body, '(^|\s)@([A-Za-z0-9._]{2,})', 'g') as x)
      union all
      -- 3) "tümü" seçenler (son 10 dakikada bu odadan okunmamış bildirimi yoksa)
      select cr.user_id, sender || ' · ' || coalesce((select name from public.chat_rooms where id = new.room_id), new.room_id), 3
      from public.chat_reads cr
      where cr.room_id = new.room_id and cr.notify = 'all'
        and not exists (
          select 1 from public.notifications n
          where n.user_id = cr.user_id and n.read_at is null and n.data ->> 'route' = route and n.created_at > now() - interval '10 minutes')
    ) c
    order by uid, prio
  ) t
  where t.uid <> new.user_id
    and public.user_can_read_room(t.uid, new.room_id)
    and coalesce((select notify from public.chat_reads where user_id = t.uid and room_id = new.room_id), 'mentions') <> 'none'
    and not exists (select 1 from public.blocks b where b.blocker_id = t.uid and b.blocked_id = new.user_id);
  return new;
end $$;

-- Eski yanıt bildirimi (0002) bunun içine taşındı.
drop trigger if exists notify_reply on public.messages;
drop trigger if exists notify_room_message on public.messages;
create trigger notify_room_message after insert on public.messages for each row execute function public.notify_room_message();
