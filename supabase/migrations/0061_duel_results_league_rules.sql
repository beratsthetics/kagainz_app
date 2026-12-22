-- Düello daveti uygulama içinde, düello sonucu iki tarafa, rövanş ve lig kuralları.
-- Tekrar çalıştırılabilir. 0031, 0034 ve 0040 gerekir.

-- ───────────────────────── Düello ─────────────────────────
alter table public.duels add column if not exists target uuid references public.profiles (id) on delete set null;
do $$ begin
  -- Sütun ilk eklendiğinde bitmiş düellolar işlenmiş sayılır: eski sonuçlar için topluca bildirim gitmesin.
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'duels' and column_name = 'result_sent_at') then
    alter table public.duels add column result_sent_at timestamptz;
    update public.duels set result_sent_at = ends_at where ends_at <= now();
  end if;
end $$;
create index if not exists duels_target on public.duels (target) where opponent is null;
create index if not exists duels_unfinished on public.duels (ends_at) where result_sent_at is null;

-- Doğrudan davet: takip ilişkisi olan, bu hafta aynı ligde olan ya da daha önce düello yaptığın kişi (rövanş).
create or replace function public.invite_duel(p_target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c text;
  me_name text;
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  if p_target is null or p_target = uid then
    raise exception 'Kendinle düello yapamazsın.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from follows
                 where (follower_id = uid and followee_id = p_target)
                    or (follower_id = p_target and followee_id = uid))
     and not exists (select 1 from league_members a join league_members b on b.league_id = a.league_id
                     where a.user_id = uid and b.user_id = p_target and a.week = tr_week())
     and not exists (select 1 from duels
                     where (challenger = uid and opponent = p_target) or (challenger = p_target and opponent = uid)) then
    raise exception 'Takipleştiğin, aynı ligde olduğun ya da daha önce düello yaptığın birini çağırabilirsin.' using errcode = 'P0001';
  end if;
  if exists (select 1 from blocks
             where (blocker_id = uid and blocked_id = p_target)
                or (blocker_id = p_target and blocked_id = uid)) then
    raise exception 'Bu kişiyi düelloya çağıramazsın.' using errcode = 'P0001';
  end if;
  -- Çift dokunuş ya da iki cihaz aynı kişiye iki davet açmasın.
  perform pg_advisory_xact_lock(hashtext('duel:' || least(uid, p_target)::text || greatest(uid, p_target)::text));
  if exists (select 1 from duels
             where ((challenger = uid and opponent = p_target) or (challenger = p_target and opponent = uid)) and ends_at > now()) then
    raise exception 'Bu kişiyle düellon sürüyor.' using errcode = 'P0001';
  end if;
  if exists (select 1 from duels where challenger = uid and target = p_target and opponent is null and created_at > now() - interval '7 days') then
    raise exception 'Bu kişiye zaten davet gönderdin.' using errcode = 'P0001';
  end if;
  if exists (select 1 from duels where challenger = p_target and target = uid and opponent is null and created_at > now() - interval '7 days') then
    raise exception 'Bu kişi seni zaten çağırdı. Düello ekranından kabul et.' using errcode = 'P0001';
  end if;

  c := public.create_duel();
  update duels set target = p_target where code = c;

  select username into me_name from profiles where id = uid;
  insert into notifications (user_id, title, body, data) values (
    p_target, 'Düello daveti',
    format('@%s seni 7 günlük düelloya çağırıyor. Kabul edersen hemen başlar.', coalesce(me_name, 'Bir üye')),
    jsonb_build_object('route', '/duel/' || c, 'kind', 'duel_invite'));
  return c;
end $$;
revoke execute on function public.invite_duel(uuid) from public, anon;
grant execute on function public.invite_duel(uuid) to authenticated;

