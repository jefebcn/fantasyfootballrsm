-- =====================================================================
-- FUTSAL 19 — «Primi voti» sul telefono, prima che la giornata sia completa
-- (Alex, 15/12/2026)
--
-- La 14ª si è giocata quasi tutta lunedì e l'ultima partita martedì sera:
-- Alex vuole avvisare subito con i voti delle partite già entrate, senza
-- perdere l'avviso normale quando arriva l'ultimo referto. Lo manda a mano
-- l'azione «Promemoria formazione» (scripts/avvisi-futsal.mjs --parziale).
--
-- Stesso «chi» di futsal_voti_da_avvisare (futsal-18), ma con il tag
-- 'futsal-voti-N-parziale' in avvisi_inviati: una volta sola anche questo, e
-- non blocca l'avviso completo, che usa 'futsal-voti-N'. Funzione nuova e non
-- un parametro in più a quella di prima: due versioni con lo stesso nome
-- renderebbero ambigua la chiamata con un argomento solo.
--
-- Si può rieseguire. La usa solo la funzione promemoria (service_role).
-- =====================================================================

create or replace function public.futsal_voti_parziali_da_avvisare(p_giornata int)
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
    select 'futsal-voti-' || p_giornata || '-parziale', c.endpoint from chi c
    on conflict (tag, endpoint) do nothing
    returning endpoint
  )
  select c.endpoint, c.p256dh, c.auth, c.squadra, c.formazione
    from chi c join nuovi n on n.endpoint = c.endpoint
$$;
revoke all on function public.futsal_voti_parziali_da_avvisare(int) from public, anon, authenticated;
