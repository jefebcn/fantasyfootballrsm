/**
 * «Intendevi …?» all'iscrizione: i refusi veri trovati fra gli account
 * confermati a mano si correggono, i domini veri restano come sono.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { suggerisciEmail } from '../src/email-refusi.js';

test('i refusi trovati negli account confermati a mano', () => {
  assert.equal(suggerisciEmail('mario@gmail.con'), 'mario@gmail.com');
  assert.equal(suggerisciEmail('mario@gnail.com'), 'mario@gmail.com');
  assert.equal(suggerisciEmail('mario@gmaio.com'), 'mario@gmail.com');
  assert.equal(suggerisciEmail('mario@icloud.it'), 'mario@icloud.com');
});

test('altri refusi comuni', () => {
  assert.equal(suggerisciEmail('mario@hotmial.it'), 'mario@hotmail.it');
  assert.equal(suggerisciEmail('mario@hotmail.co'), 'mario@hotmail.com');
  assert.equal(suggerisciEmail('mario@outlok.com'), 'mario@outlook.com');
  assert.equal(suggerisciEmail('Mario.Rossi@GMAIL.CMO'), 'Mario.Rossi@gmail.com');
});

test('i domini veri non si toccano', () => {
  for (const e of ['a@gmail.com', 'a@hotmail.it', 'a@hotmail.com', 'a@alice.sm', 'a@libero.it',
    'a@valturio.it', 'a@cfp.sm', 'a@sanmarinortv.sm', 'a@elementare.educazione.sm', 'a@fantatitano.site',
    'a@gmx.com', 'a@omniway.sm']) {
    assert.equal(suggerisciEmail(e), null, e);
  }
});

test('nel dubbio niente proposta', () => {
  assert.equal(suggerisciEmail('a@ou.com'), null);
  assert.equal(suggerisciEmail('senza-chiocciola'), null);
  assert.equal(suggerisciEmail(''), null);
});
