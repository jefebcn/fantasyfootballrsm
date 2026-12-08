-- FantaTitano Malta: avviso ad Alex per ogni nuovo iscritto + mail di
-- benvenuto in inglese (firma «FantaTitano Malta»).
--
-- DOVE SI LANCIA: SOLO nel SQL Editor del progetto Supabase di Malta
-- («fantatitano-malta», apvoylnsnrdxdjwqxjtx). MAI in quello di San Marino.
--
-- COME: riempi le DUE righe subito sotto «declare» (chiave Resend e il tuo
-- indirizzo), poi lancia tutto il file. Chiave e indirizzo restano nel
-- database: non vanno nel repository, che e' pubblico, ne' in chat.
-- Si puo' rilanciare quando vuoi (anche per cambiare chiave o indirizzo).
--
-- COSA FA:
--   1. salva chiave, indirizzo e mittente «FantaTitano Malta <no-reply@fantatitano.site>»;
--   2. avviso ad Alex per ogni iscritto confermato (come San Marino);
--   3. mail di benvenuto in inglese a chi si iscrive, una volta sola
--      (le e-mail anonime di Apple si saltano).
--
-- DOPO, per vedere com'e' andata:
--   select * from interno.avvisi_iscritti_ultimi;
--   select * from interno.benvenuti order by quando desc limit 10;
--
-- GENERATO da scripts/email-malta.mjs (anteprima: supabase/malta/benvenuto.html).
-- Non modificarlo a mano: cambia lo script e rilancialo.


-- ===================== LE DUE RIGHE DA RIEMPIRE =====================
-- Sono le due righe subito sotto «declare»: si cambia solo il testo fra
-- apici, gli apici restano.
-- 1. La chiave API di Resend: resend.com -> API Keys -> Create API Key,
--    permesso «Sending access», dominio fantatitano.site. Comincia con re_.
--    ATTENZIONE: Resend la mostra UNA volta sola, appena creata. Nella lista
--    delle chiavi ci sono solo il nome e l'ID, che non funzionano: se non
--    l'hai copiata in quel momento, creane una nuova.
-- 2. L'indirizzo a cui arrivano gli avvisi: il tuo.
--
-- Prima le due righe stavano in due set_config separati da questo blocco: se
-- il SQL Editor esegue i comandi su connessioni diverse, il blocco non le
-- vedeva e diceva «manca la chiave» anche a chi l'aveva scritta (Alex,
-- 10/10). Ora valori, controlli e salvataggio stanno nello stesso comando.
do $$
declare
  chiave    text := 'INCOLLA_QUI_LA_CHIAVE_DI_RESEND';
  indirizzo text := 'INCOLLA_QUI_IL_TUO_INDIRIZZO';
  -- copiando da una pagina si portano dietro spazi, a capo e virgolette
  k text := btrim(coalesce(chiave, ''), E' \t\r\n"');
  a text := lower(btrim(coalesce(indirizzo, ''), E' \t\r\n"<>'));
begin
  -- I due testi di esempio compaiono UNA volta sola in tutto il file, nelle
  -- due righe qui sopra. Prima comparivano anche nei controlli: chi usava
  -- «sostituisci» o «sostituisci tutto» cambiava anche il controllo, che
  -- confrontava la chiave con se stessa e diceva «manca la chiave» (Alex,
  -- 10/10, due volte). Per questo qui sotto si guarda solo l'inizio.
  if k = '' or k like 'INCOLLA\_QUI%' then
    raise exception 'Manca la chiave di Resend: nella riga «chiave text := ...», subito sotto declare, c''e'' ancora il testo di esempio. Al suo posto, fra gli apici, va la chiave API (comincia con re_).';
  end if;
  if k not like 're\_%' then
    raise exception 'La chiave scritta non e'' una chiave API di Resend: comincia con «%» invece che con re_ (e'' lunga % caratteri). Forse e'' l''ID della chiave: su Resend il valore si vede solo appena la crei. Creane una nuova e copia quello.', left(k, 3), length(k);
  end if;
  if length(k) < 20 or k ~ '\s' then
    raise exception 'La chiave di Resend sembra incompleta o spezzata: e'' lunga % caratteri%. Ricopiala intera, senza a capo in mezzo.', length(k), case when k ~ '\s' then ' e contiene spazi' else '' end;
  end if;
  if a !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Manca il tuo indirizzo: nella riga «indirizzo text := ...», subito sotto quella della chiave, al posto del testo di esempio va l''e-mail a cui mandare gli avvisi.';
  end if;

  create schema if not exists interno;
  revoke all on schema interno from public;

  -- La configurazione: una riga sola, leggibile solo dal proprietario.
  create table if not exists interno.avviso_iscritti_config (
    id       int primary key default 1 check (id = 1),
    chiave   text not null,
    a        text not null,
    da       text not null default 'FantaTitano Malta <no-reply@fantatitano.site>',
    scritta_at timestamptz not null default now()
  );
  alter table interno.avviso_iscritti_config enable row level security;
  revoke all on table interno.avviso_iscritti_config from public;

  insert into interno.avviso_iscritti_config (id, chiave, a, da)
  values (1, k, a, 'FantaTitano Malta <no-reply@fantatitano.site>')
  on conflict (id) do update
    set chiave = excluded.chiave, a = excluded.a, da = excluded.da, scritta_at = now();
