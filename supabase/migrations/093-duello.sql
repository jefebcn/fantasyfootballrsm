-- =====================================================================
-- 093 — «Duello», il gioco del giorno al posto di «Chi è?» (Alex, 06/12)
--
-- Si può rieseguire.
--
-- La partita si gioca sul telefono (src/duello.js, src/views/duello.js);
-- qui arriva com'è andata, per la classifica del mese (Alex, 06/12: «sì
-- classifica o lega del mese») e per i conteggi in admin.
--
--  1. duello_partite: una riga per persona e per giorno, con le scelte
--     ('a'/'b', una lettera per duello) e quanti di fila. Nessuno la legge
--     direttamente.
--  2. salva_duello(): la scrive chi gioca, solo per sé e solo per ieri,
--     oggi o domani (fusi e mezzanotti dei telefoni). Le scelte possono
--     solo allungarsi (le vecchie restano uguali) e una partita chiusa non
--     si riapre: cancellare l'app e rigiocare non migliora il punteggio.
--  3. duello_classifica(mese, lega): la somma dei «di fila» del mese, il
--     giorno migliore e quanti giorni giocati. Senza lega: tutti; con la
--     lega: solo i suoi allenatori (e solo se ne fai parte). Niente id.
--  4. admin_duello_conteggi(): per l'admin, giorno per giorno quanti
--     hanno giocato e la media dei «di fila».
-- =====================================================================

create table if not exists public.duello_partite (
  user_id       text not null references public.profiles(id) on delete cascade,
  giorno        date not null,
  scelte        text not null default '' check (scelte ~ '^[ab]{0,60}$'),
  fila          smallint not null default 0 check (fila between 0 and 60),
  chiusa        boolean not null default false,
  aggiornato_at timestamptz not null default now(),
  primary key (user_id, giorno),
  check (fila <= length(scelte))
);
create index if not exists duello_partite_giorno on public.duello_partite (giorno);
alter table public.duello_partite enable row level security;
revoke all on table public.duello_partite from public, anon, authenticated;

create or replace function public.salva_duello(p_giorno date, p_scelte text, p_fila int, p_chiusa boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  chi text := public.current_user_id();
  oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  if chi is null or p_giorno is null or p_giorno not between oggi - 1 and oggi + 1
     or p_scelte is null or p_scelte !~ '^[ab]{1,60}$'
     or p_fila is null or p_fila < 0 or p_fila > length(p_scelte) then
    return;
  end if;
  insert into public.duello_partite (user_id, giorno, scelte, fila, chiusa)
  values (chi, p_giorno, p_scelte, p_fila, coalesce(p_chiusa, false))
  on conflict (user_id, giorno) do update
    set scelte = excluded.scelte, fila = excluded.fila, chiusa = excluded.chiusa, aggiornato_at = now()
    where not duello_partite.chiusa
      and length(excluded.scelte) >= length(duello_partite.scelte)
      and left(excluded.scelte, length(duello_partite.scelte)) = duello_partite.scelte
      and excluded.fila >= duello_partite.fila;
end $$;
revoke all on function public.salva_duello(date, text, int, boolean) from public, anon;
grant execute on function public.salva_duello(date, text, int, boolean) to authenticated;

-- La mia partita di un giorno, per ritrovarla su un altro telefono.
-- (drop: la 094 le aggiunge la colonna tentativo, e rieseguendo la 093
-- «create or replace» non puo' cambiare cio' che restituisce)
drop function if exists public.mio_duello(date);
create function public.mio_duello(p_giorno date)
returns table (scelte text, fila int, chiusa boolean)
language sql stable security definer set search_path = public as $$
  select d.scelte, d.fila::int, d.chiusa from public.duello_partite d
   where d.user_id = public.current_user_id() and d.giorno = p_giorno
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
    with somme as (
      select d.user_id, sum(d.fila)::int as tot, max(d.fila)::int as top, count(*)::int as gg,
             max(d.aggiornato_at) as ultimo
        from public.duello_partite d
       where d.giorno >= inizio and d.giorno < (inizio + interval '1 month')::date
         and (p_lega is null or exists (
               select 1 from public.league_members m
                where m.league_id = p_lega and (m.user_id = d.user_id or m.vice_user_id = d.user_id)))
       group by d.user_id
      having sum(d.fila) > 0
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
    select d.giorno, count(*)::int, round(avg(d.fila), 1), max(d.fila)::int
      from public.duello_partite d
     where d.giorno >= (now() at time zone 'Europe/Rome')::date - greatest(1, least(coalesce(p_giorni, 14), 90)) + 1
     group by d.giorno
     order by d.giorno desc;
end $$;
revoke all on function public.admin_duello_conteggi(int) from public, anon;
grant execute on function public.admin_duello_conteggi(int) to authenticated;

comment on table public.duello_partite is
  'Duello (093): una riga per persona e giorno. Si scrive solo con salva_duello; si legge con mio_duello, duello_classifica, admin_duello_conteggi.';
