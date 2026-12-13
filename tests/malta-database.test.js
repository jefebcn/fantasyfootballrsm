// FantaTitano Malta (docs/malta/STATO.md): il sito vero parla col database DI MALTA
// (progetto Supabase fantatitano-malta), mai con quello di San Marino; il backend
// finto resta solo per le prove (--finto). Qui si costruisce davvero e si guarda il risultato.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';

const MALTA = 'apvoylnsnrdxdjwqxjtx.supabase.co';
const SAN_MARINO = 'nskgzpbcssnpfuxmbepa';
const tutti = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? tutti(join(d, n)) : [join(d, n)]));
const testi = (d) => tutti(d).filter((f) => /\.(js|html|json|webmanifest)$/.test(f));

test('sito vero: database di Malta, niente backend finto, niente San Marino', () => {
  const dir = mkdtempSync(join(tmpdir(), 'malta-vero-'));
  try {
    execFileSync('node', ['scripts/costruisci-malta.mjs', dir], { stdio: 'ignore' });
    assert.ok(readFileSync(join(dir, 'src', 'config.js'), 'utf8').includes(MALTA), 'config.js senza il database di Malta');
    assert.ok(!existsSync(join(dir, 'src', 'malta-mock.js')), 'il backend finto finisce nel sito vero');
    const avvio = readFileSync(join(dir, 'src', 'malta-avvio.js'), 'utf8');
    assert.ok(!avvio.includes('malta-mock') && !avvio.includes('anteprima.invalid'), "malta-avvio.js accende ancora l'anteprima");
    for (const f of testi(dir)) assert.ok(!readFileSync(f, 'utf8').includes(SAN_MARINO), `${f.slice(dir.length)} punta al database di San Marino`);
    // niente TITO a Malta (Alex, 9/12): ogni immagine di media/tito esce con Fenek, anche quelle che oggi non si vedono
    for (const f of tutti('media/tito').filter((x) => /\.(webp|png|jpe?g)$/.test(x))) {
      const fuori = join(dir, f);
      assert.ok(existsSync(join('malta', f)), `${f} senza la copia con Fenek in malta/`);
      assert.ok(!readFileSync(fuori).equals(readFileSync(f)), `${f}: a Malta esce ancora TITO`);
    }
    // il service worker conosce i file di Malta, non quelli di San Marino: se no il telefono tiene TITO in cache (Alex, 10/12)
    const sw = readFileSync(join(dir, 'sw.js'), 'utf8');
    const imp = [...sw.matchAll(/"(\.\/[^"]*)":"([0-9a-f]{16})"/g)];
    assert.ok(imp.length > 20, 'sw.js senza impronte');
    for (const [, u, h] of imp) {
      const buf = readFileSync(join(dir, u === './' ? 'index.html' : u.slice(2)));
      assert.equal(createHash('sha256').update(buf).digest('hex').slice(0, 16), h, `sw.js: impronta vecchia per ${u}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('con --finto: backend finto e nessuna richiesta ai database veri', () => {
  const dir = mkdtempSync(join(tmpdir(), 'malta-finto-'));
  try {
    execFileSync('node', ['scripts/costruisci-malta.mjs', dir, '--finto'], { stdio: 'ignore' });
    assert.ok(existsSync(join(dir, 'src', 'malta-mock.js')), 'manca il backend finto');
    assert.ok(readFileSync(join(dir, 'src', 'malta-avvio.js'), 'utf8').includes('malta-mock'), 'malta-avvio.js non accende il backend finto');
    for (const f of testi(dir)) assert.ok(!readFileSync(f, 'utf8').includes(SAN_MARINO), `${f.slice(dir.length)} punta al database di San Marino`);
    // niente TITO a Malta (Alex, 9/12): ogni immagine di media/tito esce con Fenek, anche quelle che oggi non si vedono
    for (const f of tutti('media/tito').filter((x) => /\.(webp|png|jpe?g)$/.test(x))) {
      const fuori = join(dir, f);
      assert.ok(existsSync(join('malta', f)), `${f} senza la copia con Fenek in malta/`);
      assert.ok(!readFileSync(fuori).equals(readFileSync(f)), `${f}: a Malta esce ancora TITO`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('il listino SQL di Malta: solo giocatori maltesi, nomi interi (scripts/malta-dati-db.mjs)', () => {
  const sql = readFileSync('supabase/malta/campionato.sql', 'utf8');
  assert.ok(!/undefined|null\./.test(sql), 'nomi rotti nel listino');
  assert.ok(!sql.includes("'academy_") && !sql.includes("'virtus_"), 'giocatori di San Marino nel listino di Malta');
  assert.ok(Number(sql.match(/-- (\d+) giocatori/)?.[1]) > 200, 'listino vuoto');
});
