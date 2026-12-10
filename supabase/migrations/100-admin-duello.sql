-- =====================================================================
-- 100 — Pannello admin: via pronostici e «Chi è?», dentro Duello e Coppa
-- (Alex, 10/12/2026: «il gioco delle scommesse… non ci interessa più»,
-- «Chi è… non c'è più. Adesso c'è duello, quindi le statistiche su chi
-- gioca quello»).
--
-- Si può rieseguire. Non tocca dati: cambia solo cosa contano due funzioni
-- di lettura del pannello. Le tabelle pronostici e gioco_partite restano
-- (toglierle è un'altra decisione).
--
-- 1. admin_attivita(): nel «giorno per giorno» al posto di pronostici e
--    «Chi è?» ci sono Duello (chi ha giocato quel giorno) e Coppa (chi ha
--    salvato o cambiato la formazione della Coppa Fantatitano). In più:
--    nel percorso «Ha giocato a Duello»; i blocchi 'duello' (persone in
--    tutto, ultimi 7 giorni, oggi) e 'coppa' (formazioni per turno).
-- 2. admin_duello_giorni(): come admin_duello_conteggi (093, che resta) e in
--    più quanti hanno riprovato (secondo o terzo tentativo, 094) e quanti
--    giocavano per la prima volta.
-- =====================================================================

create or replace function public.admin_attivita(p_giorni integer default 14)
returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare
  tz   text := 'Europe/Rome';
  oggi date := (now() at time zone 'Europe/Rome')::date;
  n    int  := greatest(7, least(coalesce(p_giorni, 14), 60));
  da   date;
  dats timestamptz;
  ris  jsonb;
begin
  if not public.is_owner() then
    raise exception 'solo il proprietario dell''app' using errcode = '42501';
  end if;
  da := oggi - n + 1;
  dats := (da::timestamp at time zone tz);

  with ev as (
    select 'iscritti'::text k, (p.created_at at time zone tz)::date g, p.id u
      from public.profiles p where p.created_at >= dats
    union all
    select 'formazioni', (l.submitted_at at time zone tz)::date, m.user_id
      from public.lineups l join public.league_members m on m.id = l.member_id where l.submitted_at >= dats
    union all
    select 'duello', x.giorno, x.user_id from public.duello_partite x where x.giorno >= da
    union all
    select 'coppa', (x.aggiornata at time zone tz)::date, x.user_id
      from public.coppa_formazioni x where x.aggiornata >= dats
    union all
    select 'mercato', (o.creata_at at time zone tz)::date, m.user_id
      from public.offerte o join public.league_members m on m.id = o.member_id where o.creata_at >= dats
    union all
    select 'mercato', (t.creato_at at time zone tz)::date, m.user_id
      from public.trades t join public.league_members m on m.id = t.da_member where t.creato_at >= dats
    union all
    select 'bacheca', (x.created_at at time zone tz)::date, m.user_id
      from public.lega_messaggi x join public.league_members m on m.id = x.member_id where x.created_at >= dats
    union all
    select 'futsal_iscritti', (x.created_at at time zone tz)::date, x.user_id
      from public.futsal_iscritti x where x.created_at >= dats
    union all
    select 'futsal_formazioni', (x.consegnata_at at time zone tz)::date, x.user_id
      from public.futsal_formazioni x where x.consegnata_at >= dats
  ),
  conti as (select g, k, count(distinct u) c from ev group by 1, 2),
  giorni as (select d::date g from generate_series(da, oggi, interval '1 day') d)
  select jsonb_build_object(
    'dal', da,
    'giorni', (select jsonb_agg(
        jsonb_build_object('giorno', gg.g, 'aperture', (select count(*) from public.accessi a where a.giorno = gg.g))
        || coalesce((select jsonb_object_agg(c.k, c.c) from conti c where c.g = gg.g), '{}'::jsonb)
        order by gg.g desc) from giorni gg),
    'aperto_7', (select count(distinct user_id) from public.accessi where giorno > oggi - 7),
    'fatto_7',  (select count(distinct u) from ev where g > oggi - 7 and k <> 'iscritti'),
    'sezioni_dal', (select min(giorno) from public.uso_sezioni),
    'sezioni', coalesce((select jsonb_agg(jsonb_build_object('sezione', s.sezione, 'oggi', s.oggi, 'sette', s.sette) order by s.sette desc, s.sezione)
        from (select sezione, sum(volte) filter (where giorno = oggi) oggi, sum(volte) sette
                from public.uso_sezioni where giorno > oggi - 7 group by sezione) s), '[]'::jsonb),
    'percorso', jsonb_build_object(
      'iscritti',   (select count(*) from public.profiles),
      'in_lega',    (select count(distinct user_id) from public.league_members),
      'rosa',       (select count(distinct m.user_id) from public.league_members m
                      where exists (select 1 from public.rosters r where r.member_id = m.id and r.released_at is null)),
      'formazione', (select count(distinct m.user_id) from public.league_members m
                      where exists (select 1 from public.lineups l where l.member_id = m.id)),
      'notifiche',  (select count(distinct user_id) from public.push_subscriptions where failed_at is null),
      'futsal',     (select count(*) from public.futsal_iscritti),
      'futsal_formazione', (select count(distinct user_id) from public.futsal_formazioni),
      'duello',     (select count(distinct user_id) from public.duello_partite)
    ),
    'duello', jsonb_build_object(
      'persone', (select count(distinct user_id) from public.duello_partite),
      'sette',   (select count(distinct user_id) from public.duello_partite where giorno > oggi - 7),
      'oggi',    (select count(distinct user_id) from public.duello_partite where giorno = oggi),
      'dal',     (select min(giorno) from public.duello_partite)
    ),
    'coppa', jsonb_build_object(
      'turni', coalesce((select jsonb_agg(jsonb_build_object('turno', x.turno, 'formazioni', x.c) order by x.turno)
          from (select turno, count(*) c from public.coppa_formazioni group by turno) x), '[]'::jsonb)
    ),
    'futsal', jsonb_build_object(
      'iscritti', (select count(*) from public.futsal_iscritti),
      'oggi',     (select count(*) from public.futsal_iscritti where (created_at at time zone tz)::date = oggi),
      'leghe',    (select count(*) from public.futsal_leghe),
      'leghe_private', (select count(*) from public.futsal_leghe where not coalesce(pubblica, false)),
      'in_lega',  (select count(distinct user_id) from public.futsal_membri),
      'giornate', coalesce((select jsonb_agg(jsonb_build_object('giornata', x.giornata, 'formazioni', x.c) order by x.giornata desc)
          from (select giornata, count(*) c from public.futsal_formazioni group by giornata order by giornata desc limit 6) x), '[]'::jsonb)
    ),
    'ore', (select jsonb_agg(coalesce(o.c, 0) order by h.h)
        from generate_series(0, 23) h(h)
        left join (select extract(hour from t at time zone tz)::int hh, count(*) c from (
                     select submitted_at t from public.lineups where submitted_at > now() - interval '30 days'
                     union all
                     select consegnata_at from public.futsal_formazioni where consegnata_at > now() - interval '30 days') z
                   group by 1) o on o.hh = h.h)
  ) into ris;
  return ris;
end $function$;

-- funzione nuova accanto a admin_duello_conteggi (093/094), che resta com'è:
-- cambiarle le colonne romperebbe la 093 rieseguita (le prove la rilanciano)
create or replace function public.admin_duello_giorni(p_giorni integer default 14)
returns table(giorno date, giocatori integer, media_fila numeric, migliore integer, riprovano integer, nuovi integer)
language plpgsql stable security definer set search_path to 'public' as $function$
begin
  if not public.is_admin() then
    raise exception 'solo admin' using errcode = '42501';
  end if;
  return query
    with giorni as (
      select d.user_id, d.giorno, max(d.fila) as fila, max(d.tentativo) as tentativi
        from public.duello_partite d
       where d.giorno >= (now() at time zone 'Europe/Rome')::date - greatest(1, least(coalesce(p_giorni, 14), 90)) + 1
       group by d.user_id, d.giorno
    ),
    primo as (select d.user_id, min(d.giorno) as giorno from public.duello_partite d group by d.user_id)
    select g.giorno, count(*)::int, round(avg(g.fila), 1), max(g.fila)::int,
           (count(*) filter (where g.tentativi > 1))::int,
           (count(*) filter (where exists (select 1 from primo p where p.user_id = g.user_id and p.giorno = g.giorno)))::int
      from giorni g
     group by g.giorno
     order by g.giorno desc;
end $function$;
revoke all on function public.admin_duello_giorni(int) from public, anon;
grant execute on function public.admin_duello_giorni(int) to authenticated;
