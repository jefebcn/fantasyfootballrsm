-- =====================================================================
-- 078 — Amministrazione, Persone: a che gioco gioca ognuno (01/12/2026)
--
-- Si può rieseguire. Alex (01/12): «nella dashboard admin si deve vedere se
-- un utente è iscritto a una lega del fantacalcio o al futsal, per le
-- statistiche». Quindi:
--  - admin_persone_giochi(ids): per le persone mostrate, la squadra del
--    futsal (null = non iscritta) e in quante leghe del futsal è. Le leghe
--    del calcio le dà già admin_persone;
--  - admin_giochi_conteggi(): quante persone giocano a calcio (almeno una
--    lega), a futsal (iscritte), a tutti e due, a nessuno.
-- admin_persone NON si tocca: cambiarle le colonne vorrebbe dire droparla, e
-- rieseguire la 015 o la 033 dopo questa morirebbe con «cannot change return
-- type» (le migrazioni si devono poter ripassare in qualunque ordine).
-- =====================================================================

create or replace function public.admin_persone_giochi(p_ids text[])
returns table (id text, futsal_squadra text, futsal_leghe int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Serve essere amministratore dell''app'; end if;
  return query
    select x.id,
           (select fi.squadra from public.futsal_iscritti fi where fi.user_id = x.id),
           (select count(*)::int from public.futsal_membri fm where fm.user_id = x.id)
      from unnest((coalesce(p_ids, '{}'::text[]))[1:200]) as x(id);
end $$;

create or replace function public.admin_giochi_conteggi()
returns table (persone int, calcio int, futsal int, entrambi int, nessuno int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Serve essere amministratore dell''app'; end if;
  return query
    with g as (
      select p.id,
             exists (select 1 from public.league_members m where m.user_id = p.id) as c,
             exists (select 1 from public.futsal_iscritti fi where fi.user_id = p.id) as f
        from public.profiles p
    )
    select count(*)::int,
           count(*) filter (where c)::int,
           count(*) filter (where f)::int,
           count(*) filter (where c and f)::int,
           count(*) filter (where not c and not f)::int
      from g;
end $$;

revoke execute on function public.admin_persone_giochi(text[]), public.admin_giochi_conteggi() from public, anon;
grant execute on function public.admin_persone_giochi(text[]), public.admin_giochi_conteggi() to authenticated;
