-- 081 — Lo sponsor intorno al campo della formazione, e i conteggi per posto.
--
-- Fino alla 080 lo sponsor aveva un posto solo: la fascia in Home. Dal primo
-- sponsor (Pepitos, 1/12/2026) ne ha due:
--   - 'home'        la fascia di sempre, sotto il montepremi;
--   - 'formazione'  la cornice intorno al campo dove si schiera la squadra;
--   - 'futsal'      la stessa cornice intorno al campo del FantaFutsal.
--
-- La cornice si accende per sponsor (colonna `cornice`), con il colore di
-- fondo e, se c'e', la scritta del marchio (immagine larga) al posto del
-- nome, e un prodotto a meta' di ogni lato (`simbolo_url` a destra,
-- `simbolo_sx_url` a sinistra). Senza cornice lo sponsor resta solo in Home, come prima.
--
-- I CONTEGGI PER POSTO. Chi paga vuole sapere dove lo guardano e dove lo
-- toccano: un numero solo mescola due spazi che valgono diverso. Quindi la
-- tabella dei conteggi prende la colonna `posto`, e la chiave diventa
-- (sponsor, giorno, posto). Le righe che c'erano diventano 'home' (alla data
-- della migrazione la tabella e' vuota).
--
-- Il contatore resta l'unica porta di scrittura. La firma a due argomenti
-- resta, e conta 'home': i telefoni con il codice di prima continuano a
-- contare giusto finche' non si aggiornano.

alter table public.sponsor
  add column if not exists cornice boolean not null default false,
  add column if not exists colore text,
  add column if not exists scritta_url text,
  add column if not exists simbolo_url text,
  add column if not exists simbolo_sx_url text;

comment on column public.sponsor.cornice is
  'Acceso: lo sponsor incornicia anche il campo della formazione (posto ''formazione'').';
comment on column public.sponsor.colore is
  'Colore di fondo della cornice, #rrggbb. Vuoto: nero.';
comment on column public.sponsor.scritta_url is
  'La scritta del marchio (immagine larga, chiara su fondo scuro) per la cornice. Vuota: il nome.';
comment on column public.sponsor.simbolo_url is
  'Un prodotto a meta'' del lato destro della cornice, dritto e un po'' dentro il campo (sfondo trasparente). Vuoto: un punto.';
comment on column public.sponsor.simbolo_sx_url is
  'Il prodotto del lato sinistro. Vuoto: lo stesso del destro.';

alter table public.sponsor
  drop constraint if exists sponsor_colore_ok;
alter table public.sponsor
  add constraint sponsor_colore_ok check (colore is null or colore ~ '^#[0-9a-fA-F]{6}$');

alter table public.sponsor_conteggi
  add column if not exists posto text not null default 'home';

alter table public.sponsor_conteggi
  drop constraint if exists sponsor_conteggi_posto_ok;
alter table public.sponsor_conteggi
  add constraint sponsor_conteggi_posto_ok check (posto in ('home', 'formazione', 'futsal'));

alter table public.sponsor_conteggi drop constraint if exists sponsor_conteggi_pkey;
alter table public.sponsor_conteggi add primary key (sponsor_id, giorno, posto);

create or replace function public.conta_sponsor(p_sponsor uuid, p_tipo text, p_posto text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_lega uuid; v_cornice boolean;
begin
  if p_tipo not in ('vista', 'tocco') then
    raise exception 'tipo sconosciuto: %', p_tipo;
  end if;
  if p_posto not in ('home', 'formazione', 'futsal') then
    raise exception 'posto sconosciuto: %', p_posto;
  end if;
  select s.lega_id, s.cornice into v_lega, v_cornice
    from public.sponsor s
   where s.id = p_sponsor and s.attivo
     and s.dal <= current_date
     and (s.al is null or s.al >= current_date);
  if not found then
    return;                                   -- fuori finestra, spento, o inesistente
  end if;
  if v_lega is not null and not public.is_league_member(v_lega) then
    return;                                   -- non e' la tua lega: non conti
  end if;
  if p_posto in ('formazione', 'futsal') and not v_cornice then
    return;                                   -- quello spazio non l'ha comprato
  end if;
  insert into public.sponsor_conteggi as c (sponsor_id, giorno, posto, viste, tocchi)
  values (p_sponsor, current_date, p_posto,
          case when p_tipo = 'vista' then 1 else 0 end,
          case when p_tipo = 'tocco' then 1 else 0 end)
  on conflict (sponsor_id, giorno, posto) do update
    set viste = c.viste + excluded.viste,
        tocchi = c.tocchi + excluded.tocchi;
end;
$$;

revoke all on function public.conta_sponsor(uuid, text, text) from public;
grant execute on function public.conta_sponsor(uuid, text, text) to anon, authenticated;

-- La firma di prima: i telefoni non ancora aggiornati contano la Home.
create or replace function public.conta_sponsor(p_sponsor uuid, p_tipo text)
returns void
language sql security definer set search_path = public as $$
  select public.conta_sponsor(p_sponsor, p_tipo, 'home');
$$;

revoke all on function public.conta_sponsor(uuid, text) from public;
grant execute on function public.conta_sponsor(uuid, text) to anon, authenticated;
