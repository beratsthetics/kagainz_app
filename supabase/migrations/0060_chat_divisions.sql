-- Sohbette ismin yanındaki lig rozeti: verilen kişilerin lig seviyesi (Gümüş ve üstü).
-- league_status satırını herkes sadece kendisi için görür; bu fonksiyon yalnızca seviyeyi döndürür.
-- Sıralamada gizli olan kişinin ligi başkasına verilmez.
create or replace function public.chat_divisions(p_users uuid[])
returns table (user_id uuid, division smallint)
language sql stable security definer set search_path = public as $$
  select s.user_id, s.division
  from league_status s
  left join leaderboard l on l.user_id = s.user_id
  where s.user_id = any (p_users[1:200])
    and s.division > 0
    and (s.user_id = auth.uid() or coalesce(l.visible, true));
$$;
revoke execute on function public.chat_divisions(uuid[]) from public, anon;
grant execute on function public.chat_divisions(uuid[]) to authenticated;
