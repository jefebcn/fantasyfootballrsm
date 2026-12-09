-- =====================================================================
-- 099 — Sfida di Natale 2, «Il Colpo» (Alex, 09/12/2026)
--
-- Si può rieseguire.
--
-- Calcio, 13ª giornata. Un solo pacco con 3 giocatori a sorpresa, se ne
-- tiene uno: è il tuo colpo. Vince chi ha il giocatore con più fantapunti
-- nella 13ª; a pari punti chi ha scelto prima. Premio: un cappellino.
--
-- Usa le tabelle e le funzioni della sfida 1 (085): il pacco unico è il
-- reparto 'A' di natale_pacchi. Apre subito e chiude con la formazione della
-- 13ª (matchday_locks: ven 11/12 alle 21:05, prima di Juvenes–Academy).
--
-- Gruppo (calcolato il 09/12 col motore del gioco, referti fino alla 12ª):
-- i 30 migliori per media fantapunti, tutti i ruoli, almeno 6 voti, in
-- campo nell'11ª o nella 12ª, squadra in campo nella 13ª, senza i 5
-- espulsi della 12ª.
--
-- La classifica: per la sfida 2 basta una scelta (le altre ne vogliono 3).
-- =====================================================================

insert into public.natale_sfide (sfida, nome, apre_at, chiude_at) values
  (2, 'Il Colpo', '2026-12-09T11:00:00Z', '2026-12-11T20:05:00Z')
on conflict (sfida) do update set nome = excluded.nome, apre_at = excluded.apre_at, chiude_at = excluded.chiude_at;

insert into public.natale_gruppo (sfida, reparto, carta)
select 2, 'A', unnest(array[
  'folgore_23','folgore_12','trefiori_24','cosmos_23','pennarossa_24','trefiori_25','virtus_5','trefiori_9','trefiori_7','trepenne_8',
  'folgore_14','cailungo_13','trepenne_9','cailungo_27','folgore_1','lafiorita_11','lafiorita_21','virtus_9','trefiori_23','lafiorita_14',
  'cosmos_19','virtus_15','folgore_21','trepenne_4','trefiori_5','virtus_21','lafiorita_17','murata_18','faetano_14','trefiori_4'])
on conflict do nothing;

create or replace function public.natale_classifica(p_sfida int)
returns table (user_id text, nome text, porta text, difesa text, attacco text, finito_at timestamptz, mio boolean)
language sql stable security definer set search_path = public as $$
  with chiusa as (select now() >= chiude_at as si from public.natale_sfide where sfida = p_sfida),
  righe as (
    select p.user_id,
           max(p.scelta) filter (where p.reparto = 'P') as porta,
           max(p.scelta) filter (where p.reparto = 'D') as difesa,
           max(p.scelta) filter (where p.reparto = 'A') as attacco,
           max(p.scelto_at) as finito_at
      from public.natale_pacchi p
     where p.sfida = p_sfida and p.scelta is not null
     group by p.user_id
    having count(*) = case when p_sfida = 2 then 1 else 3 end
  )
  select r.user_id, coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), r.porta, r.difesa, r.attacco, r.finito_at,
         r.user_id = public.current_user_id()
    from righe r left join public.profiles pr on pr.id = r.user_id
   where (select si from chiusa) or r.user_id = public.current_user_id()
$$;

revoke all on function public.natale_classifica(int) from public, anon;
grant execute on function public.natale_classifica(int) to authenticated;
