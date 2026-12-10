-- Kişiye özel program sihirbazında üyenin girdiği bilgiler (kilo, boy, ölçüler, yağ oranı, eksik bölgeler).
-- Üye kendi kaydını yazar; koç panelinde koç okur.
create table if not exists public.program_intakes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.program_intakes enable row level security;

drop policy if exists "program bilgisi gör" on public.program_intakes;
create policy "program bilgisi gör" on public.program_intakes for select
  using (auth.uid() = user_id or public.is_coach());

drop policy if exists "program bilgisi ekle" on public.program_intakes;
create policy "program bilgisi ekle" on public.program_intakes for insert
  with check (auth.uid() = user_id);

drop policy if exists "program bilgisi güncelle" on public.program_intakes;
create policy "program bilgisi güncelle" on public.program_intakes for update
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "program bilgisi sil" on public.program_intakes;
create policy "program bilgisi sil" on public.program_intakes for delete
  using (auth.uid() = user_id);
