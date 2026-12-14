import test from 'node:test';
import assert from 'node:assert/strict';
import { aelfReadingsUrl } from '../public/aelf.js';

test('les textes AELF utilisent la date exacte et le calendrier français vérifiés', () => {
  for (const date of ['2026-01-03', '2026-11-29', '2026-12-25']) {
    assert.equal(aelfReadingsUrl(date), `https://www.aelf.org/${date}/france/messe`);
  }
});

test('aucune URL AELF n’est produite pour une date invalide ou partielle', () => {
  for (const date of ['', '2026-02-30', '29-11-2026', '2026-1-3']) {
    assert.equal(aelfReadingsUrl(date), null);
  }
});
