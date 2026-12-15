-- =====================================================================
-- FUTSAL 20 — Avviso «referto corretto» solo a chi cambia qualcosa
-- (Alex, 15/12/2026)
--
-- Il referto della 14ª Murata–Pennarossa dava a Samuel Toccaceli un gol di
-- Simone Celli; lo correggiamo a mano (CORREZIONI in scripts/importa-futsal.py).
-- Alex: «messaggio solo per chi cambia qualcosa». Quindi l'avviso va solo a
-- chi, in quella giornata, aveva uno dei giocatori toccati fra i quattro in
-- campo o come sesto uomo: per gli altri i punti non cambiano.
--
-- Una volta sola per dispositivo, con il tag scelto dalla correzione
-- ('futsal-correzione-…') in avvisi_inviati. La lista delle correzioni da
-- annunciare sta in scripts/avvisi-futsal.mjs.
--
-- Si può rieseguire. La usa solo la funzione promemoria (service_role).
-- =====================================================================

create or replace function public.futsal_correzione_da_avvisare(p_giornata int, p_giocatori text[], p_tag text)
returns table (endpoint text, p256dh text, auth text, squadra text, formazione jsonb)
language sql volatile security definer set search_path = public as $$
  with chi as (
    select distinct on (s.endpoint) s.endpoint, s.p256dh, s.auth, i.squadra, f.formazione
      from public.futsal_iscritti i
      cross join lateral (select public.futsal_in_vigore(i.user_id, p_giornata) as formazione) f
      join public.push_subscriptions s on s.user_id = i.user_id
     where s.failed_at is null
       and p_giornata between 1 and 40
       and p_tag like 'futsal-correzione-%'
       and (f.formazione -> 'titolari' ?| p_giocatori or f.formazione ->> 'sesto' = any (p_giocatori))
     order by s.endpoint, i.created_at
  ), nuovi as (
    insert into public.avvisi_inviati (tag, endpoint)
    select p_tag, c.endpoint from chi c
    on conflict (tag, endpoint) do nothing
    returning endpoint
  )
  select c.endpoint, c.p256dh, c.auth, c.squadra, c.formazione
    from chi c join nuovi n on n.endpoint = c.endpoint
$$;
revoke all on function public.futsal_correzione_da_avvisare(int, text[], text) from public, anon, authenticated;
