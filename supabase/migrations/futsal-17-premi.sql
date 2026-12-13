-- futsal-17 · I premi delle classifiche del FantaFutsal (Alex, 10/12)
--
-- Il riquadro «Premi» della classifica generale, delle tre Serie e della Coppa
-- FantaFutsal era fisso nel codice («Premi in arrivo a breve»): adesso li scrive
-- chi amministra, dalla console (Leghe → Premi futsal), anche dal telefono.
-- Una riga per classifica e posto; «offerto_da» è chi mette in palio il premio
-- (un locale, uno sponsor). I premi delle leghe pubbliche restano dove sono
-- (futsal_leghe.premi).
--
-- Regole veloci (docs/DATABASE-VELOCE.md): una regola per azione, niente FOR ALL,
-- is_admin() dentro una select. La tabella è minuscola (al massimo 50 righe):
-- basta la chiave primaria.

create table if not exists public.futsal_premi (
  classifica text not null check (classifica in ('generale', 'guaita', 'cesta', 'montale', 'coppa')),
  posto smallint not null check (posto between 1 and 10),
  premio text not null check (char_length(btrim(premio)) between 1 and 120),
  offerto_da text check (offerto_da is null or char_length(offerto_da) <= 80),
  aggiornato_at timestamptz not null default now(),
  primary key (classifica, posto)
);

alter table public.futsal_premi enable row level security;

drop policy if exists futsal_premi_read on public.futsal_premi;
create policy futsal_premi_read on public.futsal_premi for select to anon, authenticated using (true);

drop policy if exists futsal_premi_ins on public.futsal_premi;
create policy futsal_premi_ins on public.futsal_premi for insert to authenticated
  with check ((select public.is_admin()));

drop policy if exists futsal_premi_upd on public.futsal_premi;
create policy futsal_premi_upd on public.futsal_premi for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists futsal_premi_del on public.futsal_premi;
create policy futsal_premi_del on public.futsal_premi for delete to authenticated
  using ((select public.is_admin()));

grant select on public.futsal_premi to anon, authenticated;
grant insert, update, delete on public.futsal_premi to authenticated;
