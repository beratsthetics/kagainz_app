-- Düelloya arkadaşını doğrudan çağır: takip ettiğin ya da seni takip eden birine
-- 7 günlük düello açar ve ona bildirim gönderir. Davet linki yine çalışır
-- (aynı kod), arkadaş bildirime dokununca /duel/<kod> sayfasında kabul eder.
-- Sınırlar create_duel ile aynıdır (5 açık davet, ücretsizde haftada 1 düello).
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
                    or (follower_id = p_target and followee_id = uid)) then
    raise exception 'Sadece takip ettiğin ya da seni takip eden birini çağırabilirsin.' using errcode = 'P0001';
  end if;
  if exists (select 1 from blocks
             where (blocker_id = uid and blocked_id = p_target)
                or (blocker_id = p_target and blocked_id = uid)) then
    raise exception 'Bu kişiyi düelloya çağıramazsın.' using errcode = 'P0001';
  end if;

  c := public.create_duel();

  select username into me_name from profiles where id = uid;
  insert into notifications (user_id, title, body, data) values (
    p_target, 'Düello daveti',
    format('@%s seni 7 günlük düelloya çağırıyor. Kabul edersen hemen başlar.', coalesce(me_name, 'Bir arkadaşın')),
    jsonb_build_object('route', '/duel/' || c, 'kind', 'duel_invite'));
  return c;
end $$;
revoke execute on function public.invite_duel(uuid) from public, anon;
grant execute on function public.invite_duel(uuid) to authenticated;
