-- futsal-16 · Le leghe testa a testa partono da sole (Alex, 02/12)
--
-- Prima una lega testa a testa restava «in attesa dell'avvio» finché chi l'aveva
-- creata non premeva «Avvia la lega»: chi non lo sapeva non partiva mai.
-- Adesso parte da sola quando chiude la sua prima giornata utile (quella da cui
-- conta, dalla_giornata), con le squadre che ci sono in quel momento; da lì il
-- calendario è fissato e non entra più nessuno, come con l'avvio a mano.
-- «Avvia la lega» resta: serve a chiudere la porta prima, quando ci sono già tutti.
-- Con una squadra sola non parte: aspetta la chiusura della giornata dopo.

create or replace function public.futsal_avvio_automatico(p_lega uuid default null) returns int
language plpgsql security definer set search_path = public as $$
declare l public.futsal_leghe; g int; n int := 0;
begin
  for l in select * from public.futsal_leghe
            where tipo = 'testa' and avvio_giornata is null and (p_lega is null or id = p_lega)
            order by created_at for update
  loop
    -- l'ultima giornata già chiusa fra quelle da cui la lega conta
    select max(k.giornata) into g from public.futsal_lock k
     where k.lock_at <= now() and k.giornata >= coalesce(l.dalla_giornata, 1);
    continue when g is null;
    continue when (select count(*) from public.futsal_membri m where m.lega_id = l.id) < 2;
    update public.futsal_leghe set avvio_giornata = g,
      membri_avvio = array(select user_id from public.futsal_membri where lega_id = l.id order by entrato_at, user_id)
     where id = l.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.futsal_avvio_automatico(uuid) from public, anon, authenticated;

-- Chi prova a entrare dopo la chiusura, prima del giro automatico, trova la lega
-- già partita: prima si avvia, poi si controlla.
create or replace function public.futsal_entra_lega(p_codice text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid text := public.current_user_id(); l public.futsal_leghe;
begin
  if not exists (select 1 from public.futsal_iscritti where user_id = uid) then raise exception 'Prima iscriviti al FantaFutsal'; end if;
  select * into l from public.futsal_leghe where codice = upper(trim(p_codice)) for update;
  if l.id is null then raise exception 'Codice non trovato'; end if;
  if l.tipo = 'testa' and l.avvio_giornata is null then
    perform public.futsal_avvio_automatico(l.id);
    select * into l from public.futsal_leghe where id = l.id;
  end if;
  if exists (select 1 from public.futsal_membri where lega_id = l.id and user_id = uid) then return l.id; end if;
  if l.avvio_giornata is not null then raise exception 'La lega è già partita: il calendario degli scontri è fissato'; end if;
  if (select count(*) from public.futsal_membri where lega_id = l.id) >= l.max_membri then raise exception 'Lega al completo'; end if;
  insert into public.futsal_membri (lega_id, user_id) values (l.id, uid) on conflict do nothing;
  return l.id;
end $$;

-- Il giro: ogni 5 minuti (le giornate chiudono alle 20:05 di lunedì).
do $$ begin
  if to_regclass('cron.job') is not null then
    perform cron.schedule('futsal-avvio-leghe', '*/5 * * * *', 'select public.futsal_avvio_automatico()');
  end if;
end $$;
