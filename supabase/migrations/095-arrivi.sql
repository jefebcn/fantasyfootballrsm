-- =====================================================================
-- 095 — Quanti arrivano dai link dei siti amici (Alex, 06/12: «ok database»)
--
-- Si può rieseguire.
--
-- PERCHÉ. Titan Pulse porta al gioco con un link che dice da dove arriva
-- (?utm_source=titanpulse&utm_content=home|articolo|calcio|futsal). Il 077
-- conta solo chi ha già fatto l'accesso: chi arriva e si guarda intorno
-- senza iscriversi non lasciava traccia.
--
-- SOLO TOTALI, come uso_sezioni (076): un numero per giorno, fonte e pagina
-- d'arrivo, senza chi. La chiamano anche i non iscritti (anon), quindi:
--  - le fonti sono una lista chiusa (qui sotto): niente righe inventate;
--  - la pagina e' una parola corta, se no diventa «altro»;
--  - il telefono la manda una volta per apertura (sessionStorage).
--  - un tetto: al massimo 5000 al giorno per fonte (come conta_sponsor).
--
--  1. arrivi: (giorno, fonte, pagina, volte). Nessuno la legge direttamente.
--  2. segna_arrivo(fonte, pagina): +1, per anon e authenticated.
--  3. admin_arrivi(): SOLO il proprietario (is_owner, 033).
-- =====================================================================

create table if not exists public.arrivi (
  giorno date not null,
  fonte  text not null,
  pagina text not null,
  volte  int  not null default 0,
  primary key (giorno, fonte, pagina)
);
alter table public.arrivi enable row level security;
revoke all on table public.arrivi from public, anon, authenticated;

create or replace function public.segna_arrivo(p_fonte text, p_pagina text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  oggi date := (now() at time zone 'Europe/Rome')::date;
  pag  text := lower(coalesce(p_pagina, ''));
begin
  -- le fonti che conosciamo: una nuova si aggiunge qui
  if p_fonte is null or p_fonte not in ('titanpulse') then return; end if;
  if pag !~ '^[a-z0-9-]{1,20}$' then pag := 'altro'; end if;
  if (select coalesce(sum(volte), 0) from public.arrivi where giorno = oggi and fonte = p_fonte) >= 5000 then return; end if;
  insert into public.arrivi (giorno, fonte, pagina, volte) values (oggi, p_fonte, pag, 1)
  on conflict (giorno, fonte, pagina) do update set volte = public.arrivi.volte + 1;
  delete from public.arrivi where giorno < oggi - 400;
end $$;
revoke all on function public.segna_arrivo(text, text) from public;
grant execute on function public.segna_arrivo(text, text) to anon, authenticated;

create or replace function public.admin_arrivi()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  if not public.is_owner() then
    raise exception 'solo il proprietario dell''app' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'dal', (select min(giorno) from public.arrivi),
    'righe', coalesce((
      select jsonb_agg(r order by r.tutti desc, r.fonte, r.pagina) from (
        select a.fonte, a.pagina,
               sum(a.volte) filter (where a.giorno = oggi)::int        as oggi,
               sum(a.volte) filter (where a.giorno > oggi - 7)::int    as sette,
               sum(a.volte) filter (where a.giorno > oggi - 30)::int   as trenta,
               sum(a.volte)::int                                       as tutti
          from public.arrivi a
         group by a.fonte, a.pagina
      ) r), '[]'::jsonb));
end $$;
revoke all on function public.admin_arrivi() from public, anon;
grant execute on function public.admin_arrivi() to authenticated;

comment on table public.arrivi is
  'Arrivi dai link dei siti amici (095): solo totali per giorno, fonte e pagina. Si scrive con segna_arrivo, si legge con admin_arrivi (solo proprietario).';
