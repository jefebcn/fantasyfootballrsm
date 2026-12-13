-- =====================================================================
-- 087 — Sfida di Natale n. 4: PALLEGGI CON TITO (Alex, 02/12/2026)
--
-- Si può rieseguire.
--
-- Dal 21 al 24 dicembre (chiude la vigilia alle 21) un minigioco nell'app:
-- tocchi lo schermo per tenere il pallone in aria, la velocità cresce.
-- Conta il record dei 4 giorni; a pari record vince chi l'ha fatto prima.
-- Partite illimitate, classifica dal vivo con nomi e record (Alex, 02/12).
-- Premio: un buono Pepitos.
--
-- Contro i trucchi il telefono non manda il punteggio: manda i tocchi.
--  1. natale_palleggi_via()   (chi gioca) apre una partita, con un seme a
--     caso e l'ora del via presa qui; chiude come «scartata» un'eventuale
--     partita lasciata a metà, così non se ne giocano due insieme;
--  2. la funzione Edge «palleggi» riceve i tocchi, rifà la partita con lo
--     stesso motore dell'app (src/palleggi.js) e conta i palleggi;
--  3. natale_palleggi_chiudi() (solo il server, con la chiave di servizio)
--     salva il risultato e controlla l'orologio: la partita deve essere
--     durata davvero, qui, almeno quanto dicono i tocchi.
-- I tocchi restano salvati: chi amministra l'app può rivedere le partite
-- record (natale_palleggi_tocchi) prima di consegnare il premio.
--
-- Fino al 21/12 l'app mostra solo «Sfida a sorpresa».
-- =====================================================================

insert into public.natale_sfide (sfida, nome, apre_at, chiude_at) values
  (4, 'Palleggi con Tito', '2026-12-20T23:00:00Z', '2026-12-24T20:00:00Z')
on conflict (sfida) do update set nome = excluded.nome, apre_at = excluded.apre_at, chiude_at = excluded.chiude_at;

create table if not exists public.natale_palleggi (
  id bigint generated always as identity primary key,
  user_id text not null,
  seme bigint not null check (seme between 0 and 4294967295),
  via_at timestamptz not null default now(),
  fine_at timestamptz,
  stato text not null default 'in corso' check (stato in ('in corso', 'valida', 'scartata')),
  palleggi int check (palleggi is null or palleggi >= 0),
  durata_ms int,
  tocchi jsonb,
  motivo text
);
create index if not exists natale_palleggi_utente on public.natale_palleggi (user_id, stato);
create index if not exists natale_palleggi_record on public.natale_palleggi (palleggi desc, fine_at) where stato = 'valida';

alter table public.natale_palleggi enable row level security;
-- nessuna lettura diretta: i tocchi e i semi non si vedono dal telefono
revoke all on public.natale_palleggi from public, anon, authenticated;

-- 1. Il via: una partita nuova, col suo seme.
create or replace function public.natale_palleggi_via()
returns table (id bigint, seme bigint, via_at timestamptz)
language plpgsql volatile security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  s public.natale_sfide;
begin
  if io is null then raise exception 'Serve un account per giocare'; end if;
  select * into s from public.natale_sfide where sfida = 4;
  if s.sfida is null then raise exception 'Sfida sconosciuta'; end if;
  if now() < s.apre_at then raise exception 'La sfida non è ancora aperta'; end if;
  if now() >= s.chiude_at then raise exception 'La sfida è chiusa'; end if;
  if public.sono_sospeso() then raise exception 'Account sospeso'; end if;
  update public.natale_palleggi p set stato = 'scartata', fine_at = now(), motivo = 'lasciata a metà'
   where p.user_id = io and p.stato = 'in corso';
  return query
    insert into public.natale_palleggi (user_id, seme)
    values (io, floor(random() * 4294967296)::bigint)
    returning natale_palleggi.id, natale_palleggi.seme, natale_palleggi.via_at;
end $$;

-- 2. Il server legge la partita da controllare (seme e via).
create or replace function public.natale_palleggi_da_controllare(p_id bigint, p_user text)
returns table (seme bigint, stato text)
language sql stable security definer set search_path = public as $$
  select seme, stato from public.natale_palleggi where id = p_id and user_id = p_user
$$;

