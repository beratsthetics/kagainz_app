-- Kagainz 0038: Plus'a aylık check-in, #koça-sor'a Pro ve üstü yazar, eski koç DM'inin yazma izni kapanır.
-- Tekrar çalıştırılabilir. Önce 0016 ve 0037 çalışmış olmalı. (berat, 2026-12-13)

-- ───────────────────────── Check-in: Max haftada bir, Plus ayda bir ─────────────────────────
-- Max: haftada bir (unique user_id, week_start zaten sınırlar).
-- Plus: Türkiye saatine göre takvim ayında bir check-in. Aynı ayın kaydını düzenleyebilir.
create or replace function public.can_add_checkin() returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when public.tier_rank(public.my_tier()) >= public.tier_rank('max') then true
    when public.my_tier() = 'plus' then not exists (
      select 1 from public.checkins c
      where c.user_id = auth.uid()
        and c.created_at >= (date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')
    )
    else false
  end
$$;
revoke execute on function public.can_add_checkin() from anon, public;
grant execute on function public.can_add_checkin() to authenticated;

drop policy if exists "check-in gir" on public.checkins;
create policy "check-in gir" on public.checkins for insert with check (
  auth.uid() = user_id
  and public.can_add_checkin()
  and not exists (select 1 from unnest(photos) p where p not like auth.uid()::text || '/%')
);

drop policy if exists "check-in fotoğrafı yükle" on storage.objects;
create policy "check-in fotoğrafı yükle" on storage.objects for insert with check (
  bucket_id = 'checkins'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.tier_rank(public.my_tier()) >= public.tier_rank('plus')
);

-- ───────────────────────── #koça-sor: herkes okur, Pro ve üstü yazar ─────────────────────────
update public.chat_rooms set post_min_tier = 'pro', description = 'Koça soru sor. Herkes okur, Pro ve üstü yazar.' where id = 'koca-sor';
update public.chat_rooms set description = 'Koçtan duyurular. Sadece koç yazar.' where id = 'duyurular';

-- ───────────────────────── Eski koç DM'i ─────────────────────────
-- Üyeyle koç arasında birebir mesaj artık yok. Eski mesajlar silinmez; yeni mesaj yazılamaz ve
-- artık olmayan /dm ekranına bildirim gitmez.
drop policy if exists "koçuna yaz" on public.coach_messages;
drop trigger if exists notify_dm on public.coach_messages;
