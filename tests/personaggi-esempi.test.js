// Ogni personaggio LIVE compare anche fra gli esempi del banner e della
// pagina #/personaggio (Alex, 02/12), una volta sola e prima dei disegni
// senza nome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PERSONAGGI_ATTIVI, PERSONAGGI_ESEMPI, esempiPersonaggi } from '../src/config.js';

test('ogni personaggio LIVE e\' fra gli esempi, senza doppioni', () => {
  const es = esempiPersonaggi((id) => `Cognome di ${id}`);
  for (const id of Object.keys(PERSONAGGI_ATTIVI)) assert.equal(es.filter((e) => e.id === id).length, 1, id);
  assert.equal(es.length, new Set(es.map((e) => e.file)).size);
  const primoSenzaNome = es.findIndex((e) => !e.nome);
  assert.ok(primoSenzaNome === -1 || es.slice(primoSenzaNome).every((e) => !e.nome), 'quelli col nome vengono prima');
  assert.ok(es.length >= PERSONAGGI_ESEMPI.length);
});
