-- SFIDA DI NATALE 3, COPPIA DI NATALE (Alex, 15/12/2026). Calcio a 11, 14ª giornata.
--
-- Si gioca in due: uno crea la coppia e manda il link (#/natale/coppia?c=CODICE)
-- a un amico, che entra. Ciascuno apre un pacco con 3 giocatori a sorpresa
-- (stesse funzioni di 085/099: natale_apri / natale_scegli, reparto 'A') e ne
-- tiene uno. Punti della coppia = somma dei fantapunti dei due giocatori nella
-- 14ª, calcolati nell'app coi referti ufficiali. A pari punti vince la coppia
-- che ha finito prima (la seconda scelta delle due). Premio: 2 magliette, una
-- a testa.
--
-- Regole del database:
--  - ognuno sta in una sola coppia per sfida (unique su a e su b, e un controllo
--    incrociato nelle funzioni); da solo si può lasciare la coppia o passare a
--    un'altra, una volta in due la coppia non si cambia;
--  - si entra e si crea solo a sfida aperta;
--  - il compagno vede la scelta dell'altro (si gioca insieme), la classifica
--    con nomi e giocatori di tutti si vede a sfida chiusa.

insert into public.natale_sfide (sfida, nome, apre_at, chiude_at) values
  (3, 'Coppia di Natale', '2026-12-15T00:00:00Z', '2026-12-19T13:50:00Z')
on conflict (sfida) do update set nome = excluded.nome, apre_at = excluded.apre_at, chiude_at = excluded.chiude_at;

-- 30 giocatori di movimento delle squadre in campo nella 14ª, i migliori per
-- media fantavoto fino alla 13ª (almeno 7 voti, in campo nella 12ª o 13ª, al
-- massimo 3 per squadra, niente squalificati dalla 13ª)
insert into public.natale_gruppo (sfida, reparto, carta)
select 3, 'A', unnest(array['folgore_23','folgore_12','cosmos_23','trefiori_9','virtus_5','trefiori_7','pennarossa_24','trefiori_25',
  'cosmos_21','virtus_7','murata_18','folgore_14','virtus_15','trepenne_9','cailungo_13','lafiorita_11','trepenne_4','cailungo_27',
  'lafiorita_21','cailungo_25','cosmos_19','lafiorita_22','trepenne_5','faetano_14','sangiovanni_21','juvenes_10','murata_21',
  'domagnano_22','libertas_14','pennarossa_5'])
on conflict do nothing;

create table if not exists public.natale_coppie (
  sfida int not null references public.natale_sfide(sfida) on delete cascade,
  codice text not null check (codice ~ '^[A-Z0-9]{6}$'),
  a text not null,                -- chi l'ha creata
  b text,                         -- chi è entrato col link
  creata_at timestamptz not null default now(),
  unita_at timestamptz,
  primary key (sfida, codice),
  unique (sfida, a),
  unique (sfida, b),
  check (b is null or b <> a)
);
alter table public.natale_coppie enable row level security;
revoke all on public.natale_coppie from public, anon, authenticated;
-- niente lettura diretta: solo le funzioni qui sotto

create or replace function public.natale_coppia_crea(p_sfida int)
returns text language plpgsql volatile security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  s public.natale_sfide;
  c text;
begin
  if io is null then raise exception 'Serve un account'; end if;
  select codice into c from public.natale_coppie where sfida = p_sfida and (a = io or b = io);
  if c is not null then return c; end if;
  select * into s from public.natale_sfide where sfida = p_sfida;
  if s.sfida is null then raise exception 'Sfida sconosciuta'; end if;
  if now() < s.apre_at then raise exception 'La sfida non è ancora aperta'; end if;
  if now() >= s.chiude_at then raise exception 'La sfida è chiusa'; end if;
  if public.sono_sospeso() then raise exception 'Account sospeso'; end if;
  for i in 1..8 loop
    c := upper(substr(translate(md5(random()::text || clock_timestamp()::text), '01', 'XY'), 1, 6));
    begin
      insert into public.natale_coppie (sfida, codice, a) values (p_sfida, c, io);
      return c;
    exception when unique_violation then
      -- codice già usato (rarissimo) o creata da un'altra scheda nello stesso istante
      select codice into c from public.natale_coppie where sfida = p_sfida and a = io;
      if c is not null then return c; end if;
    end;
  end loop;
  raise exception 'Riprova fra un attimo';
end $$;

create or replace function public.natale_coppia_entra(p_sfida int, p_codice text)
returns void language plpgsql volatile security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  s public.natale_sfide;
  k public.natale_coppie;
  mia public.natale_coppie;
begin
  if io is null then raise exception 'Serve un account'; end if;
  select * into s from public.natale_sfide where sfida = p_sfida;
  if s.sfida is null then raise exception 'Sfida sconosciuta'; end if;
  if now() < s.apre_at then raise exception 'La sfida non è ancora aperta'; end if;
  if now() >= s.chiude_at then raise exception 'La sfida è chiusa'; end if;
  if public.sono_sospeso() then raise exception 'Account sospeso'; end if;
  select * into k from public.natale_coppie where sfida = p_sfida and codice = upper(trim(p_codice)) for update;
  if k.codice is null then raise exception 'Codice non trovato'; end if;
  if k.a = io or k.b = io then return; end if;
  if k.b is not null then raise exception 'Questa coppia è già completa'; end if;
  select * into mia from public.natale_coppie where sfida = p_sfida and (a = io or b = io);
  if mia.codice is not null then
    if mia.b is not null or mia.a <> io then raise exception 'Sei già in una coppia'; end if;
    delete from public.natale_coppie where sfida = p_sfida and codice = mia.codice; -- eri da solo: passi a questa
  end if;
  update public.natale_coppie set b = io, unita_at = now() where sfida = p_sfida and codice = k.codice;
end $$;

-- Da solo si può lasciare la coppia (il codice non vale più); in due no.
create or replace function public.natale_coppia_lascia(p_sfida int)
returns void language plpgsql volatile security definer set search_path = public as $$
declare io text := public.current_user_id(); n int;
begin
  if io is null then raise exception 'Serve un account'; end if;
  delete from public.natale_coppie where sfida = p_sfida and a = io and b is null;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'In due la coppia non si cambia'; end if;
end $$;

-- Chi ti invita: il nome di chi ha creato la coppia, e se c'è ancora posto.
create or replace function public.natale_coppia_vedi(p_sfida int, p_codice text)
returns table (nome text, libera boolean, mia boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), k.b is null,
         public.current_user_id() in (k.a, coalesce(k.b, ''))
    from public.natale_coppie k left join public.profiles pr on pr.id = k.a
   where k.sfida = p_sfida and k.codice = upper(trim(p_codice))
$$;

-- La mia coppia: il codice, il compagno e la sua scelta (si gioca insieme).
create or replace function public.natale_coppia_mia(p_sfida int)
returns table (codice text, creatore boolean, compagno text, compagno_scelta text, compagno_scelto_at timestamptz)
language sql stable security definer set search_path = public as $$
  select k.codice, k.a = io.id,
         case when x.altro is null then null else coalesce(nullif(trim(pr.display_name), ''), 'Giocatore') end,
         p.scelta, p.scelto_at
    from (select public.current_user_id() as id) io
    join public.natale_coppie k on k.sfida = p_sfida and io.id in (k.a, coalesce(k.b, ''))
    cross join lateral (select case when k.a = io.id then k.b else k.a end as altro) x
    left join public.profiles pr on pr.id = x.altro
    left join public.natale_pacchi p on p.user_id = x.altro and p.sfida = p_sfida and p.reparto = 'A'
$$;

-- La classifica delle coppie complete (tutti e due hanno scelto). A sfida
-- aperta ognuno vede solo la sua.
create or replace function public.natale_classifica_coppie(p_sfida int)
returns table (codice text, nome_a text, scelta_a text, nome_b text, scelta_b text, finito_at timestamptz, mio boolean)
language sql stable security definer set search_path = public as $$
  with chiusa as (select now() >= chiude_at as si from public.natale_sfide where sfida = p_sfida)
  select k.codice,
         coalesce(nullif(trim(pa.display_name), ''), 'Giocatore'), xa.scelta,
         coalesce(nullif(trim(pb.display_name), ''), 'Giocatore'), xb.scelta,
         greatest(xa.scelto_at, xb.scelto_at),
         public.current_user_id() in (k.a, k.b)
    from public.natale_coppie k
    join public.natale_pacchi xa on xa.user_id = k.a and xa.sfida = k.sfida and xa.reparto = 'A' and xa.scelta is not null
    join public.natale_pacchi xb on xb.user_id = k.b and xb.sfida = k.sfida and xb.reparto = 'A' and xb.scelta is not null
    left join public.profiles pa on pa.id = k.a
    left join public.profiles pb on pb.id = k.b
   where k.sfida = p_sfida and ((select si from chiusa) or public.current_user_id() in (k.a, k.b))
$$;

-- La classifica singola (085/099): nella 3 basta una scelta, come nella 2.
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
    having count(*) = case when p_sfida in (2, 3) then 1 else 3 end
  )
  select r.user_id, coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), r.porta, r.difesa, r.attacco, r.finito_at,
         r.user_id = public.current_user_id()
    from righe r left join public.profiles pr on pr.id = r.user_id
   where (select si from chiusa) or r.user_id = public.current_user_id()
