-- Kagainz 0070: profilde fotoğraf/video gönderisi ve 24 saatlik hikaye; beğeni, hikaye görüntüleme, arkadaşlık.
-- 0063'ten sonra çalıştır. Tekrar çalıştırılabilir.
--
-- Arkadaşlık mevcut takip tablosunun (follows) üstünde durur: biri eklediğinde karşı tarafa istek gider,
-- karşı taraf da geri eklerse arkadaş olurlar. Sıralama ve düello aynı tabloyu kullanmaya devam eder.
--
-- Fotoğraf taraması açıksa (0063) fotoğraflı gönderi ve hikaye, `moderate` fonksiyonu kontrol edene kadar gizli kalır.
-- Video otomatik taranmaz; 3 farklı üyeden şikayet alan gönderi kendiliğinden gizlenir.
-- Şikayetler koça gitmez: yönetim panelindeki "Şikayetler" listesine düşer, oradan kaldırılır ya da geri açılır.

-- ─────────────── Tablolar ───────────────

create table if not exists public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('post', 'story')),
  media_path text not null check (char_length(media_path) <= 200),
  media_type text not null check (media_type in ('image', 'video')),
  caption text check (caption is null or char_length(caption) <= 300),
  hidden boolean not null default false,
  scan text check (scan is null or scan in ('pending', 'ok', 'review', 'blocked')),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists posts_user on public.posts (user_id, kind, created_at desc);
create index if not exists posts_stories on public.posts (expires_at) where kind = 'story';
alter table public.posts enable row level security;

create table if not exists public.post_likes (
  post_id bigint not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_likes_user on public.post_likes (user_id);
alter table public.post_likes enable row level security;

create table if not exists public.story_views (
  post_id bigint not null references public.posts (id) on delete cascade,
  viewer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, viewer_id)
);
alter table public.story_views enable row level security;

alter table public.reports add column if not exists post_id bigint references public.posts (id) on delete set null;
create unique index if not exists reports_post_reporter on public.reports (post_id, reporter_id) where post_id is not null;
-- 0035'teki "profil bir kez şikayet edilir" kuralı gönderi şikayetini kapsamasın.
drop index if exists public.reports_profile_once;
create unique index if not exists reports_profile_once
  on public.reports (reporter_id, reported_user_id)
  where message_id is null and post_id is null and status = 'open';

-- ─────────────── Kim neyi görür ───────────────

-- İki kişiden biri diğerini engellediyse birbirlerinin gönderisini görmezler.
create or replace function public.blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;
revoke execute on function public.blocked_between(uuid, uuid) from anon, public;
grant execute on function public.blocked_between(uuid, uuid) to authenticated;

create or replace function public.post_visible(p public.posts) returns boolean
language sql stable security definer set search_path = public as $$
  select p.user_id = auth.uid()
    or public.is_staff()
    or (
      not p.hidden
      and (p.kind = 'post' or p.expires_at > now())
      and not public.blocked_between(auth.uid(), p.user_id)
      and exists (select 1 from public.profiles u where u.id = p.user_id and u.banned_at is null)
    )
$$;
revoke execute on function public.post_visible(public.posts) from anon, public;
grant execute on function public.post_visible(public.posts) to authenticated;

drop policy if exists "gönderileri gör" on public.posts;
create policy "gönderileri gör" on public.posts for select to authenticated using (public.post_visible(posts));

drop policy if exists "gönderi paylaş" on public.posts;
create policy "gönderi paylaş" on public.posts for insert to authenticated with check (
  auth.uid() = user_id
  and public.can_post()
  and media_path like auth.uid()::text || '/%'
  and media_path not like '%..%'
  and (not hidden or scan = 'pending')
);

-- Yalnız açıklama düzenlenir; medya ve tür değişmez (bkz. guard_post).
drop policy if exists "kendi gönderini düzenle" on public.posts;
create policy "kendi gönderini düzenle" on public.posts for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kendi gönderini sil" on public.posts;
create policy "kendi gönderini sil" on public.posts for delete to authenticated using (auth.uid() = user_id or public.is_staff());

drop policy if exists "beğenileri gör" on public.post_likes;
create policy "beğenileri gör" on public.post_likes for select to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));
drop policy if exists "beğen" on public.post_likes;
create policy "beğen" on public.post_likes for insert to authenticated with check (
  auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.user_id <> auth.uid())
);
drop policy if exists "beğeniyi geri al" on public.post_likes;
create policy "beğeniyi geri al" on public.post_likes for delete to authenticated using (auth.uid() = user_id);

