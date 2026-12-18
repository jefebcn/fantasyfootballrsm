-- =====================================================================
-- 114 — Una lega pubblica che parte da una giornata scelta
-- =====================================================================
-- IL BISOGNO (Alex, 18/12). Il girone d'andata si chiude con la 15ª: per
-- chi è arrivato dopo, una seconda lega pubblica che conta solo il
-- ritorno, dalla 16ª alla 30ª. Finora la prima giornata di una lega la
-- ricavava l'app dalla data di nascita (primaGiornata in src/state.js):
-- una lega aperta a dicembre partirebbe dalla 14ª.
--
-- LA REGOLA. leagues.dalla_giornata, vuota per tutte le leghe che ci sono
-- già (si comportano come prima). Se c'è, la classifica, il calendario e
-- la finestra del mercato della prima giornata partono da lì e non prima.
-- La scrive solo chi gestisce il database (non anon/authenticated).
--
-- IL LUCCHETTO (Alex, 18/12). La lega si vede subito ma ci si iscrive dal
-- 24 dicembre: leagues.iscrizioni_dal. Prima di quell'ora
-- entra_lega_pubblica (e quindi anche il link d'invito, 029) dice di no.
--
-- RIESEGUIBILE. leghe_pubbliche() resta com'è: cambiarle le colonne
-- romperebbe la 013 rieseguita («cannot change return type», vedi 015). Le
-- colonne nuove le dà leghe_aperte(), accanto.
-- =====================================================================

alter table public.leagues add column if not exists dalla_giornata int;
alter table public.leagues drop constraint if exists leagues_dalla_giornata_ok;
alter table public.leagues add constraint leagues_dalla_giornata_ok
  check (dalla_giornata is null or dalla_giornata between 1 and 30);
alter table public.leagues add column if not exists iscrizioni_dal timestamptz;

-- Dalla app non si cambia (come pubblica, premi, max_membri: 060).
create or replace function public.leghe_protette() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.id := old.id;
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.season_id := old.season_id;
    new.pubblica := old.pubblica;
    new.classifica := old.classifica;
    new.max_membri := old.max_membri;
    new.premi := old.premi;
    new.dalla_giornata := old.dalla_giornata;
    new.iscrizioni_dal := old.iscrizioni_dal;
  end if;
  return new;
end $$;
revoke execute on function public.leghe_protette() from public, anon;

-- L'elenco delle pubbliche con le colonne nuove: da che giornata parte
-- ciascuna (la scheda del ritorno ha un'altra immagine e «dalla 16ª») e da
-- quando ci si iscrive (il lucchetto).
create or replace function public.leghe_aperte()
returns table(id uuid, name text, short_name text, premi jsonb, membri integer, max_membri integer,
              budget integer, creata timestamptz, dentro boolean, dalla_giornata integer,
              iscrizioni_dal timestamptz)
language sql stable security definer set search_path = public as $$
  select l.id, l.name, l.short_name, l.premi,
         (select count(*)::int from public.league_members m where m.league_id = l.id),
         l.max_membri, coalesce((l.rules->>'budget')::int, 500), l.created_at,
         exists (select 1 from public.league_members m
                  where m.league_id = l.id and m.user_id = public.current_user_id()),
         l.dalla_giornata, l.iscrizioni_dal
    from public.leagues l
   where l.pubblica
   order by l.created_at desc
   limit 100
$$;
revoke execute on function public.leghe_aperte() from public, anon;
grant execute on function public.leghe_aperte() to authenticated;

-- Entrare: come nella 013, più il lucchetto (grant in fondo al file).
create or replace function public.entra_lega_pubblica(p_league uuid, p_team text, p_color text, p_initials text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare uid text; l record; n int;
begin
  uid := public.current_user_id();
  if uid is null then raise exception 'non autenticato'; end if;
  if coalesce(trim(p_team), '') = '' then raise exception 'Serve un nome per la tua squadra'; end if;
  select id, pubblica, max_membri, iscrizioni_dal, coalesce((rules->>'budget')::int, 500) as budget
    into l from public.leagues where id = p_league;
  if l.id is null then raise exception 'Lega non trovata'; end if;
  if not l.pubblica then raise exception 'Questa lega non e'' pubblica: serve il codice invito'; end if;
  if exists (select 1 from public.league_members where league_id = l.id and user_id = uid) then
    return l.id;                      -- già dentro: non è un errore, si rientra
  end if;
  if l.iscrizioni_dal is not null and now() < l.iscrizioni_dal then
    raise exception 'Iscrizioni aperte dal %', to_char(l.iscrizioni_dal at time zone 'Europe/Rome', 'DD/MM');
  end if;
  select count(*) into n from public.league_members where league_id = l.id;
  if n >= l.max_membri then raise exception 'Lega al completo (% su %)', n, l.max_membri; end if;
  insert into public.league_members (league_id, user_id, team_name, owner_name, color, initials, credits)
  values (l.id, uid, trim(p_team), (select display_name from public.profiles where id = uid),
          coalesce(p_color, '#1B84C6'), p_initials, l.budget)
  on conflict (league_id, user_id) do nothing;
  return l.id;
end $$;

-- Il mercato della prima giornata (019/039): la tua prima giornata è la
-- prima che si chiude dopo che sei entrato, ma mai prima di quella da cui
-- parte la lega. Chi entra nel ritorno a dicembre compra fino al lock
-- della 16ª, non della 14ª.
create or replace function public.mercato_aperto(p_league uuid)
returns boolean
language plpgsql stable security definer set search_path = public as $$
declare io text; entrato timestamptz; prima int; chiude timestamptz; pubblica boolean; dalla int;
begin
  io := public.current_user_id();
  if io is null then return false; end if;
  select l.pubblica, l.dalla_giornata into pubblica, dalla from public.leagues l where l.id = p_league;
  if not coalesce(pubblica, false) then return false; end if;
  select m.created_at into entrato from public.league_members m
   where m.league_id = p_league and m.user_id = io;
  if entrato is null then return false; end if;
  if exists (select 1 from public.finestre_mercato f where now() between f.inizio and f.fine) then
    return true;
  end if;
  select min(k.matchday) into prima from public.matchday_locks k where k.lock_at > entrato;
  if prima is null then return false; end if;
  prima := greatest(prima, coalesce(dalla, 1));
  select k.lock_at into chiude from public.matchday_locks k where k.matchday = prima;
  return chiude > now();
end $$;
revoke execute on function public.mercato_aperto(uuid) from public, anon;
grant execute on function public.mercato_aperto(uuid) to authenticated;
revoke execute on function public.entra_lega_pubblica(uuid, text, text, text) from public, anon;
grant execute on function public.entra_lega_pubblica(uuid, text, text, text) to authenticated;
