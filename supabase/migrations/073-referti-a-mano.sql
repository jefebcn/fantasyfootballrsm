-- 073 · Le partite che il Giudice Dati ha corretto a mano.
--
-- Il 29/11 quattro partite della 10ª erano in lega a metà: l'app le aveva
-- caricate durante la partita, quando il referto FSGC aveva solo i gol, e poi
-- non le aggiornava più. Un referto cambiato si riscriveva solo col tasto
-- del Giudice, perché la differenza poteva essere una sua correzione e
-- quella non va cancellata senza che lui lo decida.
--
-- Da qui l'app sa quali partite il Giudice ha toccato a mano (presenze o
-- eventi, dalla schermata Giudice Dati): quelle restano col tasto, tutte le
-- altre si aggiornano da sole all'apertura (src/state.js, aggiornaDaSoli).
-- Le correzioni stabili ai referti stanno in data/eccezioni-referti.json.
--
-- Si legge e si scrive solo da Giudice. Regole come in docs/DATABASE-VELOCE.md:
-- la funzione dentro (select ...), niente FOR ALL.

create table if not exists public.referti_a_mano (
  match_id text primary key,
  at timestamptz not null default now(),
  by_user text default public.current_user_id()
);
alter table public.referti_a_mano enable row level security;
revoke all on public.referti_a_mano from anon;
grant select, insert, update, delete on public.referti_a_mano to authenticated;

drop policy if exists referti_a_mano_select on public.referti_a_mano;
drop policy if exists referti_a_mano_insert on public.referti_a_mano;
drop policy if exists referti_a_mano_update on public.referti_a_mano;
drop policy if exists referti_a_mano_delete on public.referti_a_mano;
create policy referti_a_mano_select on public.referti_a_mano for select to authenticated using ((select public.is_judge()));
create policy referti_a_mano_insert on public.referti_a_mano for insert to authenticated with check ((select public.is_judge()));
create policy referti_a_mano_update on public.referti_a_mano for update to authenticated using ((select public.is_judge())) with check ((select public.is_judge()));
create policy referti_a_mano_delete on public.referti_a_mano for delete to authenticated using ((select public.is_judge()));
