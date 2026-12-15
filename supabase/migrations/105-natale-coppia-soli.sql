-- COPPIA DI NATALE, PANNELLO ADMIN: I NOMI DI CHI È SENZA COPPIA (Alex, 15/12/2026).
--
-- Il riquadro «Senza coppia» contava chi ha aperto il pacco della sfida senza
-- essere in nessuna coppia (da soli non si vince), ma non diceva chi: «8
-- hanno giocato» e nella lista ne comparivano 3. Ora la funzione restituisce
-- anche quei nomi (lista `soli`: nome, giocatore tenuto, quando ha aperto),
-- così si sa a chi ricordare di mandare il link. Il resto è uguale alla 104.
-- Solo il proprietario.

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
  ), s as (
    select coalesce(nullif(trim(pp.display_name), ''), 'Giocatore') as nome, p.scelta, p.aperto_at
      from public.natale_pacchi p
      left join public.profiles pp on pp.id = p.user_id
     where p.sfida = p_sfida
       and not exists (select 1 from public.natale_coppie k where k.sfida = p_sfida and p.user_id in (k.a, coalesce(k.b, '')))
  )
  select jsonb_build_object(
    'complete', (select count(*) from c where invitato is not null),
    'in_attesa', (select count(*) from c where invitato is null),
    'pronte', (select count(*) from c where invitato is not null and scelta_a is not null and scelta_b is not null),
    'senza_coppia', (select count(*) from s),
    'coppie', coalesce((select jsonb_agg(to_jsonb(c) order by c.unita_at desc nulls last, c.creata_at desc) from c), '[]'::jsonb),
    'soli', coalesce((select jsonb_agg(to_jsonb(s) order by s.aperto_at desc) from s), '[]'::jsonb)
  ) into ris;
  return ris;
end $$;
revoke all on function public.admin_natale_coppie(int) from public, anon;
grant execute on function public.admin_natale_coppie(int) to authenticated;
