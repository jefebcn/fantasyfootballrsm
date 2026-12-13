/**
 * FantaTitano Malta: il listino e le giornate dentro il database di Malta
 * (progetto Supabase fantatitano-malta, MAI quello di San Marino).
 *
 * Come scripts/genera-quotazioni.mjs per San Marino: il negozio della lega
 * pubblica legge il prezzo dalla tabella `quotazioni`, non dal telefono. Qui
 * si costruisce il sito di Malta in una cartella a parte e si usa la stessa
 * buildSeason dell'app maltese, cosi' identificativi e prezzi sono quelli che
 * vede chi gioca. Le scadenze delle giornate (matchday_locks) escono dallo
 * stesso calendario: sono quelle che il Giudice Dati allineerebbe dall'app.
 *
 *   node scripts/malta-dati-db.mjs   scrive supabase/malta/campionato.sql
 *
 * Si puo' rieseguire (dopo ogni import MFA): aggiorna, inserisce, e toglie
 * solo i giocatori che non sono piu' nel listone E non sono nella rosa di nessuno.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITO = mkdtempSync(join(tmpdir(), 'malta-db-'));
try {
  execFileSync(process.execPath, [join(RADICE, 'scripts', 'costruisci-malta.mjs'), SITO], { stdio: 'ignore' });
  const { buildSeason } = await import(pathToFileURL(join(SITO, 'src', 'data.js')).href);
  const base = buildSeason();
  const club = new Map(base.clubs.map((c) => [c.id, c.name]));
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
  const inVendita = base.players.filter((p) => !p.doppioneDi);
  if (inVendita.length < 200) throw new Error(`solo ${inVendita.length} giocatori: il build di Malta non e' andato`);
  const righe = inVendita.map((p) => `  (${q(p.id)}, ${q(p.role)}, ${p.quotation}, ${q(p.name)}, ${q(club.get(p.clubId) || p.clubId)})`);
  const lock = base.matchdays.map((md) => `  (${md.number}, ${q(new Date(md.lockAt).toISOString())})`);

  const sql = `-- FantaTitano Malta: listino e giornate nel database DI MALTA
-- (progetto fantatitano-malta, apvoylnsnrdxdjwqxjtx). Mai nel SQL Editor di San Marino.
--
-- GENERATO da scripts/malta-dati-db.mjs: non modificare a mano. Si riesegue
-- quando cambia il listone o il calendario di Malta (import MFA).
--
-- ${inVendita.length} giocatori, ${lock.length} giornate.

begin;

-- il listino; chi non e' piu' nel listone esce, ma non se e' gia' nella rosa di qualcuno
with listone (player_id, ruolo, quotazione, nome, club) as (values
${righe.join(',\n')}
), su as (
  insert into public.quotazioni (player_id, ruolo, quotazione, nome, club)
  select player_id, ruolo, quotazione, nome, club from listone
  on conflict (player_id) do update
    set ruolo = excluded.ruolo, quotazione = excluded.quotazione,
        nome = excluded.nome, club = excluded.club
  returning 1
)
delete from public.quotazioni q
where not exists (select 1 from listone l where l.player_id = q.player_id)
  and not exists (select 1 from public.rosters r where r.player_id = q.player_id);

-- le scadenze delle giornate: quelle del calendario di Malta, e nessun'altra
insert into public.matchday_locks (matchday, lock_at) values
${lock.join(',\n')}
on conflict (matchday) do update set lock_at = excluded.lock_at, updated_at = now();
delete from public.matchday_locks where matchday not in (${base.matchdays.map((md) => md.number).join(', ')});

commit;
`;
  writeFileSync(join(RADICE, 'supabase', 'malta', 'campionato.sql'), sql);
  console.log(`supabase/malta/campionato.sql: ${inVendita.length} giocatori, ${lock.length} giornate, ${Math.round(sql.length / 1024)} kB`);
} finally {
  rmSync(SITO, { recursive: true, force: true });
}
