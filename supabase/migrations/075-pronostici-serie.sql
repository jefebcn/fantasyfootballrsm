-- 075 · Pronostici: la serie col fuocherello (Alex, 29/11).
--
-- La classifica (071) aggiunge due colonne:
--  - serie: quante giornate di fila, contando all'indietro dall'ultima
--    finita, sono state «giuste»;
--  - record: la serie piu' lunga della stagione.
-- Una giornata e' giusta se i segni indovinati sono almeno la meta' delle sue
-- partite con un risultato. Un pronostico non fatto conta come sbagliato,
-- quindi saltare una giornata spegne la serie.
--
-- La giornata ancora in corso (p_in_corso, la dice l'app: e' chiusa ma non ha
-- ancora tutti i risultati) da' gia' i punti, e la classifica si muove a ogni
-- risultato del weekend; per la serie conta solo quando e' finita, cosi' il
-- fuoco non si spegne il sabato per una partita che si gioca la domenica.
--
-- Stesse garanzie della 071: contano solo le giornate chiuse, i pronostici
-- degli altri non escono mai riga per riga, chi passa risultati falsi cambia
-- solo la classifica che vede lui. La firma vecchia (tre argomenti) se ne va:
-- la nuova ha il quarto con un default, e le app non ancora aggiornate che
-- chiamano con tre argomenti trovano questa. Si puo' rieseguire.

drop function if exists public.pronostici_classifica(jsonb, uuid, int);
drop function if exists public.pronostici_classifica(jsonb, uuid, int, int);

create function public.pronostici_classifica(p_risultati jsonb, p_lega uuid default null, p_limite int default 50, p_in_corso int default null)
returns table (user_id text, nome text, punti int, segni int, esatti int, giocate int, posto int, mio boolean, serie int, record int)
language sql stable security definer set search_path = public as $$
  with ris as (
    select (e->>'g')::int as g, e->>'c' as c, e->>'o' as o, (e->>'gc')::int as gc, (e->>'go')::int as go
      from jsonb_array_elements(case when jsonb_typeof(p_risultati) = 'array' then p_risultati else '[]'::jsonb end) e
     where (e->>'g') ~ '^\d+$' and (e->>'gc') ~ '^\d+$' and (e->>'go') ~ '^\d+$'
       and (e->>'g')::int in (select public.giornate_chiuse())
  ), chi as (
    select lm.user_id from public.league_members lm
     where lm.league_id = p_lega and p_lega in (select public.mie_leghe())
  ), fatti as (
    select p.user_id, r.g,
           (p.segno = case when r.gc > r.go then '1' when r.gc < r.go then '2' else 'X' end) as segno_ok,
           (p.gol_casa = r.gc and p.gol_ospite = r.go) as esatto_ok
      from public.pronostici p
      join ris r on r.g = p.matchday and r.c = p.casa and r.o = p.ospite
     where p_lega is null or p.user_id in (select chi.user_id from chi)
  ), conti as (
    select f.user_id,
           count(*) filter (where f.segno_ok) as segni,
           count(*) filter (where f.esatto_ok) as esatti,
           count(*) as giocate
      from fatti f group by f.user_id
  ), giornate as (
    -- le giornate finite, dalla piu' recente (k = 1)
    select r.g, count(*) as partite, row_number() over (order by r.g desc) as k
      from ris r where r.g is distinct from p_in_corso group by r.g
  ), esiti as (
    select c.user_id, gi.k,
           coalesce((select count(*) filter (where f.segno_ok) from fatti f where f.user_id = c.user_id and f.g = gi.g), 0) * 2 >= gi.partite as giusta
      from conti c cross join giornate gi
  ), serie as (
    select e.user_id,
           coalesce(min(e.k) filter (where not e.giusta) - 1, max(e.k), 0)::int as serie
      from esiti e group by e.user_id
  ), isole as (
    select e.user_id, e.k - row_number() over (partition by e.user_id order by e.k) as isola
      from esiti e where e.giusta
  ), record as (
    select z.user_id, max(z.n)::int as record
      from (select i.user_id, i.isola, count(*) as n from isole i group by i.user_id, i.isola) z
     group by z.user_id
  ), punti as (
    select c.*, (c.segni + 2 * c.esatti)::int as pt,
           rank() over (order by c.segni + 2 * c.esatti desc, c.esatti desc) as pos
      from conti c
  )
  select x.user_id, coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), x.pt, x.segni::int, x.esatti::int, x.giocate::int, x.pos::int,
         x.user_id = public.current_user_id(),
         coalesce(s.serie, 0), coalesce(rc.record, 0)
    from punti x
    left join public.profiles pr on pr.id = x.user_id
    left join serie s on s.user_id = x.user_id
    left join record rc on rc.user_id = x.user_id
   where x.pos <= greatest(1, least(coalesce(p_limite, 50), 200)) or x.user_id = public.current_user_id()
   order by x.pos, pr.display_name
$$;

revoke all on function public.pronostici_classifica(jsonb, uuid, int, int) from public, anon;
grant execute on function public.pronostici_classifica(jsonb, uuid, int, int) to authenticated;
