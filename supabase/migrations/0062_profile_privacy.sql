-- Kagainz 0062: üye, başkasının profilinde yalnız herkese açık alanları okur. Tekrar çalıştırılabilir.
-- Önce 0045 çalışmış olmalı. Uygulamanın bu dosyayla gelen sürümü yayındayken çalıştır: eski sürüm sohbette
-- profilin bütün sütunlarını istediği için hata alır.
--
-- Öncesi: giriş yapan herkes diğer üyelerin susturma süresini, davet edenini, influencer kodunu, hediye süresini ve
-- mağaza/koç paketini okuyabiliyordu. Sonrası: bu alanlar yalnız üyenin kendisine (my_profile) ve koça
-- (coach_profile) döner.

-- Misafire de aynı sütunlar verilir ama satır dönmez (0043 kuralı yalnız üyelere); verilmezse misafirin okuduğu
-- sohbet sorgusu izin hatasıyla tümden boş gelir.
revoke select on public.profiles from anon, authenticated;
grant select (id, username, avatar_url, tier, role, xp, created_at) on public.profiles to anon, authenticated;

create or replace function public.my_profile() returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid()
$$;
revoke execute on function public.my_profile() from anon, public;
grant execute on function public.my_profile() to authenticated;

create or replace function public.coach_profile(p_user uuid) returns setof public.profiles
language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = p_user and public.is_coach()
$$;
revoke execute on function public.coach_profile(uuid) from anon, public;
grant execute on function public.coach_profile(uuid) to authenticated;

-- Sohbette GIF gönderme yok; kilidi, "GIF açıldı" bildirimi ve panel satırı da olmasın.
delete from public.chat_feature_levels where feature = 'gif';
