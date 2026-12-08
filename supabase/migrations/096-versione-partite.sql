-- 096: un numero che cresce a ogni modifica dei dati delle partite.
--
-- Perche' (08/12: Supabase oltre il piano gratuito, egress 110%): l'app a ogni
-- apertura riscaricava tutti gli eventi e le presenze (~550 KB, piu' di mille
-- volte al giorno), anche quando non era cambiato niente. Ora chiede prima
-- versione_partite(): se coincide con quella salvata sul telefono, usa i dati
-- salvati (src/backend.js, partiteConCache).
--
-- Il numero cresce con un trigger per istruzione (non per riga): un import
-- da 200 righe lo alza una volta sola. Nessun dato dei giocatori qui dentro.

create table if not exists public.versione_partite (
  id boolean primary key default true check (id),
  v  bigint not null default 1,
  at timestamptz not null default now()
);
insert into public.versione_partite (id) values (true) on conflict do nothing;
alter table public.versione_partite enable row level security;
revoke all on table public.versione_partite from public, anon, authenticated;

create or replace function public.versione_partite() returns bigint
language sql stable security definer set search_path = public as $$
  select v from public.versione_partite where id
$$;
revoke all on function public.versione_partite() from public, anon;
grant execute on function public.versione_partite() to authenticated;

create or replace function interno.alza_versione_partite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.versione_partite set v = v + 1, at = now() where id;
  return null;
end $$;
revoke all on function interno.alza_versione_partite() from public;

drop trigger if exists versione_partite on public.match_events;
create trigger versione_partite after insert or update or delete or truncate on public.match_events
  for each statement execute function interno.alza_versione_partite();
drop trigger if exists versione_partite on public.match_appearances;
create trigger versione_partite after insert or update or delete or truncate on public.match_appearances
  for each statement execute function interno.alza_versione_partite();
drop trigger if exists versione_partite on public.match_overrides;
create trigger versione_partite after insert or update or delete or truncate on public.match_overrides
  for each statement execute function interno.alza_versione_partite();