end $$;
-- ====================================================================


create extension if not exists pg_net;


-- Il registro: chi ha fatto partire quale richiesta. La risposta di Resend la
-- scrive pg_net poco dopo, e la vista in fondo le mette insieme.
create table if not exists interno.avvisi_iscritti (
  id         bigserial primary key,
  quando     timestamptz not null default now(),
  utente     uuid,
  request_id bigint
);
alter table interno.avvisi_iscritti enable row level security;
revoke all on table interno.avvisi_iscritti from public;


-- Toglie dal nome quello che in un'e-mail HTML diventerebbe codice: il nome
-- lo sceglie chi si iscrive.
create or replace function interno.html_sicuro(t text) returns text
language sql immutable as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''),
    '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
$$;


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
              'subject', 'Nuovo iscritto su FantaTitano Malta: ' || coalesce(nome, new.email) || ' (' || totale || ') · ' || da,
              'html',
                '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">'
                || '<p><b>' || interno.html_sicuro(coalesce(nome, 'Senza nome')) || '</b> ha appena confermato l''iscrizione a FantaTitano Malta.</p>'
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

revoke all on function interno.avvisa_nuovo_iscritto() from public;

drop trigger if exists avvisa_nuovo_iscritto on auth.users;
create trigger avvisa_nuovo_iscritto
  after insert or update of email_confirmed_at on auth.users
  for each row execute function interno.avvisa_nuovo_iscritto();


