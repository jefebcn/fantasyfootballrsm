-- =====================================================================
-- FUTSAL 18 — «Voti arrivati» sul telefono (Alex, 15/12/2026)
--
-- Quando tutti i referti ufficiali di una giornata sono nell'app, chi ha una
-- formazione in vigore per quella giornata riceve un avviso con il migliore
-- della sua squadra. Il «quando» lo decide scripts/avvisi-futsal.mjs (stessa
-- regola di «Giornata finita» del calcio), i voti li calcola lui con il
-- motore dell'app, il testo lo scrive supabase/functions/promemoria/voti-futsal.js.
--
-- Qui solo il «chi», una volta sola: si riusa avvisi_inviati (052) con il tag
-- 'futsal-voti-N', segnato nella stessa istruzione che restituisce l'elenco,
-- quindi due corse sovrapposte non spediscono due volte. Un invio fallito per
-- un guasto passeggero si rimette con avvisi_da_rifare (052).
--
-- Si può rieseguire. La usa solo la funzione promemoria (service_role).
-- =====================================================================

create or replace function public.futsal_voti_da_avvisare(p_giornata int)
returns table (endpoint text, p256dh text, auth text, squadra text, formazione jsonb)
language sql volatile security definer set search_path = public as $$
  with chi as (
    select distinct on (s.endpoint) s.endpoint, s.p256dh, s.auth, i.squadra,
           public.futsal_in_vigore(i.user_id, p_giornata) as formazione
      from public.futsal_iscritti i
      join public.push_subscriptions s on s.user_id = i.user_id
     where s.failed_at is null
       and p_giornata between 1 and 40
       and exists (select 1 from public.futsal_formazioni f where f.user_id = i.user_id and f.giornata <= p_giornata)
     order by s.endpoint, i.created_at
  ), nuovi as (
    insert into public.avvisi_inviati (tag, endpoint)
    select 'futsal-voti-' || p_giornata, c.endpoint from chi c
    on conflict (tag, endpoint) do nothing
    returning endpoint
  )
  select c.endpoint, c.p256dh, c.auth, c.squadra, c.formazione
    from chi c join nuovi n on n.endpoint = c.endpoint
$$;
revoke all on function public.futsal_voti_da_avvisare(int) from public, anon, authenticated;

-- Quanti dispositivi riceverebbero l'avviso della 14ª (solo conteggio, non segna niente).
select count(distinct s.endpoint) as dispositivi
  from public.futsal_iscritti i join public.push_subscriptions s on s.user_id = i.user_id
 where s.failed_at is null
   and exists (select 1 from public.futsal_formazioni f where f.user_id = i.user_id and f.giornata <= 14);
