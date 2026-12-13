/**
 * Le e-mail di Fantatitano, tutte con la stessa veste (Alex, 1/12/2026, dopo
 * il passaggio a Resend Pro): corona + scritta FANTATITANO, Tito, tasto lime
 * col bordo viola come nell'app. Un solo modello, cinque e-mail:
 *
 *   supabase/email/*.html            i 4 modelli dell'accesso da incollare in
 *                                    Supabase (vedi supabase/email/LEGGIMI.md)
 *   supabase/email/benvenuto.html    l'anteprima della mail di benvenuto
 *   supabase/migrations/080-email-benvenuto.sql   la stessa, spedita dal database
 *
 *   node scripts/email-modelli.mjs
 *
 * Le immagini stanno in media/email/ (PNG: le caselle di posta non leggono
 * tutte il webp) e si caricano dal sito pubblicato.
 */
import { writeFileSync } from 'node:fs';

const SITO = 'https://fantatitano.site';
const VIOLA = '#4B06FC', LIME = '#D9F51F', INK = '#111111', TESTO = '#3D3A4F', TENUE = '#7A7690', FONDO = '#F1EEFB';
const TITOLI = "Anton,Impact,'Arial Narrow Bold','Helvetica Neue',Arial,sans-serif";
const CORPO = "Montserrat,'Helvetica Neue',Helvetica,Arial,sans-serif";

const tasto = (url, scritta) => `<tr><td align="center" style="padding:6px 28px 6px;">
<a href="${url}" style="display:inline-block;background:${LIME};color:${INK};font-family:${TITOLI};font-size:19px;letter-spacing:1px;text-transform:uppercase;text-decoration:none;padding:15px 34px 13px;border-radius:14px;border-bottom:4px solid ${VIOLA};">${scritta}</a>
</td></tr>`;

const codice = () => `<tr><td align="center" style="padding:18px 28px 0;">
<p style="margin:0 0 8px;font-family:${CORPO};font-size:13px;color:${TENUE};">Il tasto non si apre? Nell'app scrivi questo codice:</p>
<div style="display:inline-block;background:${FONDO};color:${VIOLA};font-family:${TITOLI};font-size:32px;letter-spacing:8px;padding:10px 22px 8px;border-radius:12px;">{{ .Token }}</div>
</td></tr>`;

function email({ titolo, anteprima, tito, h1, testo, sotto = '', nota }) {
  return `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${titolo}</title>
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Montserrat:wght@500;700&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${FONDO};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${anteprima}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${FONDO};padding:28px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border-radius:22px;">
<tr><td align="center" style="padding:26px 28px 0;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;padding-right:6px;"><img src="${SITO}/media/email/corona.png" width="40" height="35" alt="" style="display:block;border:0;"></td>
<td style="vertical-align:middle;font-family:${TITOLI};font-size:32px;line-height:35px;letter-spacing:.5px;white-space:nowrap;"><span style="color:${INK};">FANTA</span><span style="color:${VIOLA};">TITANO</span></td>
</tr></table>
</td></tr>
<tr><td align="center" style="padding:18px 28px 0;">
<img src="${SITO}/media/email/tito-${tito}.png" width="134" height="180" alt="Tito" style="display:block;border:0;width:134px;height:auto;">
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
<p style="margin:18px 0 0;font-family:${CORPO};font-size:12px;line-height:1.5;color:${TENUE};text-align:center;">Fantatitano · il fantacalcio del campionato del Titano<br><a href="${SITO}" style="color:${VIOLA};text-decoration:none;font-weight:700;">Apri l'app</a></p>
</td></tr>
</table>
</body></html>
`;
}

const ACCESSO = {
  'conferma-registrazione.html': email({
    titolo: 'Conferma la tua e-mail', anteprima: 'Un tocco e sei dentro: la tua squadra ti aspetta.', tito: 'saluta',
    h1: 'Ci sei quasi!',
    testo: 'Tocca il tasto per attivare il tuo account. Poi componi la rosa, entra in una lega e schiera la formazione: il Titano ti aspetta.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Conferma ed entra') + codice(),
    nota: 'Non ti sei iscritto tu? Ignora questa e-mail: senza conferma l\'account non si attiva.',
  }),
  'link-accesso.html': email({
    titolo: 'Il tuo link per entrare', anteprima: 'Entra in Fantatitano senza password.', tito: 'indica',
    h1: 'Ecco la chiave del Titano',
    testo: 'Tocca il tasto ed entri subito, senza password. Il link dura poco e si usa una volta sola.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Entra in Fantatitano') + codice(),
    nota: 'Non l\'hai chiesto tu? Ignora questa e-mail: senza il tasto nessuno entra nel tuo account.',
  }),
  'reset-password.html': email({
    titolo: 'Nuova password', anteprima: 'Scegli una nuova password: la squadra resta dov\'è.', tito: 'braccia',
    h1: 'Password dimenticata? Capita anche ai migliori',
    testo: 'Tocca il tasto e scegline una nuova. La rosa, le leghe e le formazioni restano dove sono.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Scegli la nuova password'),
    nota: 'Non l\'hai chiesta tu? Ignora questa e-mail: la password resta quella di prima.',
  }),
  'cambio-email.html': email({
    titolo: 'Conferma il nuovo indirizzo', anteprima: 'Conferma il nuovo indirizzo del tuo account.', tito: 'indica',
    h1: 'Nuovo indirizzo, stessa squadra',
    testo: 'Tocca il tasto per confermare che da ora le e-mail di Fantatitano arrivano a questo indirizzo.',
    sotto: tasto('{{ .ConfirmationURL }}', 'Conferma il nuovo indirizzo'),
    nota: 'Non l\'hai chiesto tu? Ignora questa e-mail: l\'indirizzo resta quello di prima.',
  }),
};

