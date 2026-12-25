-- 118 — «Titano Open Season Second Half» parte dalla 15ª e non piu' dalla 16ª
-- (Alex, 25/12: «si comincia dalla 15 giornata», «ok database»). Gia' in
-- produzione dal 25/12. Si puo' rieseguire.
update public.leagues set dalla_giornata = 15
 where id = '7c438f2f-77d8-4b59-bc0e-585175571dfd' and dalla_giornata = 16;
