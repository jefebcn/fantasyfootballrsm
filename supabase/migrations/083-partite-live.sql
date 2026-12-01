-- =====================================================================
-- 083 — Le partite del campionato in diretta (Alex, 01/12/2026)
--
-- Si può rieseguire.
--
-- Durante la partita la FSGC aggiorna la sua pagina: punteggio, formazioni
-- titolari, marcatori, assist e cartellini col minuto (verificato il 01/12
-- sulle tre partite delle 21:15). Il turno delle storie dei gol
-- (scripts/gol-in-diretta.py --live) la legge ogni 15 secondi e scrive qui
-- quello che vede, una riga per partita del CAMPIONATO (niente coppa, niente
-- futsal).
--
-- L'app ne fa i fantapunti PROVVISORI, «se finisse adesso», con lo stesso
-- motore dei voti. Solo da vedere: voti, classifiche e giornate restano
-- quelli del referto ufficiale, che entra in lega come sempre; appena una
-- partita ha il referto in lega, la riga di qui non si guarda più.
--
-- Chi scrive: soltanto il turno dei gol, con la chiave di servizio (che non
-- passa dalle regole di riga). Chi legge: tutti, anche senza account,
-- perché sono gli stessi dati pubblici del sito della federazione.
-- =====================================================================

create table if not exists public.partite_live (
  giornata int not null check (giornata between 1 and 60),
  casa text not null check (casa ~ '^[a-z0-9_]{2,30}$'),
  ospite text not null check (ospite ~ '^[a-z0-9_]{2,30}$'),
  gc int check (gc between 0 and 99),
  go int check (go between 0 and 99),
  -- come lo scrive la FSGC sopra il risultato: 'live' in corso, 'finished' concluso
  stato text not null default 'live' check (stato in ('live', 'finished')),
  -- il referto parziale, nello stesso formato di src/eventi-dati.js:
  -- { titolari: [[...casa], [...ospite]], eventi: [[giocatore, minuto, tipo]], cambi: [[dentro, fuori, minuto]] }
  referto jsonb not null default '{}'::jsonb check (jsonb_typeof(referto) = 'object' and pg_column_size(referto) < 20000),
  aggiornato_at timestamptz not null default now(),
  primary key (giornata, casa, ospite)
);

create index if not exists partite_live_aggiornato on public.partite_live (aggiornato_at desc);

alter table public.partite_live enable row level security;

drop policy if exists partite_live_leggi on public.partite_live;
create policy partite_live_leggi on public.partite_live
  for select to anon, authenticated using (true);

-- nessuna regola di scrittura: senza la chiave di servizio non si scrive
revoke all on public.partite_live from public, anon, authenticated;
grant select on public.partite_live to anon, authenticated;

comment on table public.partite_live is
  'Partite del campionato in diretta dalla FSGC (083): le scrive solo il turno dei gol, l''app ne fa i fantapunti provvisori. Solo da vedere: conta il referto.';
