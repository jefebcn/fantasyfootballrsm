// Alex, 13/12: «per autogoal non storia». Il giro di gol-in-diretta.py con una
// partita finta (FSGC e storie-gol.mjs simulati): il gol vero diventa storia,
// l'autogol no, e non torna ai giri dopo. --stabile 0: l'attesa del marcatore
// fermo (tests/gol-diretta-marcatore.test.js) qui non c'entra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test("l'autogol non diventa una storia", () => {
  const dir = mkdtempSync(join(tmpdir(), 'autogol-'));
  const out = execFileSync('python3', ['-c', `
import importlib.util, sys, json, time, subprocess, types
from datetime import datetime
sys.argv = ['gol-in-diretta.py', '--uscita', ${JSON.stringify(dir)}, '--anche-vecchi', '--ogni', '0', '--stabile', '0']
s = importlib.util.spec_from_file_location('g', 'scripts/gol-in-diretta.py'); g = importlib.util.module_from_spec(s); s.loader.exec_module(g)
ora = datetime.now().astimezone().isoformat()
g.fsgc.indice_giocatori = lambda: {}
g.fsgc.prendi = lambda url: ''      # la pagina la scarica la diretta (pagine/), qui non serve
g.fsgc.calendario = lambda: [{'g': 13, 'casa': 'folgore', 'ospite': 'trepenne', 'url': 'x', 'quando': ora, 'gc': 1, 'go': 1}]
g.fsgc.tabellino = lambda *a, **k: {'stato': 'live', 'eventi': [['folgore_9', 10, 'goal'], ['folgore_14', 60, 'own_goal']], 'titolari': [[], []]}
fatte = []
def finto(cmd, **k):
    solo = cmd[cmd.index('--solo') + 1]
    fatte.append(solo)
    return types.SimpleNamespace(returncode=0, stdout='\\n'.join(f'STORIA /tmp/{x}.jpg' for x in solo.split(',')), stderr='')
g.subprocess.run = finto
giri = [0]
def dorme(_):
    giri[0] += 1
    if giri[0] >= 4: raise SystemExit
g.time.sleep = dorme
try: g.main()
except SystemExit: pass
print('FATTE', json.dumps(fatte))
`], { encoding: 'utf8' });
  const fatte = JSON.parse(out.match(/^FATTE (.*)$/m)[1]);
  assert.deepEqual(fatte, ['13-folgore-trepenne-10-folgore_9'], out);
  assert.match(out, /AUTOGOL, niente storia 13-folgore-trepenne-trepenne-1/);
  assert.equal(out.match(/AUTOGOL, niente storia/g).length, 1, 'non torna ai giri dopo');
});
