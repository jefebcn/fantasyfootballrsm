-- 097: cron piu' leggeri (08/12: Supabase oltre il piano gratuito).
--
-- 1. orologio-gol (058) girava ogni 2 minuti anche di notte: 720 chiamate al
--    giorno a una Edge Function, ognuna con le sue righe di log. Le partite
--    si giocano di giorno: ora gira dalle 8 alle 22 UTC (9-23 in Italia
--    d'inverno). La funzione resta uguale: fuori dalle partite non fa niente.
-- 2. Pulizia quotidiana dei registri di pg_cron e pg_net piu' vecchi di 3
--    giorni (cron.job_run_details era a 5,8 MB). Solo registri di sistema.

select cron.alter_job(
  (select jobid from cron.job where jobname = 'orologio-gol'),
  schedule := '*/2 8-22 * * *'
);

select cron.unschedule('pulizia-registri') where exists (select 1 from cron.job where jobname = 'pulizia-registri');
select cron.schedule('pulizia-registri', '17 4 * * *', $$
  delete from cron.job_run_details where end_time < now() - interval '3 days';
  delete from net._http_response where created < now() - interval '3 days';
$$);
