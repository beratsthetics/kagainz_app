-- Kagainz 0041: küfür filtresi. Küfür veya hakaret içeren sohbet mesajları sunucuda reddedilir.
-- Tekrar çalıştırılabilir. Kurallar lib/profanity.ts ile aynıdır (uygulama aynı kontrolü gönderimden önce yapar).
-- Kelime eklemek için: insert into public.blocked_words (word, whole) values (public.profanity_flatten('kelime'), false);
--   whole = true: yalnız kelimenin kendisi; false: bu kökle başlayan her kelime.

-- 1) Yazıyı düzleştirme: küçük harf, ç ğ ö ş ü â î û düz harf, rakam/işaretle yazım (0 1 3 4 5 7 @ $ !) harfe.
--    Küçük "ı" ayrı kalır, "sık" ile "sik" karışmasın.
create or replace function public.profanity_flatten(t text) returns text
language sql immutable as $$
  select lower(translate(t, 'çğöşüâîûÇĞÖŞÜÂÎÛİI013457@$!', 'cgosuaiucgosuaiuiioieastasi'))
$$;

-- 2) Kelime listesi. Kullanıcılar okuyamaz; yalnızca aşağıdaki fonksiyonlar kullanır.
create table if not exists public.blocked_words (
  word text primary key,
  whole boolean not null default false,
  skel text generated always as (regexp_replace(word, '[aeiouı]', '', 'g')) stored
);
alter table public.blocked_words enable row level security;
revoke all on public.blocked_words from anon, authenticated;

insert into public.blocked_words (word, whole)
select public.profanity_flatten(w), whole from (values
  ('amk', true),
  ('amq', true),
  ('aq', true),
  ('mk', true),
  ('mq', true),
  ('sg', true),
  ('oç', true),
  ('amına', false),
  ('aminakoy', false),
  ('amcık', false),
  ('amcik', false),
  ('amcuk', false),
  ('siktir', false),
  ('siktiğ', false),
  ('sikerim', false),
  ('sikeyim', false),
  ('sikiyim', false),
  ('sikicem', false),
  ('sikik', false),
  ('sikim', false),
  ('sikko', false),
  ('sikiş', true),
  ('yarak', true),
  ('yarra', false),
  ('yarağ', false),
  ('dalyarak', false),
  ('dalyarrak', false),
  ('dallama', false),
  ('taşak', false),
  ('taşşak', false),
  ('daşak', false),
  ('daşşak', false),
  ('götü', true),
  ('götün', true),
  ('götüm', true),
  ('göte', true),
  ('götüne', true),
  ('götünü', true),
  ('götveren', false),
  ('götlek', false),
  ('götoş', false),
  ('godoş', false),
  ('orospu', false),
  ('orosbu', false),
  ('oruspu', false),
  ('pezevenk', false),
  ('pezeveng', false),
  ('kahpe', false),
  ('kaltak', false),
  ('sürtük', false),
  ('fahişe', false),
  ('ibne', false),
  ('puşt', true),
  ('gavat', false),
  ('yavşak', false),
  ('şerefsiz', false),
  ('haysiyetsiz', false),
  ('gerizekalı', false),
  ('gerizekali', false),
  ('piçlik', false),
  ('bacını', true),
  ('avradını', true),
  ('ananısik', false),
  ('fuck', false),
  ('motherfuck', false),
  ('shit', false),
  ('bitch', false),
  ('bastard', false),
  ('asshole', false),
  ('cunt', false),
  ('whore', false),
  ('dick', true)
) as v(w, whole)
on conflict (word) do update set whole = excluded.whole;

-- 3) Kontrol: her kelime harf dışı işaretlerden temizlenir, tek harfli kelimeler birleşir ("s i k t i r").
--    Listede aynısı (whole) ya da başlangıcı (kök) varsa engellenir; tekrarlanan harfler teke indirilmiş
--    hâli de denenir ("kufuuur"). Harf arasına * . _ - konmuşsa ("k*fur") sesli harfsiz iskelet karşılaştırılır.
create or replace function public.has_profanity(body text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  raw text;
  clean text;
  buf text := '';
  toks text[] := '{}';
  masks boolean[] := '{}';
  i int;
  tok text;
  col text;
  sk text;
begin
  if body is null or body = '' then return false; end if;
  foreach raw in array regexp_split_to_array(public.profanity_flatten(body), '\s+') loop
    clean := regexp_replace(raw, '[^a-zı]', '', 'g');
    continue when clean = '';
    if char_length(clean) = 1 then
      buf := buf || clean;
      continue;
    end if;
    if char_length(buf) >= 2 then
      toks := toks || buf;
      masks := masks || false;
    end if;
    buf := '';
    toks := toks || clean;
    masks := masks || (raw ~ '[a-zı][*._#+?-]+[a-zı]');
  end loop;
  if char_length(buf) >= 2 then
    toks := toks || buf;
    masks := masks || false;
  end if;

  for i in 1 .. coalesce(array_length(toks, 1), 0) loop
    tok := toks[i];
    col := regexp_replace(tok, '(.)\1+', '\1', 'g');
    sk := regexp_replace(tok, '[aeiouı]', '', 'g');
    if exists (
      select 1 from public.blocked_words b
      where (b.whole and (tok = b.word or col = b.word))
         or (not b.whole and (starts_with(tok, b.word) or starts_with(col, b.word)))
         or (masks[i] and char_length(b.skel) >= 3
             and ((b.whole and sk = b.skel) or (not b.whole and starts_with(sk, b.skel))))
    ) then
      return true;
    end if;
  end loop;
  return false;
end $$;

-- 4) Sohbet mesajları ve koç mesajları: yazarken ve düzenlerken.
create or replace function public.block_profanity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.has_profanity(new.body) then
    raise exception 'Bu mesaj gönderilemez. Küfür ve hakaret içeren mesajlara izin verilmiyor.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists block_profanity on public.messages;
create trigger block_profanity before insert or update of body on public.messages
  for each row execute function public.block_profanity();
drop trigger if exists block_profanity on public.coach_messages;
create trigger block_profanity before insert or update of body on public.coach_messages
  for each row execute function public.block_profanity();
