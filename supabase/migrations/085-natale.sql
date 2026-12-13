-- =====================================================================
-- 085 — Le 4 sfide di Natale (Alex, 02/12/2026)
--
-- Si può rieseguire.
--
-- Dal 3 al 24 dicembre, una sfida alla settimana dentro l'app, gratis, con
-- un premio offerto da Alex (borraccia, cappellino, magliette, buono
-- Pepitos), consegnato a fine evento. Le sfide sono numerate 1-4: qui c'è
-- tutto quello che serve alla prima, «Scarta i Regali» (futsal, 13ª).
--
-- Scarta i Regali: tre pacchi, Porta, Difesa e Attacco. Aprendo un pacco il
-- database estrae 3 carte a caso dal gruppo di quel reparto
-- (natale_gruppo) e le scrive una volta sola: riaprire la pagina ridà le
-- stesse carte, quindi non si rimescola. Si tiene una carta per pacco e la
-- scelta non si cambia. Tutto si chiude con la formazione della 13ª del
-- futsal (natale_sfide.chiude_at). I punti li calcola l'app con il motore
-- del futsal, dai referti FSGC: qui ci sono solo pacchi e scelte.
--
-- Chi legge: ognuno solo i suoi pacchi; la classifica (nomi e scelte degli
-- altri) si legge solo a sfida chiusa, così nessuno copia.
-- =====================================================================

create table if not exists public.natale_sfide (
  sfida int primary key check (sfida between 1 and 4),
  nome text not null,
  apre_at timestamptz not null,
  chiude_at timestamptz not null
);

-- il gruppo da cui escono le carte: P = porte di squadra (id della
-- società), D e A = giocatori di movimento del futsal (id della scheda FSGC)
create table if not exists public.natale_gruppo (
  sfida int not null references public.natale_sfide(sfida) on delete cascade,
  reparto text not null check (reparto in ('P', 'D', 'A')),
  carta text not null check (carta ~ '^[a-z0-9_]{1,30}$'),
  primary key (sfida, reparto, carta)
);

create table if not exists public.natale_pacchi (
  user_id text not null,
  sfida int not null references public.natale_sfide(sfida) on delete cascade,
  reparto text not null check (reparto in ('P', 'D', 'A')),
  carte text[] not null check (cardinality(carte) = 3),
  scelta text check (scelta is null or scelta = any(carte)),
  aperto_at timestamptz not null default now(),
  scelto_at timestamptz,
  primary key (user_id, sfida, reparto)
);

alter table public.natale_sfide enable row level security;
alter table public.natale_gruppo enable row level security;
alter table public.natale_pacchi enable row level security;

drop policy if exists natale_sfide_leggi on public.natale_sfide;
create policy natale_sfide_leggi on public.natale_sfide for select to anon, authenticated using (true);
drop policy if exists natale_gruppo_leggi on public.natale_gruppo;
create policy natale_gruppo_leggi on public.natale_gruppo for select to anon, authenticated using (true);
drop policy if exists natale_pacchi_miei on public.natale_pacchi;
create policy natale_pacchi_miei on public.natale_pacchi for select to authenticated
  using (user_id = (select public.current_user_id()));

-- si scrive solo dalle due funzioni qui sotto
revoke all on public.natale_sfide, public.natale_gruppo, public.natale_pacchi from public, anon, authenticated;
grant select on public.natale_sfide, public.natale_gruppo to anon, authenticated;
grant select on public.natale_pacchi to authenticated;

-- Apre un pacco: la prima volta estrae 3 carte, poi ridà sempre quelle.
create or replace function public.natale_apri(p_sfida int, p_reparto text)
returns text[] language plpgsql volatile security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  s public.natale_sfide;
  c text[];
begin
  if io is null then raise exception 'Serve un account per aprire i pacchi'; end if;
  select carte into c from public.natale_pacchi where user_id = io and sfida = p_sfida and reparto = p_reparto;
  if c is not null then return c; end if;
  select * into s from public.natale_sfide where sfida = p_sfida;
  if s.sfida is null then raise exception 'Sfida sconosciuta'; end if;
  if now() < s.apre_at then raise exception 'La sfida non è ancora aperta'; end if;
  if now() >= s.chiude_at then raise exception 'La sfida è chiusa'; end if;
  if public.sono_sospeso() then raise exception 'Account sospeso'; end if;
  select array_agg(carta) into c from (
    select carta from public.natale_gruppo where sfida = p_sfida and reparto = p_reparto order by random() limit 3) x;
  if cardinality(c) is distinct from 3 then raise exception 'Pacco vuoto'; end if;
  insert into public.natale_pacchi (user_id, sfida, reparto, carte) values (io, p_sfida, p_reparto, c)
    on conflict (user_id, sfida, reparto) do nothing;
  select carte into c from public.natale_pacchi where user_id = io and sfida = p_sfida and reparto = p_reparto;
  return c;
