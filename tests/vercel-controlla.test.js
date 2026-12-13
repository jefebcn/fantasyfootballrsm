// scripts/vercel-controlla.sh salta il deploy quando dall'ultimo deploy non
// cambia niente di quello che va online (Alex, 02/12: ogni build si paga).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = readFileSync('scripts/vercel-controlla.sh', 'utf8');

test("ONLINE nel controllo comprende tutto l'ELENCO di quello che si pubblica", () => {
  const elenco = readFileSync('scripts/costruisci.mjs', 'utf8')
    .match(/export const ELENCO = \[([\s\S]*?)\];/)[1]
    .match(/'([^']+)'/g).map((s) => s.slice(1, -1));
  const online = SCRIPT.match(/ONLINE=\(([\s\S]*?)\)/)[1].split(/\s+/).filter(Boolean);
  const mancano = elenco.filter((f) => !online.includes(f));
  assert.deepEqual(mancano, [], `da aggiungere a ONLINE in scripts/vercel-controlla.sh: ${mancano.join(', ')}`);
  // e i file che decidono come si costruisce
  for (const f of ['vercel.json', 'package-lock.json', 'scripts/costruisci.mjs']) assert.ok(online.includes(f), f);
});

// Un repository finto con il controllo dentro. node_modules/eslint c'e' ma
// vuoto: se il controllo va avanti arriva al lint, che fallisce subito (senza
// installare niente): basta per sapere che NON ha saltato.
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'vercel-controlla-'));
  mkdirSync(join(dir, 'scripts'));
  cpSync('scripts/vercel-controlla.sh', join(dir, 'scripts/vercel-controlla.sh'));
  mkdirSync(join(dir, 'node_modules/eslint'), { recursive: true });
  writeFileSync(join(dir, '.gitignore'), 'node_modules/\n');
  mkdirSync(join(dir, 'src'));
  mkdirSync(join(dir, 'docs'));
  writeFileSync(join(dir, 'src/app.js'), 'export const a = 1;\n');
  writeFileSync(join(dir, 'docs/STATO.md'), 'stato\n');
  const env = { ...process.env, GIT_AUTHOR_NAME: 'prova', GIT_AUTHOR_EMAIL: 'prova@example.invalid',
    GIT_COMMITTER_NAME: 'prova', GIT_COMMITTER_EMAIL: 'prova@example.invalid' };
  const git = (...a) => execFileSync('git', a, { cwd: dir, env, encoding: 'utf8' }).trim();
  git('init', '-q');
  const commit = (msg) => { git('add', '-A'); git('commit', '-q', '-m', msg); return git('rev-parse', 'HEAD'); };
  const controlla = (prima) => spawnSync('bash', ['scripts/vercel-controlla.sh'], {
    cwd: dir, encoding: 'utf8', env: { ...env, VERCEL_GIT_PREVIOUS_SHA: prima ?? '' },
  });
  return { dir, commit, controlla };
}

test('solo docs cambiati: deploy saltato (uscita 0) senza installare niente', () => {
  const r = repo();
  try {
    const c1 = r.commit('primo');
    writeFileSync(join(r.dir, 'docs/STATO.md'), 'stato nuovo\n');
    r.commit('solo stato');
    const p = r.controlla(c1);
    assert.equal(p.status, 0);
    assert.match(p.stdout, /deploy saltato/);
    assert.doesNotMatch(p.stdout, /==> lint/);
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});

test("un file dell'app cambiato, anche fra commit saltati: si fanno le prove", () => {
  const r = repo();
  try {
    const c1 = r.commit('primo');
    writeFileSync(join(r.dir, 'src/app.js'), 'export const a = 2;\n');
    r.commit('app');
    writeFileSync(join(r.dir, 'docs/STATO.md'), 'stato nuovo\n');
    r.commit('solo stato dopo');
    const p = r.controlla(c1);
    assert.doesNotMatch(p.stdout, /deploy saltato/);
    assert.match(p.stdout, /==> lint/);
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});

test('stesso commit (Redeploy a mano), senza ultimo deploy o con uno sconosciuto: si fanno le prove', () => {
  const r = repo();
  try {
    const c1 = r.commit('primo');
    for (const prima of [c1, '', 'f'.repeat(40)]) {
      const p = r.controlla(prima);
      assert.doesNotMatch(p.stdout, /deploy saltato/, `prima=${prima}`);
      assert.match(p.stdout, /==> lint/, `prima=${prima}`);
    }
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});
