-- =====================================================================
-- 117 — Mercato d'inverno 2027 (Alex, 25/12: «ok database»)
--
-- Si puo' rieseguire. Due finestre del mercato di riparazione (039): la prima
-- per cambiare chi e' partito, prima della 15a; la seconda a tesseramento
-- FSGC chiuso (8-31 gennaio, art. 31), prima della 20a.
-- Le finestre sono gia' in produzione dal 25/12.
-- =====================================================================
insert into public.finestre_mercato (nome, inizio, fine)
select v.nome, v.inizio::timestamptz, v.fine::timestamptz from (values
  ('Mercato di riparazione', '2027-01-04 09:00+01', '2027-01-09 14:50+01'),
  ('Mercato di riparazione', '2027-02-01 09:00+01', '2027-02-06 14:50+01')) v(nome, inizio, fine)
where not exists (select 1 from public.finestre_mercato f where f.inizio = v.inizio::timestamptz);

-- I nuovi arrivi della Libertas nel listino del negozio: quotazione minima di
-- ruolo, come tutti quelli senza valore di mercato (src/data.js).
insert into public.quotazioni (player_id, ruolo, quotazione, nome, club) values
  ('libertas_24', 'C', 5, 'Gheller L.', 'Libertas'),
  ('libertas_25', 'C', 5, 'Rama A.', 'Libertas'),
  ('libertas_26', 'A', 6, 'Ugolini E.', 'Libertas'),
  ('libertas_27', 'D', 5, 'Arlotti D.', 'Libertas')
on conflict (player_id) do update
  set ruolo = excluded.ruolo, quotazione = excluded.quotazione, nome = excluded.nome, club = excluded.club;