-- Hikayeni kimin gördüğünü yalnız sen görürsün.
drop policy if exists "hikaye görüntüleyenler" on public.story_views;
create policy "hikaye görüntüleyenler" on public.story_views for select to authenticated using (
  viewer_id = auth.uid() or exists (select 1 from public.posts p where p.id = post_id and p.user_id = auth.uid())
);
drop policy if exists "hikayeyi gördüm" on public.story_views;
create policy "hikayeyi gördüm" on public.story_views for insert to authenticated with check (
  auth.uid() = viewer_id and exists (select 1 from public.posts p where p.id = post_id and p.kind = 'story' and p.user_id <> auth.uid())
);

revoke all on public.posts, public.post_likes, public.story_views from anon;

-- ─────────────── Paylaşırken ───────────────

create or replace function public.prepare_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare recent int;
begin
  if public.is_banned() then raise exception 'Hesabın kapatıldı.' using errcode = 'P0001'; end if;
  if new.caption is not null then
    new.caption := nullif(btrim(new.caption), '');
    if public.has_profanity(new.caption) then
      raise exception 'Bu açıklama paylaşılamaz. Küfür ve hakaret içeren yazılara izin verilmiyor.' using errcode = 'P0001';
    end if;
  end if;
  select count(*) into recent from public.posts where user_id = new.user_id and kind = new.kind and created_at > now() - interval '1 day';
  if recent >= (case new.kind when 'story' then 20 else 10 end) then
    raise exception 'Bugünlük paylaşım sınırına ulaştın. Yarın tekrar dene.' using errcode = 'P0001';
  end if;
  new.created_at := now();
  new.expires_at := case new.kind when 'story' then now() + interval '24 hours' end;
  new.scan := null;
  new.hidden := false;
  if new.media_type = 'image' and public.photo_scan_on() and not public.is_staff() then
    new.hidden := true;
    new.scan := 'pending';
  end if;
  return new;
end $$;
drop trigger if exists prepare_post on public.posts;
create trigger prepare_post before insert on public.posts for each row execute function public.prepare_post();

-- Üye kendi gönderisinde yalnız açıklamayı değiştirebilir.
create or replace function public.guard_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_staff() then
    if new.media_path is distinct from old.media_path or new.media_type is distinct from old.media_type or new.kind is distinct from old.kind
       or new.hidden is distinct from old.hidden or new.scan is distinct from old.scan or new.expires_at is distinct from old.expires_at
       or new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at then
      raise exception 'Gönderinin yalnız açıklaması değiştirilebilir.' using errcode = 'P0001';
    end if;
    if new.caption is not null and public.has_profanity(new.caption) then
      raise exception 'Bu açıklama paylaşılamaz. Küfür ve hakaret içeren yazılara izin verilmiyor.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_post on public.posts;
create trigger guard_post before update on public.posts for each row execute function public.guard_post();

drop trigger if exists block_banned on public.post_likes;
create trigger block_banned before insert on public.post_likes for each row execute function public.block_banned();

-- Beğeni bildirimi: aynı kişi aynı gönderiyi beğenip geri alıp tekrar beğenirse bir kez gider.
create or replace function public.notify_post_like() returns trigger
language plpgsql security definer set search_path = public as $$
declare owner uuid; k text;
begin
  select user_id, kind into owner, k from public.posts where id = new.post_id;
  if owner is null or owner = new.user_id then return new; end if;
  if exists (select 1 from public.notifications where user_id = owner and data ->> 'like' = new.post_id || ':' || new.user_id) then return new; end if;
  insert into public.notifications (user_id, title, body, data)
  values (owner, public.uname(new.user_id) || ' ❤️', case k when 'story' then 'hikayeni beğendi' else 'gönderini beğendi' end,
          jsonb_build_object('route', case k when 'story' then '/story/' || owner else '/post/' || new.post_id end,
                             'like', new.post_id || ':' || new.user_id));
  return new;
end $$;
drop trigger if exists notify_post_like on public.post_likes;
create trigger notify_post_like after insert on public.post_likes for each row execute function public.notify_post_like();

-- ─────────────── Okuma fonksiyonları (RLS geçerli) ───────────────

-- Profil ızgarası: fotoğraf ve video gönderileri, yeniden eskiye.
create or replace function public.profile_posts(p_user uuid, p_before bigint default null)
returns table (id bigint, user_id uuid, kind text, media_path text, media_type text, caption text,
               created_at timestamptz, likes bigint, liked boolean, pending boolean)
