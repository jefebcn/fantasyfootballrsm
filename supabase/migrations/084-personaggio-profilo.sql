-- 084 · Il personaggio nel profilo: collegarlo e ritirarlo (Alex, 02/12/2026)
--
-- Il testo p1 (082) promette «puoi ritirare il consenso dal tuo profilo
-- nell'app». Finora una richiesta non sapeva di chi fosse: il modulo
-- #/personaggio e' aperto anche senza account, e chi arriva dal link nelle
-- storie di Instagram di solito non ha fatto l'accesso. Da qui:
--
--   1. la colonna «utente»: chi manda il modulo con l'accesso fatto (app o
--      sito) e' collegato da solo. La scrive il database (current_user_id),
--      non il telefono: nessuno si intesta la richiesta di un altro.
--   2. collega_personaggio(codice): chi l'ha mandato senza accesso, dal
--      profilo scrive il codice FT-XXXX che ha ricevuto e la richiesta
--      diventa sua. Una richiesta gia' di un altro account non si prende.
--      Dieci codici sbagliati al giorno per account, poi stop: i codici
--      possibili sono 1,7 milioni, a tentativi non se ne trova uno.
--   3. miei_personaggi(): le richieste del proprio account, solo i campi che
--      servono al profilo (niente IP, dispositivo, prova).
--   4. ritira_personaggio(id): il ritiro dal profilo. Scrive ritirato_at come
--      il tasto della console: il registro (044) lo segna «ritirata», con
--      l'account di chi l'ha ritirato. Togliere il disegno dall'app resta un
--      passo di chi amministra (PERSONAGGI_ATTIVI in src/config.js), entro i
--      7 giorni promessi: la console lo segnala.
--
-- Solo le richieste del personaggio (nota «Personaggio · …», 082): il
-- consenso di #/giocatori ha la sua pagina per cambiare idea.
-- Si puo' rieseguire.

alter table public.adesioni_giocatori add column if not exists utente text;
create index if not exists adesioni_utente on public.adesioni_giocatori (utente) where utente is not null;

-- 1. chi la scrive la scrive il database; una volta collegata, non si sposta
create or replace function public.adesioni_utente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.utente := public.current_user_id();
    return new;
  end if;
  if old.utente is not null and new.utente is distinct from old.utente then
    raise exception 'La richiesta è già collegata a un account';
  end if;
  return new;
end $$;
revoke execute on function public.adesioni_utente() from public, anon, authenticated;
drop trigger if exists adesioni_utente on public.adesioni_giocatori;
create trigger adesioni_utente before insert or update on public.adesioni_giocatori
  for each row execute function public.adesioni_utente();

-- i codici sbagliati, per fermare chi prova a indovinare. Solo il database li legge.
create table if not exists public.personaggio_tentativi (
  id      bigserial primary key,
  utente  text not null,
  quando  timestamptz not null default now()
);
create index if not exists personaggio_tentativi_utente on public.personaggio_tentativi (utente, quando);
alter table public.personaggio_tentativi enable row level security;
revoke all on table public.personaggio_tentativi from public, anon, authenticated;

-- 2. collegare col codice
create or replace function public.collega_personaggio(p_codice text) returns json
language plpgsql security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  cod text := upper(regexp_replace(coalesce(p_codice, ''), '\s', '', 'g'));
  a public.adesioni_giocatori;
begin
  if io is null then raise exception 'Serve l''accesso all''app'; end if;
  if cod ~ '^[A-Z0-9]{4}$' then cod := 'FT-' || cod; end if;
  if (select count(*) from public.personaggio_tentativi t
        where t.utente = io and t.quando > now() - interval '1 day') >= 10 then
    raise exception 'Troppi codici sbagliati: riprova domani, o scrivici su Instagram';
  end if;
  select * into a from public.adesioni_giocatori g
   where g.codice = cod and g.nota like 'Personaggio%' for update;
  if not found then
    insert into public.personaggio_tentativi (utente) values (io);
    return json_build_object('ok', false, 'motivo', 'Nessuna richiesta del personaggio con questo codice');
  end if;
  if a.utente = io then return json_build_object('ok', true, 'id', a.id); end if;
  if a.utente is not null then
    insert into public.personaggio_tentativi (utente) values (io);
    return json_build_object('ok', false, 'motivo', 'Questa richiesta è già collegata a un altro account');
  end if;
  if a.ritirato_at is not null then
    return json_build_object('ok', false, 'motivo', 'Questa richiesta è già stata ritirata');
  end if;
  update public.adesioni_giocatori set utente = io where id = a.id;
  return json_build_object('ok', true, 'id', a.id);
end $$;

-- 3. le mie richieste
create or replace function public.miei_personaggi()
returns table (id bigint, nome text, squadra text, codice text, stato text, player_id text,
               created_at timestamptz, ritirato_at timestamptz)
language sql stable security definer set search_path = public as $$
  select g.id, g.nome, g.squadra, g.codice, g.stato, g.player_id, g.created_at, g.ritirato_at
    from public.adesioni_giocatori g
   where public.current_user_id() is not null and g.utente = public.current_user_id()
     and g.nota like 'Personaggio%'
   order by g.created_at desc
$$;

-- 4. ritirarlo
create or replace function public.ritira_personaggio(p_id bigint) returns timestamptz
language plpgsql security definer set search_path = public as $$
declare io text := public.current_user_id(); q timestamptz;
begin
  if io is null then raise exception 'Serve l''accesso all''app'; end if;
  update public.adesioni_giocatori set ritirato_at = now()
   where id = p_id and utente = io and nota like 'Personaggio%' and ritirato_at is null
  returning ritirato_at into q;
  if q is null then raise exception 'Non c''è una richiesta tua da ritirare'; end if;
  return q;
end $$;

revoke execute on function public.collega_personaggio(text) from public, anon;
revoke execute on function public.miei_personaggi() from public, anon;
revoke execute on function public.ritira_personaggio(bigint) from public, anon;
grant execute on function public.collega_personaggio(text) to authenticated;
grant execute on function public.miei_personaggi() to authenticated;
grant execute on function public.ritira_personaggio(bigint) to authenticated;
