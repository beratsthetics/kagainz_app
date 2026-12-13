-- Profil üzerinden (mesajsız) kullanıcı şikayeti.
-- 0002'deki fill_report, message_id boşken reported_user_id'yi de boşaltıyordu; artık sadece
-- mesaj şikayetinde doldurur. Aynı kişiyi aynı kişi bir kez (açıkken) profil üzerinden şikayet edebilir.
create or replace function public.fill_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.message_id is not null then
    select m.user_id, m.body into new.reported_user_id, new.body_snapshot from public.messages m where m.id = new.message_id;
  end if;
  return new;
end $$;

create unique index if not exists reports_profile_once
  on public.reports (reporter_id, reported_user_id)
  where message_id is null and status = 'open';

-- Mesajsız şikayette kişi zorunlu ve kendini şikayet edemez.
alter table public.reports drop constraint if exists reports_target_check;
alter table public.reports add constraint reports_target_check
  check ((message_id is not null or reported_user_id is not null) and reported_user_id is distinct from reporter_id) not valid;
