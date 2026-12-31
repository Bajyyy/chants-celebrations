import assert from 'node:assert/strict';
import test from 'node:test';
import { parseMassDate } from '../public/mass-date.js';

test('la date manuelle est validée comme une date civile complète', () => {
  for (const text of ['25 12 2026', '25/12/2026', '25122026', '2026-12-25']) {
    assert.equal(parseMassDate(text), '2026-12-25');
  }
  assert.equal(parseMassDate('29/02/2028'), '2028-02-29');
  for (const text of ['', '25', '25 12', '31/04/2026', '29/02/2026', '25/13/2026']) {
    assert.equal(parseMassDate(text), '');
  }
});
