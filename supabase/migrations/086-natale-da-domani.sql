-- =====================================================================
-- 086 — Scarta i Regali apre il 3/12 alle 12 (Alex, 02/12/2026)
--
-- Si può rieseguire.
--
-- «Da domani da mezzogiorno, non adesso»: la prima sfida di Natale apre il
-- 3 dicembre alle 12 ora italiana (11:00 UTC), come il riquadro nell'app
-- (src/natale.js, DAL). La chiusura resta quella della 13ª del futsal.
-- I pacchi già aperti il 2/12 restano dove sono.
-- =====================================================================

update public.natale_sfide
   set apre_at = '2026-12-03T11:00:00Z'
 where sfida = 1;
