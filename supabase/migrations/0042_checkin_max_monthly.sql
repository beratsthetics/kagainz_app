-- Kagainz 0042: check-in yalnız Max'ta ve ayda bir. Haftalık check-in yok, Plus'ta check-in yok.
-- Tekrar çalıştırılabilir. Eski check-in'ler silinmez; Plus üyeler eski kayıtlarını görmeye devam eder.

create or replace function public.can_add_checkin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.tier_rank(public.my_tier()) >= public.tier_rank('max')
    and not exists (
      select 1 from public.checkins c
      where c.user_id = auth.uid()
        and c.created_at >= (date_trunc('month', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul')
    )
$$;
revoke execute on function public.can_add_checkin() from anon, public;
grant execute on function public.can_add_checkin() to authenticated;

drop policy if exists "check-in fotoğrafı yükle" on storage.objects;
create policy "check-in fotoğrafı yükle" on storage.objects for insert with check (
  bucket_id = 'checkins'
  and (storage.foldername(name))[1] = auth.uid()::text
  and public.tier_rank(public.my_tier()) >= public.tier_rank('max')
);
