-- =====================================================================
-- 076 — Cosa fanno le persone nell'app (solo per il proprietario)
--
-- Si può rieseguire.
--
-- PERCHÉ (Alex, 30/11: «mi serve nel pannello admin avere più dati di che
-- cosa fanno le persone all'interno dell'applicazione, soprattutto da domani
-- che ci sarà anche il futsal», «quello mio dove ho accesso solo io»).
-- La 051 dice chi APRE l'app; qui si vede cosa ci FA: formazioni, pronostici,
-- «Chi è?», mercato, bacheca, futsal, e quali sezioni si aprono.
--
-- SOLO TOTALI. Le sezioni aperte si contano come gli sponsor (054): un numero
-- per sezione e per giorno, senza chi. Il telefono dice ogni sezione al
-- massimo una volta al giorno, quindi il numero è «quanti telefoni l'hanno
-- aperta oggi». Il resto si conta da tabelle che il gioco ha già (formazioni,
-- pronostici, offerte...), e all'admin arrivano solo i conteggi, mai i nomi.
--
--  1. uso_sezioni: (giorno, sezione, volte). Nessuno la legge direttamente.
--  2. segna_sezioni(text[]): la chiama l'app, a gruppi; +1 per ogni sezione.
--  3. admin_attivita(giorni): SOLO il proprietario (is_owner, 033), non gli
--     altri amministratori.
-- =====================================================================

create table if not exists public.uso_sezioni (
  giorno  date not null,
  sezione text not null,
  volte   int  not null default 0,
  primary key (giorno, sezione)
);
alter table public.uso_sezioni enable row level security;
revoke all on table public.uso_sezioni from public, anon, authenticated;

create or replace function public.segna_sezioni(p_sezioni text[])
returns void
language plpgsql security definer set search_path = public as $$
declare
  oggi date := (now() at time zone 'Europe/Rome')::date;
  s text;
begin
  if public.current_user_id() is null or p_sezioni is null then return; end if;
  -- al massimo 30 per chiamata, solo nomi come quelli dell'app («futsal/mercato»)
  for s in select distinct x from unnest(p_sezioni[1:30]) x where x ~ '^[a-z][a-z/-]{0,39}$' loop
    insert into public.uso_sezioni (giorno, sezione, volte) values (oggi, s, 1)
    on conflict (giorno, sezione) do update set volte = public.uso_sezioni.volte + 1;
  end loop;
  -- la tabella non cresce per sempre: come gli accessi, al massimo 400 giorni
  delete from public.uso_sezioni where giorno < oggi - 400;
end $$;
revoke all on function public.segna_sezioni(text[]) from public, anon;
grant execute on function public.segna_sezioni(text[]) to authenticated;

create or replace function public.admin_attivita(p_giorni int default 14)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
    -- chi ha fatto cosa, giorno per giorno: (cosa, giorno, persona)
    select 'iscritti'::text k, (p.created_at at time zone tz)::date g, p.id u
      from public.profiles p where p.created_at >= dats
    union all
    select 'formazioni', (l.submitted_at at time zone tz)::date, m.user_id
      from public.lineups l join public.league_members m on m.id = l.member_id where l.submitted_at >= dats
    union all
    select 'pronostici', (x.updated_at at time zone tz)::date, x.user_id
      from public.pronostici x where x.updated_at >= dats
    union all
    select 'chi_e', x.giorno, x.user_id from public.gioco_partite x where x.giorno >= da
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
    -- ogni giorno: quante persone diverse hanno fatto ciascuna cosa
    'giorni', (select jsonb_agg(
        jsonb_build_object('giorno', gg.g, 'aperture', (select count(*) from public.accessi a where a.giorno = gg.g))
        || coalesce((select jsonb_object_agg(c.k, c.c) from conti c where c.g = gg.g), '{}'::jsonb)
        order by gg.g desc) from giorni gg),
    -- negli ultimi 7 giorni: chi ha aperto l'app e chi ci ha fatto qualcosa
    'aperto_7', (select count(distinct user_id) from public.accessi where giorno > oggi - 7),
    'fatto_7',  (select count(distinct u) from ev where g > oggi - 7 and k <> 'iscritti'),
    'sezioni_dal', (select min(giorno) from public.uso_sezioni),
    'sezioni', coalesce((select jsonb_agg(jsonb_build_object('sezione', s.sezione, 'oggi', s.oggi, 'sette', s.sette) order by s.sette desc, s.sezione)
        from (select sezione, sum(volte) filter (where giorno = oggi) oggi, sum(volte) sette
                from public.uso_sezioni where giorno > oggi - 7 group by sezione) s), '[]'::jsonb),
    -- il percorso: da iscritto a giocatore
    'percorso', jsonb_build_object(
      'iscritti',   (select count(*) from public.profiles),
      'in_lega',    (select count(distinct user_id) from public.league_members),
      'rosa',       (select count(distinct m.user_id) from public.league_members m
                      where exists (select 1 from public.rosters r where r.member_id = m.id and r.released_at is null)),
      'formazione', (select count(distinct m.user_id) from public.league_members m
                      where exists (select 1 from public.lineups l where l.member_id = m.id)),
      'notifiche',  (select count(distinct user_id) from public.push_subscriptions where failed_at is null),
      'futsal',     (select count(*) from public.futsal_iscritti),
      'futsal_formazione', (select count(distinct user_id) from public.futsal_formazioni)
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
    -- a che ora si consegnano le formazioni (calcio e futsal, ultimi 30 giorni)
    'ore', (select jsonb_agg(coalesce(o.c, 0) order by h.h)
        from generate_series(0, 23) h(h)
        left join (select extract(hour from t at time zone tz)::int hh, count(*) c from (
                     select submitted_at t from public.lineups where submitted_at > now() - interval '30 days'
                     union all
                     select consegnata_at from public.futsal_formazioni where consegnata_at > now() - interval '30 days') z
                   group by 1) o on o.hh = h.h)
  ) into ris;
  return ris;
end $$;
revoke all on function public.admin_attivita(int) from public, anon;
grant execute on function public.admin_attivita(int) to authenticated;

-- Controllo: la tabella c'e' (vuota: si comincia a contare da adesso).
select count(*) as sezioni_salvate from public.uso_sezioni;
