-- Kagainz 0038: herkese açık sporcu profili istatistikleri. Tekrar çalıştırılabilir.
-- workout_logs, exercise_bests, points_ledger ve league_status sadece sahibine açık (0031).
-- Bu fonksiyon başkasının profilinde özet gösterir: toplam antrenman, lig, bu haftanın puanı,
-- en iyi kaldırışlar ve 12 haftalık hacim. Kullanıcı sıralamada görünmeyi kapattıysa (leaderboard.visible)
-- sadece kendisi görür; başkasına { visible: false } döner.

create or replace function public.athlete_stats(uid uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  this_week date := public.tr_week();
begin
  if me is null then return null; end if;
  if uid <> me and not coalesce((select l.visible from public.leaderboard l where l.user_id = uid), false) then
    return jsonb_build_object('visible', false);
  end if;
  return jsonb_build_object(
    'visible', true,
    'workouts', (select count(*) from public.workout_logs w where w.user_id = uid),
    'division', (select s.division from public.league_status s where s.user_id = uid),
    'week_points', (select coalesce(sum(p.points), 0) from public.points_ledger p where p.user_id = uid and p.week = this_week),
    'bests', coalesce((
      select jsonb_agg(jsonb_build_object('exercise_id', b.exercise_id, 'e1rm', round(b.e1rm, 1), 'updated_at', b.updated_at) order by b.e1rm desc)
      from (select * from public.exercise_bests e where e.user_id = uid order by e.e1rm desc limit 12) b
    ), '[]'::jsonb),
    'volume', (
      select jsonb_agg(jsonb_build_object('week', x.week, 'volume', x.volume, 'workouts', x.workouts) order by x.week)
      from (
        select g.week, coalesce(sum(w.volume), 0) as volume, count(w.id) as workouts
        from (select (this_week - 7 * i) as week from generate_series(0, 11) i) g
        left join public.workout_logs w
          on w.user_id = uid
          and (w.started_at at time zone 'Europe/Istanbul')::date >= g.week
          and (w.started_at at time zone 'Europe/Istanbul')::date < g.week + 7
        group by g.week
      ) x
    )
  );
end $$;
revoke execute on function public.athlete_stats(uuid) from anon, public;
grant execute on function public.athlete_stats(uuid) to authenticated;
