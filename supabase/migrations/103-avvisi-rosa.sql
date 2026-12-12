-- =====================================================================
-- 103 — Avvisi sulla formazione consegnata: titolari che non giocano e
--       capitano non scelto
--
-- Da eseguire DOPO la 042 (squalifiche), la 052 (avvisi), la 091
-- (indisponibili). Si può rieseguire.
--
-- PERCHÉ (Alex, 11/12, priorità 1 dei prossimi 30 giorni). Il promemoria
-- avvisa solo chi la formazione non l'ha consegnata. Chi l'ha consegnata
-- con dentro uno squalificato o un infortunato, o senza capitano, lo scopre
-- a giornata finita. Adesso riceve un avviso prima della chiusura, con il
-- tempo per cambiarla, e toccandolo si apre la formazione di quella lega.
--
-- COSA CONTA COME «NON GIOCA». Solo quello che è confermato:
--  - squalificato: una riga del Giudice Dati in squalifiche (vince sempre),
--    oppure l'espulsione nella giornata prima presa dai referti ufficiali
--    (p_espulsi, calcolata da scripts/avvisi-rosa.mjs con la stessa regola
--    dell'app) quando nessuna riga la annulla;
--  - infortunato o indisponibile: una riga in indisponibili, che scrive chi
--    amministra o il calciatore stesso col codice del personaggio.
-- Voci e dubbi non stanno in nessuna tabella, quindi non partono mai.
--
-- UNA VOLTA SOLA. Un segno per (giornata, squadra, telefono, problema): lo
-- stesso squalificato non si ripete a ogni giro, un problema nuovo (una
-- squalifica scritta il venerdì) sì. Il segno si mette mentre si restituisce
-- la lista, con un'unica istruzione, come in 009 e 052; se la spedizione
-- fallisce per un motivo passeggero, chi spedisce lo toglie e si riprova.
--
-- QUANDO. Lo decide la funzione promemoria (rosa.js): da 48 a 2 ore prima
-- della chiusura e solo di giorno. Qui si aggiunge che la formazione deve
-- essere salvata da almeno mezz'ora, per non disturbare chi la sta ancora
-- sistemando.
--
-- Le chiama solo la funzione promemoria col service role: da fuori no.
--
-- RIPRISTINO (non tocca nessun'altra tabella: questa migrazione aggiunge e
-- basta, non cambia ne' cancella niente di quello che c'era):
--   drop function if exists public.avvisi_rosa(int, text[]);
--   drop function if exists public.avvisi_rosa_da_rifare(int, jsonb);
--   drop table if exists public.avvisi_rosa_inviati;
-- e prima la funzione promemoria torna alla versione senza il tipo 'rosa'
-- (index.ts di main prima della 103, senza rosa.js), se no il passo orario
-- che la chiama prende 500.
-- =====================================================================

create table if not exists public.avvisi_rosa_inviati (
  giornata   int  not null check (giornata between 1 and 60),
  member_id  uuid not null references public.league_members(id) on delete cascade,
  endpoint   text not null,
  problema   text not null check (char_length(problema) <= 80),  -- 'capitano', 'sq:<id>', 'inf:<id>', 'out:<id>'
  inviato_at timestamptz not null default now(),
  primary key (giornata, member_id, endpoint, problema)
);
alter table public.avvisi_rosa_inviati enable row level security;
revoke all on table public.avvisi_rosa_inviati from public, anon, authenticated;

drop function if exists public.avvisi_rosa(int, text[]);
create function public.avvisi_rosa(p_giornata int, p_espulsi text[] default '{}')
returns table (endpoint text, p256dh text, auth text, member_id uuid, league_id uuid,
               team_name text, league_name text, problema text, player_id text, nome text, nota text)
language sql volatile security definer set search_path = public as $$
  with formazioni as (
    select li.league_id, li.member_id, li.lineup, m.team_name, l.name as league_name,
           m.user_id, m.vice_user_id
      from public.lineups li
      join public.league_members m on m.id = li.member_id and m.league_id = li.league_id
      join public.leagues l on l.id = li.league_id
     where li.matchday = p_giornata
       and li.submitted_at < now() - interval '30 minutes'
  ), titolari as (
    select f.*, x.pid
      from formazioni f
      cross join lateral jsonb_array_elements_text(
        case when jsonb_typeof(f.lineup -> 'starters') = 'array' then f.lineup -> 'starters' else '[]'::jsonb end
      ) as x(pid)
     where x.pid is not null and x.pid <> ''
  ), squalificati as (
    select t.league_id, t.member_id, t.team_name, t.league_name, t.user_id, t.vice_user_id,
           'sq:' || t.pid as problema, t.pid as player_id, q.nota
      from titolari t
      left join public.squalifiche q on q.player_id = t.pid and q.matchday = p_giornata
     where coalesce(q.squalificato, t.pid = any(coalesce(p_espulsi, '{}'::text[])))
  ), problemi as (
    select * from squalificati
    union all
    select t.league_id, t.member_id, t.team_name, t.league_name, t.user_id, t.vice_user_id,
           case i.motivo when 'infortunato' then 'inf:' else 'out:' end || t.pid, t.pid, i.nota
      from titolari t
      join public.indisponibili i on i.player_id = t.pid and i.matchday = p_giornata
     where not exists (select 1 from squalificati s where s.member_id = t.member_id and s.player_id = t.pid)
    union all
    select f.league_id, f.member_id, f.team_name, f.league_name, f.user_id, f.vice_user_id,
           'capitano', null, null
      from formazioni f
     where coalesce(f.lineup ->> 'captainId', '') = ''
  ), candidati as (
    select distinct p.*, s.endpoint, s.p256dh, s.auth
      from problemi p
      join public.push_subscriptions s
        on (s.user_id = p.user_id or s.user_id = p.vice_user_id) and s.failed_at is null
  ), nuovi as (
    insert into public.avvisi_rosa_inviati (giornata, member_id, endpoint, problema)
    select distinct p_giornata, c.member_id, c.endpoint, c.problema from candidati c
    on conflict (giornata, member_id, endpoint, problema) do nothing
    returning member_id, endpoint, problema
  )
  select c.endpoint, c.p256dh, c.auth, c.member_id, c.league_id, c.team_name, c.league_name,
         c.problema, c.player_id, coalesce(qt.nome, c.player_id), c.nota
    from candidati c
    join nuovi n on n.member_id = c.member_id and n.endpoint = c.endpoint and n.problema = c.problema
    left join public.quotazioni qt on qt.player_id = c.player_id
$$;
revoke execute on function public.avvisi_rosa(int, text[]) from public, anon, authenticated;

-- Spedizione fallita per un motivo passeggero: si tolgono solo i segni di
-- quell'avviso (squadra, telefono, problemi), la corsa dopo riprova.
drop function if exists public.avvisi_rosa_da_rifare(int, jsonb);
create function public.avvisi_rosa_da_rifare(p_giornata int, p_righe jsonb)
returns int
language sql volatile security definer set search_path = public as $$
  with tolti as (
    delete from public.avvisi_rosa_inviati a
     using jsonb_to_recordset(coalesce(p_righe, '[]'::jsonb)) as x(member_id uuid, endpoint text, problema text)
     where a.giornata = p_giornata and a.member_id = x.member_id
       and a.endpoint = x.endpoint and a.problema = x.problema
    returning 1
  ) select count(*)::int from tolti
$$;
revoke execute on function public.avvisi_rosa_da_rifare(int, jsonb) from public, anon, authenticated;

-- Controllo: la tabella c'è e le due funzioni non le chiama nessuno da fuori.
select count(*) as avvisi_rosa_segnati from public.avvisi_rosa_inviati;
