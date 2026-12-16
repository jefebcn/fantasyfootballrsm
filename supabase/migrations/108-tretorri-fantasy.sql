-- =====================================================================
-- Tre Torri — cosa il gioco legge del fantasy (passo 4.2)
--
-- Si può rieseguire. Applicata il 16/12; copia di supabase/004-tretorri-fantasy.sql
-- del repository fantatitano-gioco, che è il file da cui si parte.
--
-- PERCHÉ (Alex, 16/12): nella home del gioco una striscia piccola dice se
-- la formazione della prossima giornata è da fare (e fra quanto scade) o è
-- già fatta, e porta all'app. I due repository si parlano solo da qui:
--  - il gioco LEGGE e basta, con questa funzione; non scrive mai nelle
--    tabelle del fantasy e non tocca il codice dell'app;
--  - chi chiede è sempre e solo chi ha fatto l'accesso: l'utente viene dal
--    token (current_user_id(), cioè il «sub» del JWT, lo stesso di
--    auth.uid() ma come testo, come in tutta l'app). Nessun parametro: dal
--    telefono non si può chiedere di nessun altro.
--
-- tretorri_mio_fantasy(): una riga per ogni lega di chi chiede, con
--   lega_id, lega (nome corto, se c'è), attiva (la lega è partita),
--   giornata e scade_at (la prossima scadenza delle formazioni, uguale per
--   tutte le leghe: matchday_locks) e fatta (la formazione di quella
--   giornata è consegnata in quella lega; le bozze non contano).
--   Niente altri dati: né rose, né formazioni, né altri membri.
-- =====================================================================

create or replace function public.tretorri_mio_fantasy()
returns table (lega_id uuid, lega text, attiva boolean, giornata integer, scade_at timestamptz, fatta boolean)
language sql stable security definer set search_path = public as $$
  with prossima as (
    select k.matchday, k.lock_at from public.matchday_locks k
     where k.lock_at > now() order by k.lock_at limit 1
  )
  select l.id, coalesce(nullif(l.short_name, ''), l.name), coalesce(l.started, false), p.matchday, p.lock_at,
         p.matchday is not null and exists (
           select 1 from public.lineups u
            where u.league_id = l.id and u.member_id = m.id and u.matchday = p.matchday)
    from public.league_members m
    join public.leagues l on l.id = m.league_id
    left join prossima p on true
   where public.current_user_id() is not null and m.user_id = public.current_user_id()
   order by l.created_at;
$$;

revoke all on function public.tretorri_mio_fantasy() from public, anon;
grant execute on function public.tretorri_mio_fantasy() to authenticated;