$$;

revoke all on function public.natale_coppia_crea(int), public.natale_coppia_entra(int, text), public.natale_coppia_lascia(int),
  public.natale_coppia_vedi(int, text), public.natale_coppia_mia(int), public.natale_classifica_coppie(int), public.natale_classifica(int) from public, anon;
grant execute on function public.natale_coppia_crea(int), public.natale_coppia_entra(int, text), public.natale_coppia_lascia(int),
  public.natale_coppia_vedi(int, text), public.natale_coppia_mia(int), public.natale_classifica_coppie(int), public.natale_classifica(int) to authenticated;

comment on table public.natale_coppie is
  'Sfida di Natale 3, Coppia di Natale (104): chi gioca con chi. Si scrive solo con natale_coppia_crea, _entra e _lascia.';

-- Per il pannello admin (Alex, 15/12: «che si capisca chi ha invitato chi e
-- che stanno giocando insieme»). Solo il proprietario: le coppie con i nomi
-- (servono anche a consegnare le magliette), quando l'amico è entrato col
-- link, e se i due hanno già tenuto il giocatore. Più chi ha aperto il pacco
-- ma non è in nessuna coppia (non può vincere).
create or replace function public.admin_natale_coppie(p_sfida int default 3)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare ris jsonb;
begin
  if not public.is_owner() then
    raise exception 'solo il proprietario dell''app' using errcode = '42501';
  end if;
  with c as (
    select k.codice, k.creata_at, k.unita_at,
           coalesce(nullif(trim(pa.display_name), ''), 'Giocatore') as invita,
           case when k.b is null then null else coalesce(nullif(trim(pb.display_name), ''), 'Giocatore') end as invitato,
           xa.scelta as scelta_a, xa.scelto_at as scelto_a_at, xb.scelta as scelta_b, xb.scelto_at as scelto_b_at
      from public.natale_coppie k
      left join public.profiles pa on pa.id = k.a
      left join public.profiles pb on pb.id = k.b
      left join public.natale_pacchi xa on xa.user_id = k.a and xa.sfida = k.sfida and xa.reparto = 'A'
      left join public.natale_pacchi xb on xb.user_id = k.b and xb.sfida = k.sfida and xb.reparto = 'A'
     where k.sfida = p_sfida
  )
  select jsonb_build_object(
    'complete', (select count(*) from c where invitato is not null),
    'in_attesa', (select count(*) from c where invitato is null),
    'pronte', (select count(*) from c where invitato is not null and scelta_a is not null and scelta_b is not null),
    'senza_coppia', (select count(*) from public.natale_pacchi p where p.sfida = p_sfida
                       and not exists (select 1 from public.natale_coppie k where k.sfida = p_sfida and p.user_id in (k.a, coalesce(k.b, '')))),
    'coppie', coalesce((select jsonb_agg(to_jsonb(c) order by c.unita_at desc nulls last, c.creata_at desc) from c), '[]'::jsonb)
  ) into ris;
  return ris;
end $$;
revoke all on function public.admin_natale_coppie(int) from public, anon;
grant execute on function public.admin_natale_coppie(int) to authenticated;
