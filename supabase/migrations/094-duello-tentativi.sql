-- =====================================================================
-- 094 — Duello: tre tentativi al giorno, conta il migliore (Alex, 06/12:
-- «se invece di 1 sola partita al giorno ne facessimo poter fare 2 o 3
-- tentativi», scelta A, «ok database»)
--
-- Si può rieseguire.
--
-- Ogni tentativo ha i suoi duelli (src/duello.js, seme diverso): dopo il
-- primo i numeri si sono visti, e il secondo sarebbe a memoria.
--
--  1. duello_partite: una riga per persona, giorno e tentativo (1-3).
--     Le righe di prima sono tutte il tentativo 1.
--  2. salva_duello(..., p_tentativo): il tentativo 2 solo dopo il 1 chiuso,
--     il 3 dopo il 2; piu' tentativi solo dal 7/12. La versione a quattro
--     argomenti resta per i telefoni con l'app di prima: e' il tentativo 1.
--  3. mio_duello(): tutte le righe del giorno, in ordine di tentativo (la
--     prima e' il tentativo 1, quella che leggono le app di prima).
--  4. duello_classifica() e admin_duello_conteggi(): di ogni giorno conta il
--     tentativo migliore.
-- =====================================================================

alter table public.duello_partite add column if not exists tentativo smallint not null default 1;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'duello_partite_tentativo_check') then
    alter table public.duello_partite add constraint duello_partite_tentativo_check check (tentativo between 1 and 3);
  end if;
end $$;
alter table public.duello_partite drop constraint if exists duello_partite_pkey;
alter table public.duello_partite add constraint duello_partite_pkey primary key (user_id, giorno, tentativo);

create or replace function public.salva_duello(p_giorno date, p_scelte text, p_fila int, p_chiusa boolean, p_tentativo int)
returns void
language plpgsql security definer set search_path = public as $$
declare
  chi text := public.current_user_id();
  oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  if chi is null or p_giorno is null or p_giorno not between oggi - 1 and oggi + 1
     or p_scelte is null or p_scelte !~ '^[ab]{1,60}$'
     or p_fila is null or p_fila < 0 or p_fila > length(p_scelte)
     or p_tentativo is null or p_tentativo not between 1 and 3 then
    return;
  end if;
  if p_tentativo > 1 and (p_giorno < date '2026-12-07' or not exists (
       select 1 from public.duello_partite d
        where d.user_id = chi and d.giorno = p_giorno and d.tentativo = p_tentativo - 1 and d.chiusa)) then
    return;
  end if;
  insert into public.duello_partite (user_id, giorno, tentativo, scelte, fila, chiusa)
  values (chi, p_giorno, p_tentativo, p_scelte, p_fila, coalesce(p_chiusa, false))
  on conflict (user_id, giorno, tentativo) do update
    set scelte = excluded.scelte, fila = excluded.fila, chiusa = excluded.chiusa, aggiornato_at = now()
    where not duello_partite.chiusa
      and length(excluded.scelte) >= length(duello_partite.scelte)
      and left(excluded.scelte, length(duello_partite.scelte)) = duello_partite.scelte
      and excluded.fila >= duello_partite.fila;
end $$;
revoke all on function public.salva_duello(date, text, int, boolean, int) from public, anon;
grant execute on function public.salva_duello(date, text, int, boolean, int) to authenticated;

-- le app di prima (quattro argomenti): sempre il tentativo 1
create or replace function public.salva_duello(p_giorno date, p_scelte text, p_fila int, p_chiusa boolean)
returns void
language sql security definer set search_path = public as $$
  select public.salva_duello(p_giorno, p_scelte, p_fila, p_chiusa, 1)
$$;
revoke all on function public.salva_duello(date, text, int, boolean) from public, anon;
grant execute on function public.salva_duello(date, text, int, boolean) to authenticated;

drop function if exists public.mio_duello(date);
create function public.mio_duello(p_giorno date)
returns table (scelte text, fila int, chiusa boolean, tentativo int)
language sql stable security definer set search_path = public as $$
  select d.scelte, d.fila::int, d.chiusa, d.tentativo::int from public.duello_partite d
   where d.user_id = public.current_user_id() and d.giorno = p_giorno
   order by d.tentativo
$$;
revoke all on function public.mio_duello(date) from public, anon;
grant execute on function public.mio_duello(date) to authenticated;

create or replace function public.duello_classifica(p_mese date default null, p_lega uuid default null)
returns table (pos int, nome text, totale int, migliore int, giorni int, mio boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  inizio date := date_trunc('month', coalesce(p_mese, (now() at time zone 'Europe/Rome')::date))::date;
begin
  if public.current_user_id() is null then return; end if;
  if p_lega is not null and not public.is_league_member(p_lega) then return; end if;
  return query
    with giorni as (
      select d.user_id, d.giorno, max(d.fila)::int as fila, max(d.aggiornato_at) as ultimo
        from public.duello_partite d
       where d.giorno >= inizio and d.giorno < (inizio + interval '1 month')::date
         and (p_lega is null or exists (
               select 1 from public.league_members m
                where m.league_id = p_lega and (m.user_id = d.user_id or m.vice_user_id = d.user_id)))
       group by d.user_id, d.giorno
    ), somme as (
      select g.user_id, sum(g.fila)::int as tot, max(g.fila)::int as top, count(*)::int as gg, max(g.ultimo) as ultimo
        from giorni g
       group by g.user_id
      having sum(g.fila) > 0
    )
    select (rank() over (order by s.tot desc, s.top desc))::int,
           coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'),
           s.tot, s.top, s.gg, s.user_id = public.current_user_id()
      from somme s left join public.profiles pr on pr.id = s.user_id
     order by s.tot desc, s.top desc, s.ultimo
     limit 100;
end $$;
revoke all on function public.duello_classifica(date, uuid) from public, anon;
grant execute on function public.duello_classifica(date, uuid) to authenticated;

create or replace function public.admin_duello_conteggi(p_giorni int default 14)
returns table (giorno date, giocatori int, media_fila numeric, migliore int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'solo admin' using errcode = '42501';
  end if;
  return query
    with giorni as (
      select d.user_id, d.giorno, max(d.fila) as fila
        from public.duello_partite d
       where d.giorno >= (now() at time zone 'Europe/Rome')::date - greatest(1, least(coalesce(p_giorni, 14), 90)) + 1
       group by d.user_id, d.giorno
    )
    select g.giorno, count(*)::int, round(avg(g.fila), 1), max(g.fila)::int
      from giorni g
     group by g.giorno
     order by g.giorno desc;
end $$;
revoke all on function public.admin_duello_conteggi(int) from public, anon;
grant execute on function public.admin_duello_conteggi(int) to authenticated;

comment on table public.duello_partite is
  'Duello (093, 094): una riga per persona, giorno e tentativo (1-3). Si scrive solo con salva_duello; si legge con mio_duello, duello_classifica, admin_duello_conteggi (di ogni giorno il tentativo migliore).';
