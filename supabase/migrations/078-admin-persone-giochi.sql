-- =====================================================================
-- 078 — Amministrazione, Persone: a che gioco gioca ognuno (01/12/2026)
--
-- Si può rieseguire. Alex (01/12): «nella dashboard admin si deve vedere se
-- un utente è iscritto a una lega del fantacalcio o al futsal, per le
-- statistiche». Quindi:
--  - admin_persone dà anche la squadra del futsal (null = non iscritto) e
--    in quante leghe del futsal è;
--  - admin_giochi_conteggi: quante persone giocano a calcio (almeno una
--    lega), a futsal (iscritte), a tutti e due, a nessuno.
-- Il tipo di ritorno cambia, quindi admin_persone si toglie e si rifà, con
-- gli stessi permessi della 033.
-- =====================================================================

drop function if exists public.admin_persone(text, int);

create function public.admin_persone(p_cerca text default null, p_limite int default 50)
returns table (id text, nome text, email text, is_judge boolean, is_admin boolean, sospeso boolean,
               iscritto timestamptz, ultimo_accesso timestamptz, email_confermata timestamptz,
               leghe int, squadre int, futsal_squadra text, futsal_leghe int)
language plpgsql stable security definer set search_path = public as $$
declare tutto boolean := public.is_owner();
begin
  if not public.is_admin() then raise exception 'Serve essere amministratore dell''app'; end if;
  return query
    select p.id, p.display_name,
           case when tutto then u.email::text else public.maschera_email(u.email::text) end,
           p.is_judge, p.is_admin, p.sospeso,
           p.created_at, u.last_sign_in_at, u.email_confirmed_at,
           (select count(distinct m.league_id)::int from public.league_members m where m.user_id = p.id),
           (select count(*)::int from public.league_members m where m.user_id = p.id),
           (select fi.squadra from public.futsal_iscritti fi where fi.user_id = p.id),
           (select count(*)::int from public.futsal_membri fm where fm.user_id = p.id)
      from public.profiles p
      left join auth.users u on u.id::text = p.id
     where p_cerca is null or trim(p_cerca) = ''
        or p.display_name ilike '%' || trim(p_cerca) || '%'
        or (tutto and u.email ilike '%' || trim(p_cerca) || '%')
     order by p.created_at desc
     limit greatest(1, least(coalesce(p_limite, 50), 200));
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

revoke execute on function public.admin_persone(text, int), public.admin_giochi_conteggi() from public, anon;
grant execute on function public.admin_persone(text, int), public.admin_giochi_conteggi() to authenticated;