end $$;

-- Tiene una carta del pacco: una volta sola, prima della chiusura.
create or replace function public.natale_scegli(p_sfida int, p_reparto text, p_carta text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  n int;
begin
  if io is null then raise exception 'Serve un account'; end if;
  if now() >= (select chiude_at from public.natale_sfide where sfida = p_sfida) then raise exception 'La sfida è chiusa'; end if;
  update public.natale_pacchi set scelta = p_carta, scelto_at = now()
   where user_id = io and sfida = p_sfida and reparto = p_reparto and scelta is null and p_carta = any(carte);
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Scelta non valida o già fatta'; end if;
end $$;

-- La classifica: chi ha scelto in tutti e tre i pacchi, con le sue carte e
-- l'ora dell'ultima scelta (a pari punti vince chi ha finito prima). Prima
-- della chiusura ognuno vede solo sé stesso.
create or replace function public.natale_classifica(p_sfida int)
returns table (user_id text, nome text, porta text, difesa text, attacco text, finito_at timestamptz, mio boolean)
language sql stable security definer set search_path = public as $$
  with chiusa as (select now() >= chiude_at as si from public.natale_sfide where sfida = p_sfida),
  righe as (
    select p.user_id,
           max(p.scelta) filter (where p.reparto = 'P') as porta,
           max(p.scelta) filter (where p.reparto = 'D') as difesa,
           max(p.scelta) filter (where p.reparto = 'A') as attacco,
           max(p.scelto_at) as finito_at
      from public.natale_pacchi p
     where p.sfida = p_sfida and p.scelta is not null
     group by p.user_id
    having count(*) = 3
  )
  select r.user_id, coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), r.porta, r.difesa, r.attacco, r.finito_at,
         r.user_id = public.current_user_id()
    from righe r left join public.profiles pr on pr.id = r.user_id
   where (select si from chiusa) or r.user_id = public.current_user_id()
$$;

revoke all on function public.natale_apri(int, text), public.natale_scegli(int, text, text), public.natale_classifica(int) from public, anon;
grant execute on function public.natale_apri(int, text), public.natale_scegli(int, text, text), public.natale_classifica(int) to authenticated;

-- ---------------------------------------------------------------------
-- Sfida 1, Scarta i Regali: dal 3/12 alla chiusura della 13ª del futsal
-- (lun 7/12 20:05). Gruppo calcolato il 02/12 con i referti fino all'11ª:
-- le 14 porte che giocano la 13ª (riposa la Juvenes) e i 18 migliori per
-- media di Difesa e di Attacco (almeno 3 presenze, in campo nelle ultime
-- 3 giornate, squadra in campo nella 13ª).
-- ---------------------------------------------------------------------
insert into public.natale_sfide (sfida, nome, apre_at, chiude_at) values
  (1, 'Scarta i Regali', '2026-12-02T12:00:00Z', '2026-12-07T19:05:00Z')
on conflict (sfida) do update set nome = excluded.nome, apre_at = excluded.apre_at, chiude_at = excluded.chiude_at;

insert into public.natale_gruppo (sfida, reparto, carta)
select 1, 'P', unnest(array['cailungo','cosmos','domagnano','faetano','fiorentino','folgore','lafiorita','libertas','murata','pennarossa','sangiovanni','trefiori','trepenne','virtus'])
union all
select 1, 'D', unnest(array['f546','f147','f699','f149','f1224','f281','f221','f125','f1220','f107','f1238','f4','f80','f199','f1230','f342','f142','f1210'])
union all
select 1, 'A', unnest(array['f262','f100','f361','f44','f1215','f261','f26','f83','f45','f272','f292','f220','f102','f271','f363','f969','f332','f1000'])
on conflict do nothing;

comment on table public.natale_pacchi is
  'Le 4 sfide di Natale (085): i pacchi aperti (3 carte estratte una volta sola) e la carta tenuta. Si scrive solo con natale_apri e natale_scegli.';
