/**
 * Le storie corrette a mano (13/12, il gol del 78' di Augusto Garcia Rufer):
 * un JPG in social/gol/a-mano/ arriva su main e il lavoro «a-mano» di
 * storie-gol.yml lo pubblica. Il nome del file e' l'id della storia.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const yml = readFileSync('.github/workflows/storie-gol.yml', 'utf8');

test('storie-gol.yml parte al push di una storia a mano e la pubblica', () => {
  assert.match(yml, /push:\s*\n\s*branches: \[main\]\s*\n\s*paths: \['social\/gol\/a-mano\/\*\.jpg'\]/);
  assert.match(yml, /diretta:\s*\n\s*if: github\.event_name != 'push'/);
  assert.match(yml, /a-mano:\s*\n\s*if: github\.event_name == 'push'/);
  assert.match(yml, /--diff-filter=A/);   // solo le storie nuove, mai di nuovo le vecchie
  assert.match(yml, /id-token: write/);
});

test('ogni storia a mano ha un nome che pubblica-gol accetta', () => {
  for (const f of readdirSync('social/gol/a-mano')) {
    assert.match(f, /^[a-z0-9_-]{3,120}\.jpg$/, f);
  }
});
