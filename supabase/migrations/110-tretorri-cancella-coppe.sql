-- =====================================================================
-- 110 — Cancellare l'account si porta via anche le coppe della classifica generale di Tre Torri
--
-- PERCHE' (17/12): la classifica generale di Tre Torri (repository fantatitano-gioco, supabase/007) aggiunge le coppe
-- ufficiali (tretorri_coppe) e le partite date dal server (tretorri_partite), anche loro senza chiave esterna verso
-- profiles. elimina_profilo() resta quella della 109, con in piu' queste due. Le tabelle possono mancare su un
-- progetto di prova: allora si salta.
-- =====================================================================

create or replace function public.elimina_profilo()
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  io text := public.current_user_id();
  bloccanti int;
  leghe_mie int;
begin
  if io is null then
    raise exception 'Serve un account per cancellarlo';
  end if;

  -- amministratore di una lega con altri dentro: non si puo' sparire e basta
  select count(*) into bloccanti
    from public.league_members m
   where m.user_id = io and m.role = 'admin'
     and exists (select 1 from public.league_members a
                  where a.league_id = m.league_id and a.user_id <> io);
  if bloccanti > 0 then
    raise exception 'Sei amministratore di % lega/leghe dove gioca anche qualcun altro: passa la lega a un altro o eliminala prima di cancellare il profilo', bloccanti;
  end if;

  -- le leghe dove sei rimasto solo se ne vanno con te: senza di te sarebbero
  -- vuote, e una lega vuota non la riapre nessuno
  delete from public.leagues l
   where exists (select 1 from public.league_members m
                  where m.league_id = l.id and m.user_id = io and m.role = 'admin')
     and not exists (select 1 from public.league_members a
                      where a.league_id = l.id and a.user_id <> io);
  get diagnostics leghe_mie = row_count;

  -- il legame di vice si scioglie: chi ti aveva nominato resta senza vice
  update public.league_members set vice_user_id = null where vice_user_id = io;

  -- gli indirizzi a cui spedire le notifiche
  delete from public.push_subscriptions where user_id = io;

  -- il gioco Tre Torri: progressi, posto nella beta, momenti segnati, segnalazioni, coppe e partite (senza chiave esterna)
  if to_regclass('public.tretorri_progressi') is not null then delete from public.tretorri_progressi where user_id = io; end if;
  if to_regclass('public.tretorri_beta') is not null then delete from public.tretorri_beta where user_id = io; end if;
  if to_regclass('public.tretorri_eventi') is not null then delete from public.tretorri_eventi where user_id = io; end if;
  if to_regclass('public.tretorri_segnalazioni') is not null then delete from public.tretorri_segnalazioni where user_id = io; end if;
  if to_regclass('public.tretorri_coppe') is not null then delete from public.tretorri_coppe where user_id = io; end if;
  if to_regclass('public.tretorri_partite') is not null then delete from public.tretorri_partite where user_id = io; end if;

  -- e il profilo, che si porta dietro squadre, rose, formazioni e
  -- contestazioni per catena di chiavi esterne
  delete from public.profiles where id = io;

  return format('profilo cancellato, %s lega/leghe eliminate', leghe_mie);
end $function$;
