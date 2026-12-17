-- Paket iki kaynaktan gelir: mağaza aboneliği (RevenueCat webhook'u) ve koçun panelden elle verdiği paket.
-- Önceden ikisi de profiles.tier'a doğrudan yazıyordu; mağazadan gelen her olay koçun verdiği paketi
-- geri alabiliyordu. Artık ikisi ayrı tutulur ve geçerli paket (profiles.tier) ikisinden yüksek olanıdır.

alter table public.profiles
  add column if not exists store_tier public.tier not null default 'free',
  add column if not exists coach_tier public.tier not null default 'free';

-- Mevcut paketleri kaynağına göre ayır: mağaza olayı olan üyeninki mağazadan, olmayanınki koçtan gelmiştir.
-- Yalnız ilk çalıştırmada (iki sütun da boşken) yapılır; dosya ikinci kez çalışsa da bozmaz.
update public.profiles p set store_tier = p.tier
  where p.tier <> 'free' and p.store_tier = 'free' and p.coach_tier = 'free' and exists (select 1 from public.revenue_events r where r.user_id = p.id);
update public.profiles p set coach_tier = p.tier
  where p.tier <> 'free' and p.store_tier = 'free' and p.coach_tier = 'free' and not exists (select 1 from public.revenue_events r where r.user_id = p.id);

create or replace function public.higher_tier(a public.tier, b public.tier) returns public.tier
language sql immutable as $$
  select case when public.tier_rank(a) >= public.tier_rank(b) then a else b end
$$;

-- Koç paketi: yalnız koçun verdiği kısmı değiştirir. 'free' koçun verdiğini kaldırır; mağaza paketi kalır.
-- Geçerli paketi döndürür.
drop function if exists public.set_member_tier(uuid, public.tier);
create function public.set_member_tier(target uuid, new_tier public.tier) returns public.tier
language plpgsql security definer set search_path = public as $$
declare result public.tier;
begin
  if not public.is_coach() then raise exception 'Sadece koçlar paket değiştirebilir'; end if;
  update public.profiles
    set coach_tier = new_tier, tier = public.higher_tier(store_tier, new_tier)
    where id = target
    returning tier into result;
  return result;
end $$;
revoke execute on function public.set_member_tier(uuid, public.tier) from anon, public;
grant execute on function public.set_member_tier(uuid, public.tier) to authenticated;

-- Mağaza paketi: yalnız RevenueCat fonksiyonu (service role) çağırır. only_upgrade: uygulamadan gelen
-- eşitlemede mağaza paketi yalnız yükseltilir; düşürme webhook olayıyla olur. Geçerli paketi döndürür.
create or replace function public.apply_store_tier(target uuid, new_tier public.tier, only_upgrade boolean default false)
returns public.tier
language plpgsql security definer set search_path = public as $$
declare result public.tier;
begin
  update public.profiles
    set store_tier = case when only_upgrade then public.higher_tier(store_tier, new_tier) else new_tier end,
        tier = public.higher_tier(coach_tier, case when only_upgrade then public.higher_tier(store_tier, new_tier) else new_tier end)
    where id = target
    returning tier into result;
  return result;
end $$;
revoke execute on function public.apply_store_tier(uuid, public.tier, boolean) from anon, public, authenticated;
grant execute on function public.apply_store_tier(uuid, public.tier, boolean) to service_role;
