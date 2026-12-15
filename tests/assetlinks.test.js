// L'app Android si apre senza la barra solo con le impronte giuste in
// .well-known/assetlinks.json (le due chiavi di firma di Play, 15/12).
// Se qualcuno ci mette quello dello zip di PWABuilder, il deploy si ferma qui.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('assetlinks.json ha il pacchetto e tutte e due le impronte di firma di Play', () => {
  const r = spawnSync('bash', ['scripts/controlla-assetlinks.sh'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
