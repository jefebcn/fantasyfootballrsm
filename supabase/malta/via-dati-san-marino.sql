-- FantaTitano Malta: via i dati di San Marino arrivati con le migrazioni (8/12).
-- Solo nel database DI MALTA (fantatitano-malta, apvoylnsnrdxdjwqxjtx), una volta.
--
-- Le migrazioni copiate da San Marino hanno portato anche qualche riga di dati
-- sammarinesi: listino, giornate, una presenza, Coppa, giochi di Natale, futsal.
-- A Malta non servono e alcune si vedrebbero (Natale, Coppa) o si
-- confonderebbero con le partite maltesi (gli id md4_m4... sono gli stessi).
-- Listino e giornate di Malta: supabase/malta/campionato.sql (dopo questo file).
--
-- NON si toccano le tabelle chill_* (app Chill Sander di Alex, che vive in
-- questo stesso progetto) ne' altro che non sia elencato qui.

begin;

-- calcio: presenze ed eventi di giocatori che non sono di Malta (i club maltesi hanno altri id)
delete from public.match_events where club_id in ('academy', 'cailungo', 'cosmos', 'domagnano', 'faetano', 'fiorentino', 'folgore', 'juvenes', 'lafiorita', 'libertas', 'murata', 'pennarossa', 'sangiovanni', 'trefiori', 'trepenne', 'virtus');
delete from public.match_appearances where club_id in ('academy', 'cailungo', 'cosmos', 'domagnano', 'faetano', 'fiorentino', 'folgore', 'juvenes', 'lafiorita', 'libertas', 'murata', 'pennarossa', 'sangiovanni', 'trefiori', 'trepenne', 'virtus');

-- Coppa Titano e giochi di Natale di San Marino (a Malta nascosti)
delete from public.coppa_formazioni;
delete from public.coppa_turni;
delete from public.natale_pacchi;
delete from public.natale_gruppo;
delete from public.natale_sfide;

-- futsal di San Marino (a Malta il futsal arriva dopo, con i suoi dati)
delete from public.futsal_quotazioni;
delete from public.futsal_giocatori;
delete from public.futsal_lock;

commit;
