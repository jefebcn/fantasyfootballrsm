-- =====================================================================
-- 106 · Time Off, partner del futsal con la cornice a turno (Alex, 15/12/2026)
--
-- Arriva il terzo sponsor, Time Off (coffee bar & pub, Borgo Maggiore).
-- Alex: il logo «a fianco quello del Matterello, nella parte del futsal», e
-- la cornice intorno al campo del futsal «alterni» tra Pepitos e Time Off.
--
-- Poi (stesso giorno) Alex: la cornice in TUTTE le formazioni, calcio e
-- futsal, gira a giorni: «4 giorni Time Off, poi altre 4 Pepitos e poi 2
-- giorni il Matterello e poi inizia di nuovo il ciclo». Il conto sta in
-- src/ciclo-cornice.js, i giorni e l'ordine qui (cornice_giorni,
-- cornice_ordine). Lo sponsor comprato per una lega resta il suo, nel calcio.
--
-- Due cose che prima non si potevano dire:
--   - solo_futsal  un partner che compare solo nel FantaFutsal (fila
--                  «Con il sostegno di», menu e pagina sponsor del futsal),
--                  non nella Home del calcio;
--   - un partner con la cornice accesa entra nel ciclo della cornice di
--                  tutte le formazioni, come il principale.
--
-- Il contatore segue: 'formazione' e 'futsal' si contano anche a un partner con la cornice,
-- 'fila' (Home del calcio) non si conta a uno solo del futsal.
-- =====================================================================

alter table public.sponsor
  add column if not exists solo_futsal boolean not null default false;

alter table public.sponsor
  add column if not exists cornice_giorni int,
  add column if not exists cornice_ordine int;

alter table public.sponsor drop constraint if exists sponsor_cornice_giorni_ok;
alter table public.sponsor add constraint sponsor_cornice_giorni_ok
  check (cornice_giorni is null or cornice_giorni between 0 and 60);

comment on column public.sponsor.cornice_giorni is
  'giorni di fila con la cornice di tutte le formazioni, nel ciclo (106); null o 0 = fuori dal giro.';
comment on column public.sponsor.cornice_ordine is
  'posto nel ciclo della cornice: si parte dal piu'' basso (106).';

comment on column public.sponsor.solo_futsal is
  'true = solo nel FantaFutsal: fila, menu e pagina sponsor del futsal, non la Home del calcio (106).';

create or replace function public.conta_sponsor(p_sponsor uuid, p_tipo text, p_posto text)
returns void
language plpgsql security definer set search_path = public as $$
declare v_lega uuid; v_cornice boolean; v_livello text; v_solo_futsal boolean;
begin
  if p_tipo not in ('vista', 'tocco') then
    raise exception 'tipo sconosciuto: %', p_tipo;
  end if;
  if p_posto not in ('home', 'formazione', 'futsal', 'fila', 'fila_futsal', 'pagina') then
    raise exception 'posto sconosciuto: %', p_posto;
  end if;
  select s.lega_id, s.cornice, s.livello, s.solo_futsal into v_lega, v_cornice, v_livello, v_solo_futsal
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
  -- la fascia in Home resta del principale; la cornice (formazione e
  -- futsal) la puo' avere anche un partner, nel ciclo (106)
  if p_posto = 'home' and v_livello = 'partner' then
    return;
  end if;
  if p_posto in ('fila', 'fila_futsal') and v_livello <> 'partner' then
    return;
  end if;
  if p_posto = 'fila' and v_solo_futsal then
    return;                                   -- nella Home del calcio non c'e'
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

-- I DATI SONO DATI, NON SCHEMA: si scrivono una volta in produzione (come il
-- Matterello dalla console), non qui, se no le prove SQL che partono da una
-- tabella sponsor vuota contano uno sponsor in piu'. Quelli eseguiti (Alex,
-- 15/12):
--
-- -- Time Off: partner, solo futsal per la fila; cornice blu notte con la sua
-- -- scritta, un hamburger a sinistra e una birra a destra; primo nel ciclo
-- insert into public.sponsor (nome, claim, logo_url, link, dal, attivo, livello, cornice, colore, scritta_url,
--                             simbolo_url, simbolo_sx_url, solo_futsal, cornice_giorni, cornice_ordine)
-- select 'Time Off', 'Coffee bar & pub · Borgo Maggiore', '/media/sponsor/timeoff.png',
--        'https://www.instagram.com/_timeoff/', date '2026-12-15', true, 'partner', true, '#040519',
--        '/media/sponsor/timeoff-scritta-bianca.png', '/media/sponsor/timeoff-birra.png',
--        '/media/sponsor/timeoff-burger.png', true, 4, 1
-- where not exists (select 1 from public.sponsor where nome = 'Time Off');
-- -- poi (Alex, 15/12 sera): Time Off anche nella fila della Home del calcio
-- update public.sponsor set solo_futsal = false where nome = 'Time Off';
-- -- Pepitos: secondo, 4 giorni
-- update public.sponsor set cornice_giorni = 4, cornice_ordine = 2 where nome = 'Pepitos Eyewear';
-- -- il Matterello: terzo, 2 giorni, cornice gialla con logo + scritta in alto,
-- -- piadina a sinistra e piadina arrotolata a destra
-- update public.sponsor set cornice = true, colore = '#e5af01', cornice_giorni = 2, cornice_ordine = 3,
--        scritta_url = '/media/sponsor/matterello-scritta.png',
--        simbolo_sx_url = '/media/sponsor/matterello-piada.png',
--        simbolo_url = '/media/sponsor/matterello-rotolo.png'
--  where nome = 'Il Matterello';
