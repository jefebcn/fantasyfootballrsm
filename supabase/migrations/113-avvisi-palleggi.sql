-- =====================================================================
-- 113 · Notifiche dei Palleggi con Tito (sfida 4 di Natale, Alex 17/12)
--
-- Due avvisi a tutti i telefoni iscritti alle notifiche, una volta sola per
-- telefono: «natale-palleggi-apre» (dal 21/12) e «natale-palleggi-ultime»
-- (il 24/12). Il quando lo decide la funzione promemoria
-- (supabase/functions/promemoria/natale.js); qui il chi e il segno.
--
-- Per l'avviso delle ultime ore ogni riga porta il record e la posizione di
-- chi riceve (null se non ha giocato) e il record più alto: le stesse regole
-- della classifica (088), senza le partite di prova. Nessun nome di altri.
--
-- La chiama solo la funzione promemoria col service role: da fuori no.
-- =====================================================================

drop function if exists public.avvisi_palleggi(text);
create function public.avvisi_palleggi(p_tag text)
returns table (endpoint text, p256dh text, auth text, record int, posizione int, primo int)
language sql volatile security definer set search_path = public as $$
  with migliori as (
    select distinct on (p.user_id) p.user_id, p.palleggi, p.fine_at
      from public.natale_palleggi p
     where p.stato = 'valida' and p.palleggi > 0 and not p.prova
     order by p.user_id, p.palleggi desc, p.fine_at
  ), classifica as (
    select m.user_id, m.palleggi, (row_number() over (order by m.palleggi desc, m.fine_at))::int as pos
      from migliori m
  ), chi as (
    select distinct on (s.endpoint) s.endpoint, s.p256dh, s.auth, c.palleggi as record, c.pos as posizione
      from public.push_subscriptions s
      left join classifica c on c.user_id = s.user_id
     where s.failed_at is null and p_tag in ('natale-palleggi-apre', 'natale-palleggi-ultime')
     order by s.endpoint
  ), nuovi as (
    insert into public.avvisi_inviati (tag, endpoint)
    select p_tag, c.endpoint from chi c
    on conflict (tag, endpoint) do nothing
    returning endpoint
  )
  select c.endpoint, c.p256dh, c.auth, c.record, c.posizione, (select max(m.palleggi) from migliori m)::int
    from chi c join nuovi n on n.endpoint = c.endpoint
$$;
revoke execute on function public.avvisi_palleggi(text) from public, anon, authenticated;

-- Controllo (non spedisce e non segna niente): quanti telefoni riceverebbero.
select count(distinct endpoint) as telefoni from public.push_subscriptions where failed_at is null;
