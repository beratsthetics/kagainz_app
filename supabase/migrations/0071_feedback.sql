-- Kagainz 0071: geri bildirim. Üyeler uygulamadan, web önizlemesini deneyenler hesapsız olarak
-- öneri, hata ya da şikayet yazar; yönetim Panel > Geri bildirimler'de görür.
-- 0070'ten sonra çalıştır. Tekrar çalıştırılabilir.

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  kind text not null check (kind in ('oneri', 'hata', 'sikayet')),
  message text not null check (char_length(message) between 3 and 1000),
  contact text check (contact is null or char_length(contact) <= 120),
  screen text check (screen is null or char_length(screen) <= 80),
  source text not null default 'app' check (source in ('app', 'web_onizleme')),
  platform text check (platform is null or char_length(platform) <= 20),
  app_version text check (app_version is null or char_length(app_version) <= 20),
  status text not null default 'yeni' check (status in ('yeni', 'okundu', 'cozuldu')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_created on public.feedback (created_at desc);
create index if not exists feedback_user on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;

-- Okuma, durum değiştirme ve silme yalnız koç (yönetim). Yazma yalnız aşağıdaki fonksiyonla.
drop policy if exists feedback_coach_read on public.feedback;
create policy feedback_coach_read on public.feedback for select using (public.is_coach());
drop policy if exists feedback_coach_update on public.feedback;
create policy feedback_coach_update on public.feedback for update using (public.is_coach()) with check (public.is_coach());
drop policy if exists feedback_coach_delete on public.feedback;
create policy feedback_coach_delete on public.feedback for delete using (public.is_coach());

-- Gönderim: üye günde en fazla 10; hesapsız (web önizlemesi) gönderimler saatte toplam 60 ile sınırlı,
-- böylece sahte yığın gönderim paneli doldurmaz. Her gönderim koça bildirim olarak düşer.
create or replace function public.send_feedback(
  p_kind text,
  p_message text,
  p_contact text default null,
  p_screen text default null,
  p_platform text default null,
  p_app_version text default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_msg text := btrim(coalesce(p_message, ''));
  v_id bigint;
begin
  if p_kind not in ('oneri', 'hata', 'sikayet') then raise exception 'Geçersiz tür.' using errcode = 'P0001'; end if;
  if char_length(v_msg) < 3 then raise exception 'Biraz daha yaz.' using errcode = 'P0001'; end if;
  if v_uid is not null then
    if public.is_banned() then raise exception 'Hesabın kapatıldı.' using errcode = 'P0001'; end if;
    if (select count(*) from public.feedback where user_id = v_uid and created_at > now() - interval '1 day') >= 10 then
      raise exception 'Bugün için yeterince gönderdin, yarın tekrar yazabilirsin.' using errcode = 'P0001';
    end if;
  elsif (select count(*) from public.feedback where user_id is null and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'Şu an çok yoğun, biraz sonra tekrar dene.' using errcode = 'P0001';
  end if;

  insert into public.feedback (user_id, kind, message, contact, screen, source, platform, app_version)
  values (
    v_uid,
    p_kind,
    left(v_msg, 1000),
    nullif(left(btrim(coalesce(p_contact, '')), 120), ''),
    nullif(left(btrim(coalesce(p_screen, '')), 80), ''),
    case when v_uid is null then 'web_onizleme' else 'app' end,
    left(p_platform, 20),
    left(p_app_version, 20)
  )
  returning id into v_id;

  insert into public.notifications (user_id, title, body, data)
  select id,
         case p_kind when 'hata' then 'Yeni hata bildirimi' when 'sikayet' then 'Yeni şikayet' else 'Yeni öneri' end,
         left(v_msg, 120),
         jsonb_build_object('route', '/panel?s=feedback')
  from public.profiles where role = 'coach';

  return v_id;
end $$;

revoke execute on function public.send_feedback(text, text, text, text, text, text) from public;
grant execute on function public.send_feedback(text, text, text, text, text, text) to anon, authenticated;