language sql stable set search_path = public as $$
  select p.id, p.user_id, p.kind, p.media_path, p.media_type, p.caption, p.created_at,
         (select count(*) from public.post_likes l where l.post_id = p.id),
         exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         p.hidden
  from public.posts p
  where p.user_id = p_user and p.kind = 'post'
    and (p_before is null or p.id < p_before)
  order by p.id desc
  limit 30
$$;

create or replace function public.post_detail(p_id bigint)
returns table (id bigint, user_id uuid, username text, avatar_url text, tier text, kind text, media_path text, media_type text,
               caption text, created_at timestamptz, likes bigint, liked boolean, pending boolean)
language sql stable set search_path = public as $$
  select p.id, p.user_id, u.username, u.avatar_url, u.tier, p.kind, p.media_path, p.media_type, p.caption, p.created_at,
         (select count(*) from public.post_likes l where l.post_id = p.id),
         exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         p.hidden
  from public.posts p join public.profiles u on u.id = p.user_id
  where p.id = p_id
$$;

-- Bir kişinin süresi dolmamış hikayeleri, eskiden yeniye.
create or replace function public.user_stories(p_user uuid)
returns table (id bigint, user_id uuid, username text, avatar_url text, media_path text, media_type text, caption text,
               created_at timestamptz, expires_at timestamptz, likes bigint, liked boolean, seen boolean, views bigint, pending boolean)
language sql stable set search_path = public as $$
  select p.id, p.user_id, u.username, u.avatar_url, p.media_path, p.media_type, p.caption, p.created_at, p.expires_at,
         (select count(*) from public.post_likes l where l.post_id = p.id),
         exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid()),
         p.user_id = auth.uid() or exists (select 1 from public.story_views v where v.post_id = p.id and v.viewer_id = auth.uid()),
         case when p.user_id = auth.uid() then (select count(*) from public.story_views v where v.post_id = p.id) end,
         p.hidden
  from public.posts p join public.profiles u on u.id = p.user_id
  where p.user_id = p_user and p.kind = 'story' and p.expires_at > now()
  order by p.id
$$;

-- Hikaye şeridi: sen ve eklediğin kişiler; görülmemiş hikayesi olan önce.
create or replace function public.story_rings()
returns table (user_id uuid, username text, avatar_url text, tier text, stories bigint, unseen bigint, last_at timestamptz, is_me boolean)
language sql stable set search_path = public as $$
  select u.id, u.username, u.avatar_url, u.tier, count(*),
         count(*) filter (where p.user_id <> auth.uid() and not exists (select 1 from public.story_views v where v.post_id = p.id and v.viewer_id = auth.uid())),
         max(p.created_at), u.id = auth.uid()
  from public.posts p join public.profiles u on u.id = p.user_id
  where p.kind = 'story' and p.expires_at > now() and (not p.hidden or p.user_id = auth.uid())
    and (p.user_id = auth.uid() or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.user_id))
  group by u.id, u.username, u.avatar_url, u.tier
  order by (u.id = auth.uid()) desc, (count(*) filter (where p.user_id <> auth.uid() and not exists (select 1 from public.story_views v where v.post_id = p.id and v.viewer_id = auth.uid())) > 0) desc, max(p.created_at) desc
  limit 50
$$;

-- Hikayeni görenler (yalnız sahibine döner).
create or replace function public.story_viewers(p_id bigint)
returns table (user_id uuid, username text, avatar_url text, tier text, liked boolean, seen_at timestamptz)
language sql stable set search_path = public as $$
  select u.id, u.username, u.avatar_url, u.tier,
         exists (select 1 from public.post_likes l where l.post_id = v.post_id and l.user_id = v.viewer_id), v.created_at
  from public.story_views v
  join public.posts p on p.id = v.post_id and p.user_id = auth.uid()
  join public.profiles u on u.id = v.viewer_id
  where v.post_id = p_id
  order by v.created_at desc
  limit 200
$$;

-- Tanıyor olabileceğin kişiler: arkadaşlarının arkadaşları, ortak arkadaş sayısına göre.
create or replace function public.friend_suggestions()
returns table (id uuid, username text, avatar_url text, tier text, mutuals bigint)
language sql stable security definer set search_path = public as $$
  with mine as (
    select a.followee_id as fid from public.follows a
    join public.follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id
    where a.follower_id = auth.uid()
  )
  select u.id, u.username, u.avatar_url, u.tier, count(distinct m.fid)
  from mine m
  join public.follows f on f.follower_id = m.fid
  join public.profiles u on u.id = f.followee_id
  where u.id <> auth.uid() and u.username is not null and u.banned_at is null
    and not exists (select 1 from public.follows x where x.follower_id = auth.uid() and x.followee_id = u.id)
    and not public.blocked_between(auth.uid(), u.id)
  group by u.id, u.username, u.avatar_url, u.tier
  order by count(distinct m.fid) desc, u.username
  limit 12
