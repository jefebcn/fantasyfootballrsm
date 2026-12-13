-- =====================================================================
-- futsal-15 — FantaFutsal: il traguardo inviti (01/12/2026)
--
-- Si può rieseguire. Alex (01/12): «un premio per chi invita un tot di amici
-- del futsal che iniziano a giocare: link condivisibili su WhatsApp e un
-- contatore; 3 amici attivi con una squadra, e basta».
--
-- Il traguardo del calcio (070) conta i NUOVI account arrivati da un link
-- (profiles.invitato_da, solo nei primi 7 giorni). Nel futsal conta anche chi
-- ha già Fantatitano e inizia il futsal grazie a te, quindi l'invito si
-- segna sull'iscrizione al futsal: futsal_iscritti.invitato_da.
--
--  - si scrive solo quando ci si iscrive (insert), mai dopo: un trigger lo
--    tiene fermo negli update e lo toglie se punta a se stessi o a chi non
--    gioca al futsal;
--  - un amico è ATTIVO quando la sua squadra è stata in campo in almeno una
--    giornata già chiusa: c'è una sua formazione salvata per una giornata g e
--    una giornata dalla g in poi ha già passato la chiusura (la squadra resta
--    da una giornata all'altra finché non la cambi). Un account vuoto non
--    basta: serve la rosa completa salvata prima di una chiusura.
--  - due traguardi (Alex, 01/12): a 3 amici attivi l'AURA DEL TITANO, lo
--    stemma della squadra che splende d'oro in tutte le classifiche e le leghe
--    del futsal (futsal_aure, la leggono tutti: deve vedersi negli elenchi
--    degli altri); a 10 amici attivi la maglietta Fantatitano x SanderBV, che
--    Alex consegna guardando l'elenco (futsal_traguardo_elenco, solo
--    amministratori).
-- =====================================================================

alter table public.futsal_iscritti
  add column if not exists invitato_da text references public.profiles(id) on delete set null;
create index if not exists futsal_iscritti_invitato_da on public.futsal_iscritti (invitato_da) where invitato_da is not null;

create or replace function public.futsal_invito_protetto() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'UPDATE' then new.invitato_da := old.invitato_da; return new; end if;
  if new.invitato_da is not null and (new.invitato_da = new.user_id
      or not exists (select 1 from public.futsal_iscritti f where f.user_id = new.invitato_da)) then
    new.invitato_da := null;
  end if;
  return new;
end $$;

drop trigger if exists futsal_invito_protetto on public.futsal_iscritti;
create trigger futsal_invito_protetto before insert or update on public.futsal_iscritti
  for each row execute function public.futsal_invito_protetto();

-- La squadra di un utente è stata in campo in una giornata già chiusa?
create or replace function public.futsal_in_campo(p_utente text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.futsal_formazioni f
     where f.user_id = p_utente
       and exists (select 1 from public.futsal_lock l where l.giornata >= f.giornata and l.lock_at <= now()))
$$;
revoke all on function public.futsal_in_campo(text) from public, anon, authenticated;

-- Il proprio traguardo: amici iscritti al futsal dal tuo link e quanti sono attivi.
create or replace function public.futsal_traguardo_inviti() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'amici', count(*),
    'attivi', count(*) filter (where public.futsal_in_campo(f.user_id)),
    'aura', 3,
    'maglietta', 10)
    from public.futsal_iscritti f
   where f.invitato_da = (select public.current_user_id())
$$;
revoke all on function public.futsal_traguardo_inviti() from public, anon;
grant execute on function public.futsal_traguardo_inviti() to authenticated;

-- Per la console: chi ha portato almeno un amico al futsal, dal più avanti.
create or replace function public.futsal_traguardo_elenco()
returns table (utente text, nome text, squadra text, amici integer, attivi integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Serve essere amministratore dell''app'; end if;
  return query
    select r.user_id, p.display_name, r.squadra, count(*)::integer,
           (count(*) filter (where public.futsal_in_campo(f.user_id)))::integer
      from public.futsal_iscritti f
      join public.futsal_iscritti r on r.user_id = f.invitato_da
      left join public.profiles p on p.id = r.user_id
     group by r.user_id, p.display_name, r.squadra
     order by 5 desc, 4 desc, 2;
end $$;
revoke all on function public.futsal_traguardo_elenco() from public, anon;
grant execute on function public.futsal_traguardo_elenco() to authenticated;

-- Chi ha l'Aura del Titano (3 amici attivi): solo gli id, li leggono tutti gli
-- iscritti perché lo stemma splende anche negli elenchi degli altri.
create or replace function public.futsal_aure() returns setof text
language sql stable security definer set search_path = public as $$
  select f.invitato_da
    from public.futsal_iscritti f
   where f.invitato_da is not null
   group by f.invitato_da
  having count(*) filter (where public.futsal_in_campo(f.user_id)) >= 3
$$;
revoke all on function public.futsal_aure() from public, anon;
grant execute on function public.futsal_aure() to authenticated;
