-- Topluluk şeridi: bugün (Türkiye saatiyle) kaydedilen antrenman sayısı.
-- workout_logs satırlarını herkes sadece kendisi için görür; bu fonksiyon yalnızca toplam sayıyı döndürür.
create index if not exists workout_logs_ended on public.workout_logs (ended_at);

create or replace function public.community_today_workouts() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int
  from public.workout_logs
  where ended_at >= (date_trunc('day', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul');
$$;
revoke execute on function public.community_today_workouts() from public, anon;
grant execute on function public.community_today_workouts() to authenticated;