-- Daveti reddet: davet silinir, çağıranın haftalık hakkı geri gelir.
create or replace function public.decline_duel(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  who uuid;
begin
  if uid is null then raise exception 'Önce giriş yap.' using errcode = 'P0001'; end if;
  delete from duels where id = p_id and target = uid and opponent is null returning challenger into who;
  if who is null then return; end if;
  insert into notifications (user_id, title, body, data) values (
    who, 'Düello daveti', uname(uid) || ' bu düelloya katılamıyor. Başka birini çağır.',
    jsonb_build_object('route', '/duel'));
end $$;
revoke execute on function public.decline_duel(bigint) from public, anon;
grant execute on function public.decline_duel(bigint) to authenticated;

-- Düellolarım: bana gelen açık davetler de listelenir (incoming), rakibin kimliği rövanş için döner.
drop function if exists public.my_duels();
create function public.my_duels()
returns table (id bigint, code text, created_at timestamptz, starts_at timestamptz, ends_at timestamptz,
               them_username text, them_avatar text, my_points int, their_points int, them_id uuid, incoming boolean)
language sql stable security definer set search_path = public as $$
  select d.id, d.code, d.created_at, d.starts_at, d.ends_at, p.username, p.avatar_url,
    coalesce((select sum(x.points) from points_ledger x where x.user_id = auth.uid()
              and x.created_at >= d.starts_at and x.created_at < d.ends_at), 0)::int,
    coalesce((select sum(x.points) from points_ledger x where x.user_id = o.uid
              and x.created_at >= d.starts_at and x.created_at < d.ends_at), 0)::int,
    o.uid, d.opponent is null and d.challenger <> auth.uid()
  from duels d
  cross join lateral (select case when d.challenger = auth.uid() then coalesce(d.opponent, d.target) else d.challenger end as uid) o
  left join profiles p on p.id = o.uid
  where (d.challenger = auth.uid() or d.opponent = auth.uid()
         or (d.target = auth.uid() and d.opponent is null
             and not exists (select 1 from blocks b where (b.blocker_id = auth.uid() and b.blocked_id = d.challenger)
                                                       or (b.blocker_id = d.challenger and b.blocked_id = auth.uid()))))
    and (d.opponent is not null or d.created_at > now() - interval '7 days')
  order by coalesce(d.starts_at, d.created_at) desc
  limit 30
$$;
revoke execute on function public.my_duels() from public, anon;
grant execute on function public.my_duels() to authenticated;

-- Biten düelloların sonucunu iki tarafa da bildirir. Zamanlanmış iş 10 dakikada bir çağırır.
create or replace function public.finish_duels() returns int
language plpgsql security definer set search_path = public as $$
declare
  d record;
  a int;
  b int;
  n int := 0;
begin
  for d in select * from duels where ends_at <= now() and result_sent_at is null order by id for update skip locked loop
    select coalesce(sum(points) filter (where user_id = d.challenger), 0), coalesce(sum(points) filter (where user_id = d.opponent), 0)
      into a, b
    from points_ledger
    where user_id in (d.challenger, d.opponent) and created_at >= d.starts_at and created_at < d.ends_at;
    insert into notifications (user_id, title, body, data)
    select s.me,
      case when s.mine > s.theirs then 'Düelloyu kazandın!' when s.mine < s.theirs then 'Düello bitti' else 'Düello berabere' end,
      case when s.mine > s.theirs then format('%s karşısında %s-%s kazandın.', uname(s.them), s.mine, s.theirs)
           when s.mine < s.theirs then format('%s seni %s-%s geçti. Rövanş iste.', uname(s.them), s.theirs, s.mine)
           else format('%s ile %s-%s berabere kaldınız. Rövanş iste.', uname(s.them), s.mine, s.theirs) end,
      jsonb_build_object('route', '/duel', 'kind', 'duel_result')
    from (values (d.challenger, d.opponent, a, b), (d.opponent, d.challenger, b, a)) s (me, them, mine, theirs);
    update duels set result_sent_at = now() where id = d.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.finish_duels() from public, anon, authenticated;

-- ───────────────────────── Lig kuralları ─────────────────────────
alter table public.league_status add column if not exists idle_week date;
-- Kural geriye dönük işlemesin: ilk kez bu haftanın sonunda uygulanır.
update public.league_status set idle_week = public.tr_week() - 7 where idle_week is null and division > 0;

-- Bölge kuralı (lib/league.ts zoneFor ile aynı). Yükselen sayısı en fazla 5 ve grubun en fazla üçte biri:
-- 2 kişilik grupta kimse, 6 kişilikte 2, 15 ve üstünde 5 kişi yükselir.
create or replace function public.league_zone(rnk int, n int, pts int, dv int) returns text
language sql immutable as $$
  select case
    when dv < 3 and rnk <= least(5, n / 3) and pts > 0 then 'up'
    when dv > 0 and (pts = 0 or (n >= 10 and rnk > n - 5)) then 'down'
    else 'stay' end
$$;

create or replace function public.close_week() returns int
language plpgsql security definer set search_path = public as $$
declare
  l record;
  m record;
  res text;
  shield boolean;
  month_start date := date_trunc('month', tr_today())::date;
  names text[] := array['Bronz', 'Gümüş', 'Altın', 'Elmas'];
  closed_count int := 0;
  last_week date := tr_week() - 7;
begin
  for l in select * from leagues where week < tr_week() and not closed order by id for update loop
    for m in
      select x.user_id, x.points, x.rnk, count(*) over () as n from (
        select lm.user_id,
          coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0)::int as points,
          row_number() over (order by coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0) desc, lm.joined_at)::int as rnk
        from league_members lm where lm.league_id = l.id
      ) x
    loop
      res := league_zone(m.rnk, m.n::int, m.points, l.division);
      shield := false;
      if res = 'down' and tier_of(m.user_id) in ('plus', 'max')
         and coalesce((select shield_month from league_status where user_id = m.user_id), '1900-01-01') < month_start then
        res := 'stay';
        shield := true;
        update league_status set shield_month = month_start where user_id = m.user_id;
      end if;
      update league_members set final_rank = m.rnk, final_points = m.points, result = res, shield_used = shield
      where league_id = l.id and user_id = m.user_id;
      update league_status
      set division = l.division + case res when 'up' then 1 when 'down' then -1 else 0 end
      where user_id = m.user_id;
      insert into notifications (user_id, title, body, data) values (
        m.user_id,
        case res when 'up' then 'Yükseldin!' when 'down' then 'Lig sonucu' else 'Lig sonucu' end,
        case
          when res = 'up' then format('%s. oldun, %s ligine yükseldin.', m.rnk, names[l.division + 2])
          when res = 'down' then format('%s. oldun, %s ligine düştün. Bu hafta geri al.', m.rnk, names[l.division])
          when shield then format('%s. oldun. Lig kalkanın seni düşmekten korudu.', m.rnk)
          else format('%s. oldun, %s liginde kaldın.', m.rnk, names[l.division + 1])
        end,
        jsonb_build_object('route', '/league', 'kind', 'league_result')
      );
    end loop;
    update leagues set closed = true where id = l.id;
    closed_count := closed_count + 1;
  end loop;

  -- Geçen hafta hiç puan almayan üye lige hiç girmez, yukarıdaki döngüde görünmez: ayrıca bir lig düşer.
  -- idle_week aynı haftanın iki kez işlenmesini önler. Bu haftanın ligine girmiş üyeye dokunulmaz.
  for m in
    select s.user_id, s.division, s.shield_month from league_status s
    where s.division > 0
      and coalesce(s.idle_week, '1900-01-01') < last_week
      and not exists (select 1 from league_members x where x.user_id = s.user_id and x.week >= last_week)
    for update of s
  loop
    shield := tier_of(m.user_id) in ('plus', 'max') and coalesce(m.shield_month, '1900-01-01') < month_start;
    update league_status set
      idle_week = last_week,
      shield_month = case when shield then month_start else shield_month end,
      division = case when shield then division else division - 1 end
    where user_id = m.user_id;
    insert into notifications (user_id, title, body, data) values (
      m.user_id, 'Lig sonucu',
      case when shield then 'Geçen hafta puan almadın. Lig kalkanın seni düşmekten korudu.'
           else format('Geçen hafta puan almadın, %s ligine düştün. Bir antrenmanla geri dön.', names[m.division]) end,
      jsonb_build_object('route', '/league', 'kind', 'league_result'));
  end loop;
  return closed_count;
