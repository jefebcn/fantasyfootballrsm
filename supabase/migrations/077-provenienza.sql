-- =====================================================================
-- 077 — Da dove arrivano le persone: app dell'App Store, app Android o sito
--
-- Si può rieseguire.
--
-- PERCHÉ (Alex, 30/11: «sapere chi scarica l'applicazione dall'App Store
-- invece che arrivare dal sito internet», e «quando mi arriva l'email di un
-- nuovo iscritto, da dove arriva: sito, App Store o App Android»). Fino a
-- oggi non lo sapeva nessuno: l'iscrizione salvava solo l'e-mail. Solo chi
-- accendeva le notifiche lasciava una traccia (apns: = app iPhone).
--
-- COME SI RICONOSCE. Le app degli store aprono fantatitano.site dentro
-- Capacitor, che il sito riconosce senza margine (window.Capacitor, già usato
-- per notifiche e Apple): niente aggiornamento sugli store. src/origine.js
-- dice una di queste quattro parole:
--   app-ios      app iPhone dell'App Store
--   app-android  app Android del Play Store
--   sito-home    il sito salvato sulla schermata Home
--   sito         il sito nel browser
--
--  1. ISCRIZIONE: l'app manda la parola insieme al nome
--     (raw_user_meta_data.iscritto_da) quando si compila il modulo o si
--     chiede il codice. L'avviso all'organizzatore parte alla CONFERMA, che
--     spesso si fa dal link aperto nel browser: per questo la parola va
--     salvata prima, al momento dell'iscrizione.
--     Accesso con Apple: senza modulo. Il pulsante c'è solo nell'app iPhone
--     finché APPLE_WEB (src/config.js) è spento, quindi vale app-ios.
--  2. USO: provenienza (persona, prima volta vista in ciascuno dei quattro
--     posti). Vale anche per chi è iscritto da prima: chi ha l'app dello
--     store viene riconosciuto la prima volta che la apre.
--     segna_provenienza(dove) la chiama l'app; nessuno legge la tabella.
--  3. admin_provenienza(): SOLO il proprietario (is_owner, 033), solo totali.
--  4. avviso del nuovo iscritto (supabase/avviso-nuovi-iscritti.sql): stessa
--     funzione di prima, con «Arriva da» nell'oggetto e nel testo.
--
-- Se ne va con l'account: la riga di provenienza segue il profilo.
-- =====================================================================

create table if not exists public.provenienza (
  user_id        text primary key references public.profiles(id) on delete cascade,
  prima          text not null,
  prima_at       timestamptz not null default now(),
  app_ios_at     timestamptz,
  app_android_at timestamptz,
  sito_home_at   timestamptz,
  sito_at        timestamptz
);
alter table public.provenienza enable row level security;
revoke all on table public.provenienza from public, anon, authenticated;