-- Com'e' andata: le ultime richieste con la risposta di Resend.
do $$
declare sch text;
begin
  select n.nspname into sch
    from pg_class t join pg_namespace n on n.oid = t.relnamespace
   where t.relname = '_http_response' and n.nspname in ('net', 'extensions', 'public')
   limit 1;
  if sch is null then
    execute 'create or replace view interno.avvisi_iscritti_ultimi as
      select a.quando, a.utente, a.request_id, null::int as stato, null::text as risposta
        from interno.avvisi_iscritti a order by a.id desc limit 20';
  else
    execute format('create or replace view interno.avvisi_iscritti_ultimi as
      select a.quando, a.utente, a.request_id, r.status_code as stato,
             coalesce(left(r.content, 200), r.error_msg) as risposta
        from interno.avvisi_iscritti a left join %I._http_response r on r.id = a.request_id
       order by a.id desc limit 20', sch);
  end if;
end $$;
revoke all on interno.avvisi_iscritti_ultimi from public;


-- ===================== LA MAIL DI BENVENUTO =====================
create table if not exists interno.benvenuti (
  utente     uuid primary key,
  request_id bigint,
  quando     timestamptz not null default now()
);
alter table interno.benvenuti enable row level security;
revoke all on table interno.benvenuti from public, anon, authenticated;

create or replace function interno.manda_benvenuto()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  c    record;
  sch  text;
  rid  bigint;
  nome text;
begin
  if new.email_confirmed_at is null or new.email is null then return new; end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then return new; end if;
  if new.email ilike '%@privaterelay.appleid.com' then return new; end if;
  if exists (select 1 from interno.benvenuti where utente = new.id) then return new; end if;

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
    nome := coalesce(split_part(nome, ' ', 1), 'champion');

    execute format(
      'select %I.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := $4)', sch)
      into rid
      using 'https://api.resend.com/emails',
            jsonb_build_object('Authorization', 'Bearer ' || c.chiave, 'Content-Type', 'application/json'),
            jsonb_build_object(
              'from', c.da,
              'to', jsonb_build_array(new.email),
              'subject', 'Welcome to FantaTitano Malta, ' || nome || '!',
              'html', $html$<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>Welcome to FantaTitano Malta</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Montserrat:wght@500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:#EEF2F8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your account is ready: here is how to start.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F8;padding:28px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:22px;">
<tr><td align="center" style="padding:24px 28px 18px;background:#0B1E3B;border-radius:22px 22px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-size:32px;line-height:35px;letter-spacing:.5px;white-space:nowrap;"><span style="color:#FFFFFF;">FANTA</span><span style="color:#EF2B43;">TITANO</span></td>
</tr></table>
<p style="margin:4px 0 0;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-weight:700;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#FFFFFF;">Malta</p>
</td></tr>
<tr><td align="center" style="padding:18px 28px 0;">
<img src="https://malta.fantatitano.site/media/email/mascotte-malta.png" width="99" height="180" alt="Fenek" style="display:block;border:0;width:99px;height:auto;">
</td></tr>
<tr><td align="center" style="padding:14px 28px 0;">
<h1 style="margin:0 0 12px;font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-weight:400;font-size:28px;line-height:1.15;letter-spacing:.3px;text-transform:uppercase;color:#111111;">Welcome aboard, $html$ || interno.html_sicuro(nome) || $html$!</h1>
<p style="margin:0 0 20px;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:#33405A;">Your account is ready. Three moves to get started:</p>
</td></tr>
<tr><td style="padding:0 28px 8px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%">
<tr><td style="padding:0 0 10px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
<td width="34" style="vertical-align:top;"><div style="width:26px;height:26px;line-height:28px;border-radius:13px;background:#0B1E3B;color:#FFFFFF;font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-size:15px;text-align:center;">1</div></td>
<td style="vertical-align:top;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#33405A;padding-top:2px;"><b>Build your squad</b> with real players from Maltese football.</td>
</tr></table></td></tr>
<tr><td style="padding:0 0 10px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
<td width="34" style="vertical-align:top;"><div style="width:26px;height:26px;line-height:28px;border-radius:13px;background:#0B1E3B;color:#FFFFFF;font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-size:15px;text-align:center;">2</div></td>
<td style="vertical-align:top;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#33405A;padding-top:2px;"><b>Join a league</b>, or create one and invite your friends.</td>
</tr></table></td></tr>
<tr><td style="padding:0 0 10px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
<td width="34" style="vertical-align:top;"><div style="width:26px;height:26px;line-height:28px;border-radius:13px;background:#0B1E3B;color:#FFFFFF;font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-size:15px;text-align:center;">3</div></td>
<td style="vertical-align:top;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#33405A;padding-top:2px;"><b>Pick your line-up</b> before each round kicks off.</td>
</tr></table></td></tr>
</table></td></tr>
<tr><td style="padding:6px 28px 18px;"><div style="background:#EEF2F8;border-radius:14px;padding:14px 16px;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#33405A;"><span style="font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-size:16px;letter-spacing:.5px;color:#0B1E3B;text-transform:uppercase;">Free to play</span><br>No fees, no catch: just you, your squad and the matches.</div></td></tr>
<tr><td align="center" style="padding:6px 28px 6px;">
<a href="https://malta.fantatitano.site/" style="display:inline-block;background:#EF2B43;color:#FFFFFF;font-family:Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif;font-size:19px;letter-spacing:1px;text-transform:uppercase;text-decoration:none;padding:15px 34px 13px;border-radius:14px;border-bottom:4px solid #0B1E3B;">Open FantaTitano Malta</a>
</td></tr>
<tr><td style="padding:20px 28px 26px;">
<p style="margin:0;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#6F7A90;text-align:center;">You are receiving this email because you just created a FantaTitano Malta account.</p>
</td></tr>
</table>
<p style="margin:18px 0 0;font-family:Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#6F7A90;text-align:center;">FantaTitano Malta · free fantasy football on Maltese football<br><a href="https://malta.fantatitano.site" style="color:#0B1E3B;text-decoration:none;font-weight:700;">Open the app</a></p>
</td></tr>
</table>
</body></html>
$html$),
            10000;
    insert into interno.benvenuti (utente, request_id) values (new.id, rid);
  exception when others then
    begin
      insert into interno.benvenuti (utente, request_id) values (new.id, null);
    exception when others then null;
    end;
  end;
  return new;
end $$;
revoke all on function interno.manda_benvenuto() from public;

drop trigger if exists manda_benvenuto on auth.users;
create trigger manda_benvenuto
  after insert or update of email_confirmed_at on auth.users
  for each row execute function interno.manda_benvenuto();
