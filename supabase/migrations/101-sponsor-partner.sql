-- =====================================================================
-- 101 · Sponsor partner (Alex, 10/12/2026)
--
-- Dal 1/12 c'e' uno sponsor solo (Pepitos Eyewear) e l'app ne mostra uno
-- alla volta: il piu' recente. Arriva il secondo (Il Matterello), paga meno,
-- e domani ne puo' arrivare un terzo. Con una regola sola il nuovo avrebbe
-- preso il posto di chi paga di piu'.
--
-- Due livelli:
--   - 'principale'  la fascia grande in Home e la cornice del campo
--                   (formazione e futsal). Uno alla volta, come prima.
--   - 'partner'     una fila di nomi piccoli «Con il sostegno di» in Home e
--                   nella Home del futsal, e un posto nella pagina «I nostri
--                   sponsor». Quanti se ne vuole: la fila regge tutti.
--
-- Il contatore impara tre posti nuovi, ognuno contato a parte come i tre
-- della 081 (una vista = un telefono in un giorno, si decide sul telefono):
--   - 'fila'         la fila dei partner nella Home del calcio;
--   - 'fila_futsal'  la stessa fila nella Home del futsal;
--   - 'pagina'       la pagina «I nostri sponsor» (principale e partner).
-- La fascia grande e la cornice restano del principale: un partner non le
-- conta, perche' quello spazio non l'ha comprato.
-- =====================================================================

alter table public.sponsor
  add column if not exists livello text not null default 'principale';

alter table public.sponsor drop constraint if exists sponsor_livello_check;
alter table public.sponsor add constraint sponsor_livello_check
  check (livello in ('principale', 'partner'));

comment on column public.sponsor.livello is
  'principale = fascia grande in Home e cornice del campo; partner = fila piccola in Home e futsal e pagina sponsor (101).';

-- la tabella dei conteggi accettava solo i tre posti della 081: senza
-- allargare il vincolo, i posti nuovi darebbero errore al contatore
alter table public.sponsor_conteggi
  drop constraint if exists sponsor_conteggi_posto_ok;
alter table public.sponsor_conteggi
  add constraint sponsor_conteggi_posto_ok
  check (posto in ('home', 'formazione', 'futsal', 'fila', 'fila_futsal', 'pagina'));

create or replace function public.conta_sponsor(p_sponsor uuid, p_tipo text, p_posto text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_lega uuid; v_cornice boolean; v_livello text;
begin
  if p_tipo not in ('vista', 'tocco') then
    raise exception 'tipo sconosciuto: %', p_tipo;
  end if;
  if p_posto not in ('home', 'formazione', 'futsal', 'fila', 'fila_futsal', 'pagina') then
    raise exception 'posto sconosciuto: %', p_posto;
  end if;
  select s.lega_id, s.cornice, s.livello into v_lega, v_cornice, v_livello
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
  -- i posti del principale non si contano a un partner, e la fila non si
  -- conta al principale: ognuno ha il rendiconto dei posti che ha davvero
  if p_posto in ('home', 'formazione', 'futsal') and v_livello = 'partner' then
    return;
  end if;
  if p_posto in ('fila', 'fila_futsal') and v_livello <> 'partner' then
    return;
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