create or replace function public.segna_provenienza(p_dove text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  chi text := public.current_user_id();
begin
  if chi is null or p_dove is null or p_dove not in ('app-ios', 'app-android', 'sito-home', 'sito') then return; end if;
  if not exists (select 1 from public.profiles where id = chi) then return; end if;
  insert into public.provenienza as v (user_id, prima, app_ios_at, app_android_at, sito_home_at, sito_at)
  values (chi, p_dove,
          case when p_dove = 'app-ios' then now() end,
          case when p_dove = 'app-android' then now() end,
          case when p_dove = 'sito-home' then now() end,
          case when p_dove = 'sito' then now() end)
  on conflict (user_id) do update set
    app_ios_at     = coalesce(v.app_ios_at,     excluded.app_ios_at),
    app_android_at = coalesce(v.app_android_at, excluded.app_android_at),
    sito_home_at   = coalesce(v.sito_home_at,   excluded.sito_home_at),
    sito_at        = coalesce(v.sito_at,        excluded.sito_at);
end $$;
revoke all on function public.segna_provenienza(text) from public, anon;
grant execute on function public.segna_provenienza(text) to authenticated;

-- La parola dell'iscrizione, per l'avviso e per i totali. Senza parola:
-- accesso con Apple = app iPhone (vedi sopra), altrimenti non si sa
-- (iscritti prima della 077).
create or replace function public.origine_iscrizione(meta jsonb, app jsonb)
returns text
language sql immutable as $$
  select case
    when meta->>'iscritto_da' in ('app-ios', 'app-android', 'sito-home', 'sito') then meta->>'iscritto_da'
    when app->>'provider' = 'apple' or coalesce(app->'providers', '[]'::jsonb) ? 'apple' then 'app-ios'
    else '?' end
$$;
revoke all on function public.origine_iscrizione(jsonb, jsonb) from public, anon, authenticated;

create or replace function public.admin_provenienza()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  ris jsonb;
begin
  if not public.is_owner() then
    raise exception 'solo il proprietario dell''app' using errcode = '42501';
  end if;
  with iscr as (
    select public.origine_iscrizione(u.raw_user_meta_data, u.raw_app_meta_data) o, u.created_at c
      from auth.users u where u.email_confirmed_at is not null
  )
  select jsonb_build_object(
    'dal',     (select min(prima_at) from public.provenienza),
    'iscritti', (select count(*) from public.profiles),
    'visti',   (select count(*) from public.provenienza),
    -- chi ha usato almeno una volta ciascun posto (una persona può stare in più righe)
    'usano', jsonb_build_object(
      'app-ios',     (select count(*) from public.provenienza where app_ios_at is not null),
      'app-android', (select count(*) from public.provenienza where app_android_at is not null),
      'sito-home',   (select count(*) from public.provenienza where sito_home_at is not null),
      'sito',        (select count(*) from public.provenienza where sito_at is not null)),
    'solo_sito', (select count(*) from public.provenienza where app_ios_at is null and app_android_at is null),
    -- da dove si sono iscritti i confermati, 7 e 30 giorni e in tutto
    'iscritti_da', jsonb_build_object(
      'sette',  coalesce((select jsonb_object_agg(o, n) from (select o, count(*) n from iscr where c > now() - interval '7 days' group by o) x), '{}'::jsonb),
      'trenta', coalesce((select jsonb_object_agg(o, n) from (select o, count(*) n from iscr where c > now() - interval '30 days' group by o) x), '{}'::jsonb),
      'tutti',  coalesce((select jsonb_object_agg(o, n) from (select o, count(*) n from iscr group by o) x), '{}'::jsonb))
  ) into ris;
  return ris;
end $$;
revoke all on function public.admin_provenienza() from public, anon;
grant execute on function public.admin_provenienza() to authenticated;

-- L'avviso del nuovo iscritto, con da dove arriva. Solo se l'avviso è già
-- installato (lo schema interno e la sua configurazione li crea
-- supabase/avviso-nuovi-iscritti.sql, che contiene la stessa funzione).
do $do$
begin
  if to_regclass('interno.avviso_iscritti_config') is null then return; end if;
  execute $f$
create or replace function interno.avvisa_nuovo_iscritto()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  c      record;
  sch    text;
  rid    bigint;
  nome   text;
  totale bigint;
  da     text;
begin
  -- solo il passaggio da "non confermato" a "confermato", o un account che
  -- nasce gia' confermato
  if new.email_confirmed_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then return new; end if;

  begin
    select * into c from interno.avviso_iscritti_config where id = 1;
    if not found then return new; end if;

    select n.nspname into sch
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where p.proname = 'http_post' and n.nspname in ('net', 'extensions', 'public')
     order by case n.nspname when 'net' then 1 when 'extensions' then 2 else 3 end
     limit 1;
    if sch is null then return new; end if;

    nome := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'name', '')), '');
    select count(*) into totale from auth.users where email_confirmed_at is not null;
    -- da dove si e' iscritto (077): se la 077 non c'e', «non si sa»
    if to_regprocedure('public.origine_iscrizione(jsonb,jsonb)') is not null then
      execute 'select public.origine_iscrizione($1, $2)' into da using new.raw_user_meta_data, new.raw_app_meta_data;
    end if;
    da := case da
      when 'app-ios' then 'App Store (app iPhone)'
      when 'app-android' then 'App Android (Play Store)'
      when 'sito-home' then 'Sito salvato sulla schermata Home'
      when 'sito' then 'Sito (browser)'
      else 'non si sa' end;

    execute format(
      'select %I.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := $4)', sch)
      into rid
      using 'https://api.resend.com/emails',
            jsonb_build_object('Authorization', 'Bearer ' || c.chiave, 'Content-Type', 'application/json'),
            jsonb_build_object(
              'from', c.da,
              'to', jsonb_build_array(c.a),
              'subject', 'Nuovo iscritto su Fantatitano: ' || coalesce(nome, new.email) || ' (' || totale || ') · ' || da,
              'html',
                '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">'
                || '<p><b>' || interno.html_sicuro(coalesce(nome, 'Senza nome')) || '</b> ha appena confermato l''iscrizione a Fantatitano.</p>'
                || '<p>E-mail: ' || interno.html_sicuro(new.email) || '<br>'
                || 'Arriva da: <b>' || da || '</b><br>'
                || 'Quando: ' || to_char(new.email_confirmed_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') || '</p>'
                || '<p>Iscritti confermati in tutto: <b>' || totale || '</b></p></div>'),
            10000;

    insert into interno.avvisi_iscritti (utente, request_id) values (new.id, rid);
  exception when others then
    -- l'iscrizione conta piu' dell'avviso: qualunque cosa vada storta qui,
    -- si segna e si va avanti
    begin
      insert into interno.avvisi_iscritti (utente, request_id) values (new.id, null);
    exception when others then null;
    end;
  end;
  return new;
end $$;
$f$;
  execute 'revoke all on function interno.avvisa_nuovo_iscritto() from public';
end $do$;
