-- =====================================================================
-- 089 — Quante persone giocano ai giochi di Natale (solo per il proprietario)
--
-- Si può rieseguire.
--
-- Alex, 03/12: «mettere un dato da qualche parte della gente che gioca ai
-- giochi di Natale». Una sezione nella scheda Attività del pannello admin
-- (src/views/admin.js, natale()). Solo conteggi, mai nomi, come la 076.
--
-- Per ogni sfida di natale_sfide:
--   - Scarta i Regali (e le altre a pacchi): persone che hanno aperto almeno
--     un pacco, pacchi aperti, carte scelte, persone di oggi;
--   - Palleggi con Tito (sfida 4): persone e partite valide, senza le
--     partite di prova di chi amministra (088), e il record.
-- Più le persone giorno per giorno (ultimi 14 giorni) su tutti i giochi.
-- =====================================================================

create or replace function public.admin_natale()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  tz   text := 'Europe/Rome';
  oggi date := (now() at time zone 'Europe/Rome')::date;
  ris  jsonb;
begin
  if not public.is_owner() then
    raise exception 'solo il proprietario dell''app' using errcode = '42501';
  end if;

  with gioca as (
    -- (sfida, persona, quando): un pacco aperto o una partita valida
    select p.sfida, p.user_id u, p.aperto_at t from public.natale_pacchi p
    union all
    select 4, g.user_id, g.via_at from public.natale_palleggi g
     where g.stato = 'valida' and not coalesce(g.prova, false)
  )
  select jsonb_build_object(
    'iscritti', (select count(*) from public.profiles),
    'persone',  (select count(distinct u) from gioca),
    'oggi',     (select count(distinct u) from gioca where (t at time zone tz)::date = oggi),
    'sfide', coalesce((
      select jsonb_agg(jsonb_build_object(
        'sfida', s.sfida, 'nome', s.nome, 'apre_at', s.apre_at, 'chiude_at', s.chiude_at,
        'persone', (select count(distinct u) from gioca x where x.sfida = s.sfida),
        'oggi',    (select count(distinct u) from gioca x where x.sfida = s.sfida and (x.t at time zone tz)::date = oggi),
        'pacchi',  (select count(*) from public.natale_pacchi p where p.sfida = s.sfida),
        'scelte',  (select count(scelta) from public.natale_pacchi p where p.sfida = s.sfida),
        'partite', case when s.sfida = 4 then (select count(*) from gioca x where x.sfida = 4) end,
        'record',  case when s.sfida = 4 then (select max(g.palleggi) from public.natale_palleggi g
                                                 where g.stato = 'valida' and not coalesce(g.prova, false)) end
      ) order by s.sfida)
      from public.natale_sfide s), '[]'::jsonb),
    'giorni', coalesce((
      select jsonb_agg(jsonb_build_object('giorno', d.g, 'persone', d.n) order by d.g desc)
      from (select (t at time zone tz)::date g, count(distinct u) n from gioca
             where (t at time zone tz)::date > oggi - 14 group by 1) d), '[]'::jsonb)
  ) into ris;
  return ris;
end $$;

revoke all on function public.admin_natale() from public, anon;
grant execute on function public.admin_natale() to authenticated;
