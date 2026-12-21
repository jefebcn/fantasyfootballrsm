-- =====================================================================
-- 116 — Due referti della 14ª completati dalla FSGC dopo la chiusura
--
-- Stesso schema della 054: UN blocco tutto-o-niente, si può rieseguire
-- (la seconda volta non trova più niente da correggere).
--
-- COSA ERA SUCCESSO (21/12, segnalazione su Instagram: «dal tabellino lahrach
-- ha fatto assist»). La 14ª è stata congelata alle 10:13; l'import delle 10:26
-- ha completato due referti, ma la lega aveva già la versione di prima:
--   Faetano-Virtus (md14_m6): al 64' Lahrach (virtus_10) entra per Lisanti
--       (virtus_19). Il cambio mancava: Lahrach aveva l'assist del 91' ma non
--       risultava entrato (S.V. invece di 7,25, titolare in 4 formazioni),
--       Lisanti risultava in campo 90'. L'assist di Borioni (virtus_26)
--       all'88' è sparito dal referto: quel gol è un autogol di Bertuccini.
--   Academy-Murata (md14_m4): all'86' entra Zavoli (academy_30) per
--       G. Molinari (academy_16), non Mularoni (che era entrato al 46').
-- src/eventi-dati.js è già allineato al sito FSGC.
--
-- COSA FA: riapre per un momento le giornate chiuse, corregge le due
-- partite e le richiude identiche. Voti, punti e classifiche si
-- ricalcolano da soli. Applicata il 21/12 (Alex: «si procedi ok database»).
-- =====================================================================

do $correzione$
begin
  drop table if exists chiuse;
  create temp table chiuse on commit drop as
    select * from public.matchday_status where status = 'frozen';
  delete from public.matchday_status where status = 'frozen';

  -- Faetano-Virtus: Lahrach entra al 64' per Lisanti
  update public.match_appearances set minutes_played = 64
   where match_id = 'md14_m6' and player_id = 'virtus_19' and minutes_played = 90;
  insert into public.match_appearances (match_id, player_id, club_id, started, minutes_played, entered_at)
  select 'md14_m6', 'virtus_10', 'virtus', false, 26, 64
   where not exists (select 1 from public.match_appearances
                      where match_id = 'md14_m6' and player_id = 'virtus_10');
  -- l'88' è un autogol: niente assist di Borioni
  delete from public.match_events
   where match_id = 'md14_m6' and player_id = 'virtus_26' and type = 'assist' and minute = 88;

  -- Academy-Murata: Zavoli entra all'86'
  insert into public.match_appearances (match_id, player_id, club_id, started, minutes_played, entered_at)
  select 'md14_m4', 'academy_30', 'academy', false, 4, 86
   where not exists (select 1 from public.match_appearances
                      where match_id = 'md14_m4' and player_id = 'academy_30');

  insert into public.matchday_status select * from chiuse
  on conflict (matchday) do update set status = excluded.status;
end $correzione$;

-- controllo: deve uscire 26 / 64 / 0 / 4 / giornate chiuse come prima (14)
select
  (select minutes_played from public.match_appearances where match_id = 'md14_m6' and player_id = 'virtus_10') as lahrach_minuti,
  (select minutes_played from public.match_appearances where match_id = 'md14_m6' and player_id = 'virtus_19') as lisanti_minuti,
  (select count(*) from public.match_events where match_id = 'md14_m6' and player_id = 'virtus_26' and type = 'assist') as assist_borioni,
  (select minutes_played from public.match_appearances where match_id = 'md14_m4' and player_id = 'academy_30') as zavoli_minuti,
  (select count(*) from public.matchday_status where status = 'frozen') as giornate_chiuse;
