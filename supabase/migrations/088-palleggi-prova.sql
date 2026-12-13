-- =====================================================================
-- 088 — Palleggi con Tito: l'apertura di prova per chi amministra (Alex, 02/12/2026)
--
-- Si può rieseguire.
--
-- Prima del 21/12 chi amministra l'app (profiles.is_admin) può giocare per
-- provare il gioco dal telefono. Le sue partite di prova sono segnate
-- (prova = true) e non contano mai: la classifica le mostra solo prima
-- dell'apertura e solo a chi amministra. Dal 21/12 la classifica le ignora,
-- quindi non serve cancellarle (si possono togliere quando si vuole con
-- «delete from natale_palleggi where prova»).
-- =====================================================================

alter table public.natale_palleggi add column if not exists prova boolean not null default false;

create or replace function public.natale_palleggi_via()
returns table (id bigint, seme bigint, via_at timestamptz)
language plpgsql volatile security definer set search_path = public as $$
declare
  io text := public.current_user_id();
  s public.natale_sfide;
  di_prova boolean := false;
begin
  if io is null then raise exception 'Serve un account per giocare'; end if;
  select * into s from public.natale_sfide where sfida = 4;
  if s.sfida is null then raise exception 'Sfida sconosciuta'; end if;
  if now() < s.apre_at then
    if not public.is_admin() then raise exception 'La sfida non è ancora aperta'; end if;
    di_prova := true;
  end if;
  if now() >= s.chiude_at then raise exception 'La sfida è chiusa'; end if;
  if public.sono_sospeso() then raise exception 'Account sospeso'; end if;
  update public.natale_palleggi p set stato = 'scartata', fine_at = now(), motivo = 'lasciata a metà'
   where p.user_id = io and p.stato = 'in corso';
  return query
    insert into public.natale_palleggi (user_id, seme, prova)
    values (io, floor(random() * 4294967296)::bigint, di_prova)
    returning natale_palleggi.id, natale_palleggi.seme, natale_palleggi.via_at;
end $$;

-- La classifica: le partite di prova solo prima dell'apertura e solo a chi amministra.
create or replace function public.natale_palleggi_classifica()
returns table (nome text, record int, fatto_at timestamptz, partite int, mio boolean, partita bigint)
language sql stable security definer set search_path = public as $$
  with prima as (select now() < apre_at as si from public.natale_sfide where sfida = 4),
  valide as (
    select p.*, row_number() over (partition by p.user_id order by p.palleggi desc, p.fine_at) as k,
           count(*) over (partition by p.user_id) as quante
      from public.natale_palleggi p
     where p.stato = 'valida' and p.palleggi > 0
       and (not p.prova or (public.is_admin() and coalesce((select si from prima), false)))
  )
  select coalesce(nullif(trim(pr.display_name), ''), 'Giocatore'), v.palleggi, v.fine_at, v.quante::int,
         v.user_id = public.current_user_id(),
         case when public.is_admin() then v.id end
    from valide v left join public.profiles pr on pr.id = v.user_id
   where v.k = 1
   order by v.palleggi desc, v.fine_at
$$;

revoke all on function public.natale_palleggi_via(), public.natale_palleggi_classifica() from public, anon;
grant execute on function public.natale_palleggi_via(), public.natale_palleggi_classifica() to authenticated;