const passo = (n, testo) => `<tr><td style="padding:0 0 10px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
<td width="34" style="vertical-align:top;"><div style="width:26px;height:26px;line-height:28px;border-radius:13px;background:${VIOLA};color:#FFFFFF;font-family:${TITOLI};font-size:15px;text-align:center;">${n}</div></td>
<td style="vertical-align:top;font-family:${CORPO};font-size:15px;line-height:1.5;color:${TESTO};padding-top:2px;">${testo}</td>
</tr></table></td></tr>`;

const BENVENUTO = email({
  titolo: 'Benvenuto in Fantatitano', anteprima: 'Il tuo account è attivo: ecco come partire.', tito: 'nasce',
  h1: 'Benvenuto nel Titano, {{NOME}}!',
  testo: 'Il tuo account è attivo. Da qui si parte in tre mosse:',
  sotto: `<tr><td style="padding:0 28px 8px;"><table role="presentation" cellpadding="0" cellspacing="0" width="100%">
${passo(1, '<b>Componi la rosa</b> con i giocatori del campionato del Titano.')}
${passo(2, '<b>Entra in una lega</b> o creane una e invita gli amici.')}
${passo(3, '<b>Schiera la formazione</b> prima delle partite: si gioca sabato e domenica.')}
</table></td></tr>
<tr><td style="padding:6px 28px 18px;"><div style="background:${FONDO};border-radius:14px;padding:14px 16px;font-family:${CORPO};font-size:14px;line-height:1.5;color:${TESTO};"><span style="font-family:${TITOLI};font-size:16px;letter-spacing:.5px;color:${VIOLA};text-transform:uppercase;">Novità: il FantaFutsal</span><br>Nell'app c'è anche il gioco sul campionato di futsal di San Marino: una rosa in più, stessa sfida.</div></td></tr>
${tasto(SITO + '/', 'Apri Fantatitano')}`,
  nota: 'Ricevi questa e-mail perché hai appena creato un account Fantatitano.',
});

for (const [f, html] of Object.entries(ACCESSO)) writeFileSync(`supabase/email/${f}`, html);
writeFileSync('supabase/email/benvenuto.html', BENVENUTO);

// La migrazione: il modello sta nel database, il nome lo mette la funzione.
const [prima, dopo] = BENVENUTO.split('{{NOME}}');
const FUNZIONE = `create or replace function interno.manda_benvenuto()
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
    nome := coalesce(split_part(nome, ' ', 1), 'campione');

    execute format(
      'select %I.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := $4)', sch)
      into rid
      using 'https://api.resend.com/emails',
            jsonb_build_object('Authorization', 'Bearer ' || c.chiave, 'Content-Type', 'application/json'),
            jsonb_build_object(
              'from', c.da,
              'to', jsonb_build_array(new.email),
              'subject', 'Benvenuto in Fantatitano, ' || nome || '!',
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
`;

writeFileSync('supabase/migrations/080-email-benvenuto.sql', `-- 080 · La mail di benvenuto (Alex, 1/12/2026: Resend Pro, niente piu'
-- tetto di 100 e-mail al giorno). Quando un account viene confermato (o nasce
-- gia' confermato, come con Apple e Google) parte una mail con Tito e le tre
-- mosse per cominciare. Come l'avviso ad Alex (avviso-nuovi-iscritti.sql):
-- pg_net verso l'API di Resend, con la chiave gia' salvata in
-- interno.avviso_iscritti_config. Una sola volta per persona
-- (interno.benvenuti); le e-mail anonime di Apple (privaterelay) si saltano,
-- perche' rimbalzano. L'iscrizione conta piu' della mail: qualunque errore qui
-- si segna e si va avanti.
--
-- GENERATA da scripts/email-modelli.mjs (anteprima: supabase/email/benvenuto.html).

create table if not exists interno.benvenuti (
  utente     uuid primary key,
  request_id bigint,
  quando     timestamptz not null default now()
);
alter table interno.benvenuti enable row level security;
revoke all on table interno.benvenuti from public, anon, authenticated;

${FUNZIONE}
-- Chi si e' gia' iscritto prima di oggi non la riceve: si segna come gia' servito.
insert into interno.benvenuti (utente, request_id)
select id, null from auth.users where email_confirmed_at is not null
on conflict (utente) do nothing;

drop trigger if exists manda_benvenuto on auth.users;
create trigger manda_benvenuto
  after insert or update of email_confirmed_at on auth.users
  for each row execute function interno.manda_benvenuto();
`);
// 092: la stessa funzione, per aggiornare il database quando cambia il testo
// (5/12/2026: nel testo il vecchio nome del campionato, regola dei nomi del 02/12).
writeFileSync('supabase/migrations/092-email-benvenuto-testo.sql', `-- 092 · Aggiorna il testo della mail di benvenuto (5/12/2026): nel piede e
-- nel primo passo «campionato del Titano» al posto del vecchio nome.
-- Solo la funzione: tabella, utenti gia' serviti e trigger restano quelli
-- della 080.
--
-- GENERATA da scripts/email-modelli.mjs (anteprima: supabase/email/benvenuto.html).

${FUNZIONE}`);
console.log('scritte 5 e-mail e le migrazioni 080 e 092');
