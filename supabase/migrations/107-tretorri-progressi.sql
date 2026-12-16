-- =====================================================================
-- 107 — Tre Torri: il progresso del gioco salvato sull'account
--
-- Si può rieseguire. Già applicata in produzione il 13/12 con l'ok di Alex (nell'elenco
-- delle migrazioni di Supabase si chiama «tretorri_progressi»): qui è la copia di
-- riferimento. L'originale vive nel repository del gioco (jefebcn/fantatitano-gioco,
-- supabase/003-tretorri-progressi.sql): se si cambia, va cambiata in tutti e due.
-- Usa current_user_id() della 001. Stesso schema della 057.
--
-- PERCHÉ (Alex, 13/12: «l'utente entrerà direttamente da fantatitano, quindi è già
-- dentro con quell'account e tutto sarà salvato sullo stesso account»). Il gioco,
-- servito sotto fantatitano.site/gioco/, ritrova l'accesso dell'app e copia qui il
-- progresso; nessuno legge o scrive la tabella direttamente, solo con le tre funzioni.
-- =====================================================================

create table if not exists public.tretorri_progressi (
  user_id       text primary key,
  dati          jsonb not null check (jsonb_typeof(dati) = 'object'),
  aggiornato_at timestamptz not null default now()
);
alter table public.tretorri_progressi enable row level security;
revoke all on table public.tretorri_progressi from public, anon, authenticated;

create or replace function public.tretorri_carica()
returns table (dati jsonb, aggiornato_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.dati, p.aggiornato_at from public.tretorri_progressi p
   where p.user_id = public.current_user_id();
$$;

create or replace function public.tretorri_salva(p_dati jsonb, p_base timestamptz default null)
returns table (ok boolean, aggiornato_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  chi text := public.current_user_id();
  ora timestamptz := now();
  attuale timestamptz;
begin
  if chi is null or p_dati is null or jsonb_typeof(p_dati) <> 'object' or pg_column_size(p_dati) > 65536 then
    return query select false, null::timestamptz;
    return;
  end if;
  select p.aggiornato_at into attuale from public.tretorri_progressi p where p.user_id = chi for update;
  -- un altro dispositivo ha salvato dopo la copia che questo telefono conosce: non si sovrascrive
  if attuale is not null and p_base is not null and attuale > p_base + interval '1 second' then
    return query select false, attuale;
    return;
  end if;
  insert into public.tretorri_progressi as p (user_id, dati, aggiornato_at) values (chi, p_dati, ora)
  on conflict (user_id) do update set dati = excluded.dati, aggiornato_at = excluded.aggiornato_at;
  return query select true, ora;
end $$;

create or replace function public.tretorri_cancella()
returns void
language sql security definer set search_path = public as $$
  delete from public.tretorri_progressi where user_id = public.current_user_id();
$$;

revoke all on function public.tretorri_carica() from public, anon;
revoke all on function public.tretorri_salva(jsonb, timestamptz) from public, anon;
revoke all on function public.tretorri_cancella() from public, anon;
grant execute on function public.tretorri_carica() to authenticated;
grant execute on function public.tretorri_salva(jsonb, timestamptz) to authenticated;
grant execute on function public.tretorri_cancella() to authenticated;