end $$;
revoke execute on function public.close_week() from public, anon, authenticated;

create or replace function public.warn_league_zones() returns int
language plpgsql security definer set search_path = public as $$
declare
  m record;
  sent int := 0;
  idle int := 0;
begin
  for m in
    select x.*, league_zone(x.rnk, x.n::int, x.points, x.division) as zone from (
      select lm.user_id, l.division,
        coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0)::int as points,
        row_number() over (partition by l.id order by coalesce((select sum(p.points) from points_ledger p where p.user_id = lm.user_id and p.week = lm.week), 0) desc, lm.joined_at)::int as rnk,
        count(*) over (partition by l.id) as n
      from league_members lm join leagues l on l.id = lm.league_id
      where l.week = tr_week() and not l.closed
    ) x
  loop
    if m.zone = 'stay' then continue; end if;
    insert into notifications (user_id, title, body, data) values (
      m.user_id,
      case m.zone when 'up' then 'Yükselme bölgesindesin' else 'Düşme bölgesindesin' end,
      case m.zone when 'up' then format('%s. sıradasın. Lig bu gece yarısı kapanıyor, yerini koru.', m.rnk)
                  else format('%s. sıradasın. Lig bu gece yarısı kapanıyor, bir antrenman seni kurtarabilir.', m.rnk) end,
      jsonb_build_object('route', '/league')
    );
    sent := sent + 1;
  end loop;
  -- Bu hafta hiç puan almamış, düşebilecek üyeler (henüz bir ligde görünmezler).
  insert into notifications (user_id, title, body, data)
  select s.user_id, 'Ligin tehlikede', 'Bu hafta hiç puan almadın. Lig bu gece yarısı kapanıyor, bir antrenman yerini korur.',
         jsonb_build_object('route', '/league')
  from league_status s
  where s.division > 0
    and not exists (select 1 from league_members x where x.user_id = s.user_id and x.week = tr_week());
  get diagnostics idle = row_count;
  return sent + idle;
end $$;
revoke execute on function public.warn_league_zones() from public, anon, authenticated;

do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('kagainz-duel-finish', '*/10 * * * *', 'select public.finish_duels()');
exception when others then
  raise notice 'pg_cron yok (%). Düello sonucu bildirimi için pg_cron açıp bu bloğu tekrar çalıştır.', sqlerrm;
end $$;
