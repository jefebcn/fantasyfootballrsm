/**
 * FantaTitano Malta: l'avviso ad Alex per ogni nuovo iscritto e la mail di
 * benvenuto (in inglese, firma «FantaTitano Malta»), in UN file da lanciare
 * nel SQL Editor del progetto Supabase di Malta (fantatitano-malta).
 *
 *   node scripts/email-malta.mjs
 *
 * Scrive:
 *   supabase/malta/avviso-e-benvenuto.sql   da lanciare (due righe da riempire)
 *   supabase/malta/benvenuto.html           anteprima della mail di benvenuto
 *   supabase/malta/email/*.html             i 4 modelli dell'accesso da incollare
 *                                           (supabase/malta/email/LEGGIMI.md)
 *
 * L'avviso parte dal file di San Marino (supabase/avviso-nuovi-iscritti.sql),
 * cambiando solo nome e mittente: se cambia quello, rilancia questo script.
 * San Marino non si tocca: il file nuovo sta in supabase/malta/.
 * La mascotte si carica dal sito di Malta (malta/media/email/mascotte.png,
 * copiata dal build come media/email/mascotte-malta.png): per cambiarla basta
 * il PNG, senza rilanciare il SQL. E' Fenek (saluta), la mascotte di Malta.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const SITO = 'https://malta.fantatitano.site';
const NAVY = '#0B1E3B', ROSSO = '#EF2B43', INK = '#111111', TESTO = '#33405A', TENUE = '#6F7A90', FONDO = '#EEF2F8';
const TITOLI = "Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif";
const CORPO = "Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif";
const MITTENTE = 'FantaTitano Malta <no-reply@fantatitano.site>';

const passo = (n, testo) => `<tr><td style="padding:0 0 10px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
<td width="34" style="vertical-align:top;"><div style="width:26px;height:26px;line-height:28px;border-radius:13px;background:${NAVY};color:#FFFFFF;font-family:${TITOLI};font-size:15px;text-align:center;">${n}</div></td>
<td style="vertical-align:top;font-family:${CORPO};font-size:15px;line-height:1.5;color:${TESTO};padding-top:2px;">${testo}</td>
</tr></table></td></tr>`;

const tasto = (url, scritta) => `<tr><td align="center" style="padding:6px 28px 6px;">
<a href="${url}" style="display:inline-block;background:${ROSSO};color:#FFFFFF;font-family:${TITOLI};font-size:19px;letter-spacing:1px;text-transform:uppercase;text-decoration:none;padding:15px 34px 13px;border-radius:14px;border-bottom:4px solid ${NAVY};">${scritta}</a>
</td></tr>`;

const codice = () => `<tr><td align="center" style="padding:18px 28px 0;">
<p style="margin:0 0 8px;font-family:${CORPO};font-size:13px;color:${TENUE};">Button not working? Type this code in the app:</p>
<div style="display:inline-block;background:${FONDO};color:${NAVY};font-family:${TITOLI};font-size:32px;letter-spacing:8px;padding:10px 22px 8px;border-radius:12px;">{{ .Token }}</div>
</td></tr>`;

// Le pose di Fenek per le e-mail: malta/media/email/, copiate dal build.
const POSA = { saluta: 'mascotte-malta.png', braccia: 'fenek-braccia.png', pallone: 'fenek-pallone.png', esulta: 'fenek-esulta.png' };

function email({ titolo, anteprima, posa, h1, testo, sotto = '', nota }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${titolo}</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Montserrat:wght@500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${FONDO};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${anteprima}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${FONDO};padding:28px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:22px;">
<tr><td align="center" style="padding:24px 28px 18px;background:${NAVY};border-radius:22px 22px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;font-family:${TITOLI};font-size:32px;line-height:35px;letter-spacing:.5px;white-space:nowrap;"><span style="color:#FFFFFF;">FANTA</span><span style="color:${ROSSO};">TITANO</span></td>
</tr></table>
<p style="margin:4px 0 0;font-family:${CORPO};font-weight:700;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#FFFFFF;">Malta</p>
</td></tr>
<tr><td align="center" style="padding:18px 28px 0;">
<img src="${SITO}/media/email/${POSA[posa]}" width="99" height="180" alt="Fenek" style="display:block;border:0;width:99px;height:auto;">
</td></tr>
<tr><td align="center" style="padding:14px 28px 0;">
<h1 style="margin:0 0 12px;font-family:${TITOLI};font-weight:400;font-size:28px;line-height:1.15;letter-spacing:.3px;text-transform:uppercase;color:${INK};">${h1}</h1>
<p style="margin:0 0 20px;font-family:${CORPO};font-size:16px;line-height:1.55;color:${TESTO};">${testo}</p>
</td></tr>
${sotto}
<tr><td style="padding:20px 28px 26px;">
<p style="margin:0;font-family:${CORPO};font-size:13px;line-height:1.5;color:${TENUE};text-align:center;">${nota}</p>
</td></tr>
</table>
<p style="margin:18px 0 0;font-family:${CORPO};font-size:12px;line-height:1.5;color:${TENUE};text-align:center;">FantaTitano Malta · free fantasy football on Maltese football<br><a href="${SITO}" style="color:${NAVY};text-decoration:none;font-weight:700;">Open the app</a></p>
</td></tr>
</table>
</body></html>
`;
}

const BENVENUTO = email({
  titolo: 'Welcome to FantaTitano Malta', anteprima: 'Your account is ready: here is how to start.', posa: 'saluta',
  h1: 'Welcome aboard, {{NOME}}!',
  testo: 'Your account is ready. Three moves to get started:',
  sotto: `<tr><td style="padding:0 28px 8px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%">
${passo(1, '<b>Build your squad</b> with real players from Maltese football.')}
${passo(2, '<b>Join a league</b>, or create one and invite your friends.')}
${passo(3, '<b>Pick your line-up</b> before each round kicks off.')}
</table></td></tr>
<tr><td style="padding:6px 28px 18px;"><div style="background:${FONDO};border-radius:14px;padding:14px 16px;font-family:${CORPO};font-size:14px;line-height:1.5;color:${TESTO};"><span style="font-family:${TITOLI};font-size:16px;letter-spacing:.5px;color:${NAVY};text-transform:uppercase;">Free to play</span><br>No fees, no catch: just you, your squad and the matches.</div></td></tr>
${tasto(SITO + '/', 'Open FantaTitano Malta')}`,
  nota: 'You are receiving this email because you just created a FantaTitano Malta account.',
});

// I 4 modelli dell'accesso, da incollare nel pannello Supabase di Malta
// (supabase/malta/email/LEGGIMI.md). Oggetto = OGGETTI[file].
const OGGETTI = {
  'confirm-signup.html': 'Confirm your email · FantaTitano Malta',
  'magic-link.html': 'Your link to sign in to FantaTitano Malta',
  'reset-password.html': 'New password for FantaTitano Malta',
  'change-email.html': 'Confirm your new address · FantaTitano Malta',
};
const ACCESSO = {
  'confirm-signup.html': email({
    titolo: 'Confirm your email', anteprima: 'One tap and you are in: your squad is waiting.', posa: 'esulta',
    h1: 'Almost there!',
    testo: 'Tap the button to activate your account. Then build your squad, join a league and pick your line-up.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Confirm and sign in') + codice(),
    nota: 'Did not sign up? Just ignore this email: without confirmation the account stays inactive.',
  }),
  'magic-link.html': email({
    titolo: 'Your sign-in link', anteprima: 'Sign in to FantaTitano Malta without a password.', posa: 'pallone',
    h1: 'Your key to the pitch',
    testo: 'Tap the button and you are in, no password needed. The link expires soon and works only once.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Sign in to FantaTitano Malta') + codice(),
    nota: 'Did not ask for this? Just ignore this email: nobody can get into your account without the button.',
  }),
  'reset-password.html': email({
    titolo: 'New password', anteprima: 'Choose a new password: your squad stays where it is.', posa: 'braccia',
    h1: 'Forgot your password? Happens to the best',
    testo: 'Tap the button and choose a new one. Your squad, leagues and line-ups stay exactly where they are.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Choose a new password'),
    nota: 'Did not ask for this? Just ignore this email: your password stays the same.',
  }),
  'change-email.html': email({
    titolo: 'Confirm your new address', anteprima: 'Confirm the new address for your account.', posa: 'saluta',
    h1: 'New address, same squad',
    testo: 'Tap the button to confirm that from now on FantaTitano Malta emails go to this address.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Confirm new address'),
    nota: 'Did not ask for this? Just ignore this email: your address stays the same.',
  }),
};

// L'avviso: il file di San Marino con nome e mittente di Malta.
let avviso = readFileSync('supabase/avviso-nuovi-iscritti.sql', 'utf8');
const CAMBI = [
  [`da       text not null default 'Fantatitano <no-reply@fantatitano.site>',`,
   `da       text not null default '${MITTENTE}',`],
  [`insert into interno.avviso_iscritti_config (id, chiave, a)
  values (1, k, a)
  on conflict (id) do update
    set chiave = excluded.chiave, a = excluded.a, scritta_at = now();`,
   `insert into interno.avviso_iscritti_config (id, chiave, a, da)
  values (1, k, a, '${MITTENTE}')
  on conflict (id) do update
    set chiave = excluded.chiave, a = excluded.a, da = excluded.da, scritta_at = now();`],
  [`'Nuovo iscritto su Fantatitano: '`, `'Nuovo iscritto su FantaTitano Malta: '`],
  [`ha appena confermato l''iscrizione a Fantatitano.`, `ha appena confermato l''iscrizione a FantaTitano Malta.`],
];
for (const [vecchio, nuovo] of CAMBI) {
  if (!avviso.includes(vecchio)) throw new Error(`avviso-nuovi-iscritti.sql e' cambiato, non trovo: ${vecchio.slice(0, 60)}`);
  avviso = avviso.replace(vecchio, nuovo);
}
// il commento in testa e' quello di San Marino: lo sostituisce il nostro
avviso = avviso.slice(avviso.indexOf('-- ===================== LE DUE RIGHE DA RIEMPIRE'));

const [prima, dopo] = BENVENUTO.split('{{NOME}}');
const SQL = `-- FantaTitano Malta: avviso ad Alex per ogni nuovo iscritto + mail di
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
--   1. salva chiave, indirizzo e mittente «${MITTENTE}»;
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


${avviso}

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
              'html', $html$${prima}$html$ || interno.html_sicuro(nome) || $html$${dopo}$html$),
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
`;

mkdirSync('supabase/malta/email', { recursive: true });
for (const [f, html] of Object.entries(ACCESSO)) writeFileSync(`supabase/malta/email/${f}`, html);
writeFileSync('supabase/malta/benvenuto.html', BENVENUTO.replace('{{NOME}}', 'Alex'));
writeFileSync('supabase/malta/avviso-e-benvenuto.sql', SQL);
console.log('scritti supabase/malta/avviso-e-benvenuto.sql, benvenuto.html e 4 modelli in supabase/malta/email/');
for (const [f, o] of Object.entries(OGGETTI)) console.log(`  ${f}: ${o}`);
