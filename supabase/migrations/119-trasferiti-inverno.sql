-- 119 — La squadra nuova di chi ha cambiato maglia dentro il campionato
-- (src/trasferiti.js). Serve solo al testo degli avvisi dei gol («per il …»):
-- rose, voti e prezzi non cambiano. Si puo' rieseguire.
-- Aprea e Ura sono dati per fatti (RTV, 28/12): il tesseramento apre l'8/1.
-- In produzione dal 2/1/2027 (Alex: «ok database»).
update public.quotazioni q set club = n.club
  from (values ('virtus_24', 'SM Academy U22'), ('trefiori_10', 'SM Academy U22'),
               ('juvenes_11', 'Domagnano'), ('folgore_24', 'Domagnano')) as n (id, club)
 where q.player_id = n.id and q.club is distinct from n.club;
