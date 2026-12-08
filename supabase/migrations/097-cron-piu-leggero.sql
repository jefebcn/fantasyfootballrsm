-- 097: cron piu' leggeri (08/12: Supabase oltre il piano gratuito).
--
-- 1. orologio-gol (058) girava ogni 2 minuti anche di notte: 720 chiamate al
--    giorno a una Edge Function, ognuna con le sue righe di log. Le partite
--    si giocano di giorno: ora gira dalle 8 alle 22 UTC (9-23 in Italia
--    d'inverno). La funzione resta uguale: fuori dalle partite non fa niente.
-- 2. Pulizia quotidiana dei registri di pg_cron e pg_net piu' vecchi di 3
--    giorni (cron.job_run_details era a 5,8 MB). Solo registri di sistema.
--
-- Dove pg_cron non c'e' (il Postgres delle prove in CI) il file non fa niente,
-- come la 058.

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise notice '097: pg_cron non disponibile qui, salto';
    return;
  end if;
  execute $q$select cron.alter_job(jobid, schedule := '*/2 8-22 * * *') from cron.job where jobname = 'orologio-gol'$q$;
  execute $q$select cron.unschedule(jobid) from cron.job where jobname = 'pulizia-registri'$q$;
  execute $q$select cron.schedule('pulizia-registri', '17 4 * * *',
    'delete from cron.job_run_details where end_time < now() - interval ''3 days'';'
    || case when exists (select 1 from pg_extension where extname = 'pg_net')
            then ' delete from net._http_response where created < now() - interval ''3 days'';' else '' end)$q$;
end $$;