-- 3. Il server salva il risultato rifatto. Valida solo se: la partita era in
-- corso ed è l'ultima aperta di quella persona, è cominciata prima della
-- chiusura, e il tempo passato qui dal via copre la durata dei tocchi (1 s di
-- margine). Le partite più vecchie di 20 minuti dal via non valgono più.
create or replace function public.natale_palleggi_chiudi(p_id bigint, p_user text, p_ok boolean, p_palleggi int, p_durata_ms int, p_tocchi jsonb, p_motivo text)
returns table (stato text, palleggi int, motivo text)
language plpgsql volatile security definer set search_path = public as $$
declare
  p public.natale_palleggi;
  passati_ms numeric;
  esito text := 'valida';
  perche text := null;
begin
  select * into p from public.natale_palleggi where id = p_id and user_id = p_user for update;
  if p.id is null then raise exception 'Partita sconosciuta'; end if;
  if p.stato <> 'in corso' then raise exception 'Partita già chiusa'; end if;
  passati_ms := extract(epoch from (now() - p.via_at)) * 1000;
  if not p_ok then esito := 'scartata'; perche := coalesce(p_motivo, 'tocchi non validi');
  elsif p.via_at >= (select chiude_at from public.natale_sfide where sfida = 4) then esito := 'scartata'; perche := 'cominciata a sfida chiusa';
  elsif passati_ms + 1000 < p_durata_ms then esito := 'scartata'; perche := 'più veloce dell''orologio';
  elsif passati_ms > p_durata_ms + 20 * 60 * 1000 then esito := 'scartata'; perche := 'mandata troppo tardi';
  end if;
  update public.natale_palleggi x
     set stato = esito, fine_at = now(), palleggi = case when esito = 'valida' then p_palleggi end,
         durata_ms = p_durata_ms, tocchi = p_tocchi, motivo = perche
   where x.id = p_id;
  return query select esito, case when esito = 'valida' then p_palleggi end, perche;
end $$;

-- 4. La classifica, dal vivo: il record di ognuno (la prima partita che l'ha
-- fatto), quante partite valide, e se la riga è la mia. Niente id utente.
create or replace function public.natale_palleggi_classifica()
returns table (nome text, record int, fatto_at timestamptz, partite int, mio boolean, partita bigint)
language sql stable security definer set search_path = public as $$
  with valide as (
    select p.*, row_number() over (partition by p.user_id order by p.palleggi desc, p.fine_at) as k,
           count(*) over (partition by p.user_id) as quante
      from public.natale_palleggi p
     where p.stato = 'valida' and p.palleggi > 0
  )
  select coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), v.palleggi, v.fine_at, v.quante::int,
         v.user_id = public.current_user_id(),
         case when public.is_admin() then v.id end
    from valide v left join public.profiles pr on pr.id = v.user_id
   where v.k = 1
   order by v.palleggi desc, v.fine_at
$$;

-- 5. Per chi amministra: i tocchi di una partita, per rivederla.
create or replace function public.natale_palleggi_tocchi(p_id bigint)
returns table (seme bigint, tocchi jsonb, palleggi int, durata_ms int, via_at timestamptz, fine_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo chi amministra l''app'; end if;
  return query select p.seme, p.tocchi, p.palleggi, p.durata_ms, p.via_at, p.fine_at from public.natale_palleggi p where p.id = p_id;
end $$;

revoke all on function public.natale_palleggi_via(), public.natale_palleggi_classifica(), public.natale_palleggi_tocchi(bigint),
  public.natale_palleggi_da_controllare(bigint, text), public.natale_palleggi_chiudi(bigint, text, boolean, int, int, jsonb, text)
  from public, anon, authenticated;
grant execute on function public.natale_palleggi_via(), public.natale_palleggi_classifica(), public.natale_palleggi_tocchi(bigint) to authenticated;
-- queste due solo dal server (funzione Edge con la chiave di servizio)
grant execute on function public.natale_palleggi_da_controllare(bigint, text), public.natale_palleggi_chiudi(bigint, text, boolean, int, int, jsonb, text) to service_role;

comment on table public.natale_palleggi is
  'Sfida di Natale 4 (087), Palleggi con Tito: una riga per partita, coi tocchi. Si scrive solo con natale_palleggi_via e, dal server, natale_palleggi_chiudi.';