$$;
revoke execute on function public.friend_suggestions() from anon, public;
grant execute on function public.friend_suggestions() to authenticated;

-- Profildeki sayılar.
create or replace function public.profile_counts(p_user uuid)
returns table (posts bigint, friends bigint, has_story boolean, story_unseen boolean)
language sql stable set search_path = public as $$
  select
    (select count(*) from public.posts p where p.user_id = p_user and p.kind = 'post'),
    (select count(*) from public.follows a join public.follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id where a.follower_id = p_user),
    exists (select 1 from public.posts p where p.user_id = p_user and p.kind = 'story' and p.expires_at > now() and not p.hidden),
    exists (select 1 from public.posts p where p.user_id = p_user and p.kind = 'story' and p.expires_at > now() and not p.hidden
            and p.user_id <> auth.uid() and not exists (select 1 from public.story_views v where v.post_id = p.id and v.viewer_id = auth.uid()))
$$;

do $$
declare f text;
begin
  foreach f in array array['profile_posts(uuid, bigint)', 'post_detail(bigint)', 'user_stories(uuid)', 'story_rings()', 'story_viewers(bigint)', 'profile_counts(uuid)'] loop
    execute format('revoke execute on function public.%s from anon, public', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ─────────────── Arkadaşlık bildirimi ───────────────

-- 0008'deki takip bildirimi: karşı taraf zaten eklemişse "arkadaş oldunuz", değilse "arkadaşlık isteği".
create or replace function public.notify_social() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'follows' then
    if exists (select 1 from public.follows f where f.follower_id = new.followee_id and f.followee_id = new.follower_id) then
      insert into public.notifications (user_id, title, body, data)
      values (new.followee_id, public.uname(new.follower_id), 'arkadaşlık isteğini kabul etti. Artık arkadaşsınız.',
              jsonb_build_object('route', '/u/' || (select username from public.profiles where id = new.follower_id)));
    else
      insert into public.notifications (user_id, title, body, data)
      values (new.followee_id, public.uname(new.follower_id), 'seni arkadaş olarak eklemek istiyor',
              jsonb_build_object('route', '/friends?tab=requests', 'kind', 'friend_request'));
    end if;
  elsif tg_table_name = 'kudos' then
    insert into public.notifications (user_id, title, body, data)
    values (new.to_id, public.uname(new.from_id) || ' ' || new.emoji, 'seni tebrik etti',
            jsonb_build_object('route', '/u/' || (select username from public.profiles where id = new.from_id)));
  elsif tg_table_name = 'checkins' and tg_op = 'INSERT' then
    if public.tier_rank(public.my_tier()) >= public.tier_rank('plus') then
      insert into public.notifications (user_id, title, body, data)
      select p.id, 'Yeni check-in', public.uname(new.user_id) || ' haftalık check-in gönderdi', jsonb_build_object('route', '/checkin/' || new.id)
      from public.profiles p where p.role = 'coach';
    end if;
  elsif tg_table_name = 'checkins' and new.coach_note is not null and new.coach_note is distinct from old.coach_note then
    insert into public.notifications (user_id, title, body, data)
    values (new.user_id, 'Koçun check-in''ine yorum yaptı', public.snip(new.coach_note), jsonb_build_object('route', '/checkin/' || new.id));
  end if;
  return new;
end $$;

-- ─────────────── Şikayet ───────────────

create or replace function public.fill_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.post_id is not null then
    select p.user_id, coalesce(p.caption, '[' || p.media_type || ']') into new.reported_user_id, new.body_snapshot from public.posts p where p.id = new.post_id;
  elsif new.message_id is not null then
    select m.user_id, m.body into new.reported_user_id, new.body_snapshot from public.messages m where m.id = new.message_id;
  end if;
  return new;
end $$;

-- 3 farklı, en az 3 günlük üyeden şikayet alan gönderi gizlenir ve panelde incelemeyi bekler.
create or replace function public.auto_hide_reported_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.post_id is not null
     and not exists (select 1 from public.posts p join public.profiles u on u.id = p.user_id where p.id = new.post_id and u.role in ('coach', 'moderator'))
     and (select count(distinct r.reporter_id) from public.reports r join public.profiles u on u.id = r.reporter_id
          where r.post_id = new.post_id and r.status = 'open' and u.username is not null and u.created_at < now() - interval '3 days') >= 3
     and exists (select 1 from public.posts where id = new.post_id and not hidden) then
    update public.posts set hidden = true where id = new.post_id;
  end if;
  return new;
end $$;
drop trigger if exists auto_hide_reported_post on public.reports;
create trigger auto_hide_reported_post after insert on public.reports for each row execute function public.auto_hide_reported_post();

-- ─────────────── Panel: şikayet ve kontrol bekleyen gönderiler ───────────────

-- Açık şikayeti olan, şikayetle gizlenmiş ya da fotoğraf taramasında emin olunamamış gönderiler. Yalnız yönetim.
create or replace function public.moderation_queue()
returns table (id bigint, user_id uuid, username text, kind text, media_path text, media_type text, caption text,
               created_at timestamptz, hidden boolean, scan text, reports bigint, reasons text[], last_report_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.user_id, u.username, p.kind, p.media_path, p.media_type, p.caption, p.created_at, p.hidden, p.scan,
         count(r.id), coalesce(array_agg(distinct r.reason) filter (where r.id is not null), '{}'), max(r.created_at)
  from public.posts p
  join public.profiles u on u.id = p.user_id
  left join public.reports r on r.post_id = p.id and r.status = 'open'
  where public.is_staff()
  group by p.id, u.username
  having count(r.id) > 0 or p.scan = 'review'
  order by p.hidden desc, count(r.id) desc, max(r.created_at) desc nulls last
  limit 100
$$;
revoke execute on function public.moderation_queue() from anon, public;
grant execute on function public.moderation_queue() to authenticated;

-- remove: gönderiyi siler (dosyayı panel ayrıca siler). keep: yayında tutar / geri açar. Her ikisinde şikayetler kapanır.
create or replace function public.moderate_post(p_id bigint, p_action text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Bunu yapmaya iznin yok.' using errcode = 'P0001'; end if;
  update public.reports set status = 'resolved' where post_id = p_id and status = 'open';
  if p_action = 'remove' then
    delete from public.posts where id = p_id;
  elsif p_action = 'keep' then
    update public.posts set hidden = false, scan = case when scan in ('review', 'pending') then 'ok' else scan end where id = p_id;
  else
    raise exception 'Bilinmeyen işlem.' using errcode = 'P0001';
  end if;
end $$;
revoke execute on function public.moderate_post(bigint, text) from anon, public;
grant execute on function public.moderate_post(bigint, text) to authenticated;

-- ─────────────── Dosyalar ───────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social', 'social', false, 52428800, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "sosyal dosya yükle" on storage.objects;
create policy "sosyal dosya yükle" on storage.objects for insert to authenticated
  with check (bucket_id = 'social' and (storage.foldername(name))[1] = auth.uid()::text and public.can_post());
drop policy if exists "sosyal dosyayı gör" on storage.objects;
create policy "sosyal dosyayı gör" on storage.objects for select to authenticated
  using (bucket_id = 'social' and ((storage.foldername(name))[1] = auth.uid()::text or exists (select 1 from public.posts p where p.media_path = objects.name)));
drop policy if exists "sosyal dosyanı sil" on storage.objects;
create policy "sosyal dosyanı sil" on storage.objects for delete to authenticated
  using (bucket_id = 'social' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff()));

-- 0063: kullanılan dosyanın üstüne yazılmasın (taranmış fotoğraf değiştirilemez).
create or replace function public.file_in_use(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_bucket
    when 'chat' then exists (select 1 from public.messages where image_path = p_name)
    when 'social' then exists (select 1 from public.posts where media_path = p_name)
    else exists (select 1 from public.profiles where avatar_url = p_name)
  end
$$;
drop policy if exists "kullanılan dosyanın üstüne yazılmaz" on storage.objects;
create policy "kullanılan dosyanın üstüne yazılmaz" on storage.objects as restrictive for insert to authenticated
with check (bucket_id not in ('chat', 'avatars', 'social') or not public.file_in_use(bucket_id, name));

-- Süresi dolan hikaye satırları 30 gün sonra silinir (pg_cron kuruluysa). Dosyaları uygulama, sahibi açtığında siler
-- (Supabase depolama dosyalarının SQL ile silinmesine izin vermiyor); satır gidince dosyayı sahibinden başkası açamaz.
create or replace function public.purge_stories() returns void
language sql security definer set search_path = public as $$
  delete from public.posts where kind = 'story' and expires_at < now() - interval '30 days'
$$;
revoke execute on function public.purge_stories() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'kagainz-purge-stories';
    perform cron.schedule('kagainz-purge-stories', '17 * * * *', 'select public.purge_stories()');
  end if;
end $$;
