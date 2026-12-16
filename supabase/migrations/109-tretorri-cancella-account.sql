-- =====================================================================
-- 109 — Cancellare l'account si porta via anche Tre Torri
--
-- PERCHE' (16/12): la privacy dice che i dati del gioco Tre Torri se ne vanno con l'account, ma le tabelle del gioco
-- (107 per i progressi, e dal repository fantatitano-gioco supabase/006 per beta, momenti e segnalazioni) non hanno
-- una chiave esterna verso profiles: elimina_profilo() non le toccava. Qui elimina_profilo() resta com'era, con
-- in piu' la pulizia delle righe del gioco di chi se ne va. Le tabelle del gioco possono mancare su un progetto
-- di prova: allora si salta.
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

  -- il gioco Tre Torri: progressi, posto nella beta, momenti segnati e segnalazioni (senza chiave esterna)
  if to_regclass('public.tretorri_progressi') is not null then delete from public.tretorri_progressi where user_id = io; end if;
  if to_regclass('public.tretorri_beta') is not null then delete from public.tretorri_beta where user_id = io; end if;
  if to_regclass('public.tretorri_eventi') is not null then delete from public.tretorri_eventi where user_id = io; end if;
  if to_regclass('public.tretorri_segnalazioni') is not null then delete from public.tretorri_segnalazioni where user_id = io; end if;

  -- e il profilo, che si porta dietro squadre, rose, formazioni e
  -- contestazioni per catena di chiavi esterne
  delete from public.profiles where id = io;

  return format('profilo cancellato, %s lega/leghe eliminate', leghe_mie);
end $function$;
