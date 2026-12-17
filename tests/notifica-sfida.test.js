import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doveVaLaNotifica } from '../src/notifiche.js';

// 17/12: la notifica della sfida di un amico (Titan Deck) porta al link della sfida
test('il tocco su una notifica con # apre la schermata, come sempre', () => {
  assert.deepEqual(doveVaLaNotifica('./#/rosa/formazione', 'fantatitano.site'), { hash: '/rosa/formazione' });
});

test('il link della sfida di un amico apre la sua pagina', () => {
  const url = 'https://fantatitano.site/partita/?sfida=a1b2c3&da=Alex%20%26%20co';
  assert.deepEqual(doveVaLaNotifica(url, 'fantatitano.site'), { href: url });
});

test('link di altri siti, non sicuri o rotti: niente', () => {
  assert.equal(doveVaLaNotifica('https://altro.example/partita/', 'fantatitano.site'), null);
  assert.equal(doveVaLaNotifica('http://fantatitano.site/partita/', 'fantatitano.site'), null);
  assert.equal(doveVaLaNotifica('javascript:alert(1)', 'fantatitano.site'), null);
  assert.equal(doveVaLaNotifica(undefined, 'fantatitano.site'), null);
});
