import assert from 'node:assert/strict';
import test from 'node:test';
import { getLiturgicalContext, evaluateSelection } from '../src/liturgy.js';
import { psalmCatalog, psalmForDay } from '../src/psalms.js';

test('le quatrième dimanche de l’Avent propose le psaume de chacun des trois cycles', () => {
  const examples = [
    ['2022-12-18', 'A', 'Psaume 23'],
    ['2026-12-20', 'B', 'Psaume 88'],
    ['2024-12-22', 'C', 'Psaume 79']
  ];
  for (const [date, cycle, title] of examples) {
    const context = getLiturgicalContext(date);
    assert.deepEqual(psalmCatalog.filter(entry => psalmForDay(entry.id, context))
      .map(entry => [entry.cycle, entry.title]), [[cycle, title]]);
  }
  assert.equal(psalmCatalog.some(entry => psalmForDay(entry.id, getLiturgicalContext('2026-12-21'))), false);
});

test('le dimanche qui suit un Baptême du Seigneur célébré le lundi ouvre la deuxième semaine ordinaire', () => {
  const context = getLiturgicalContext('2023-01-15');
  assert.equal(context.dateType, '2e dimanche du temps ordinaire');
  assert.ok(psalmCatalog.some(entry => entry.key === 'ordinary-2' && psalmForDay(entry.id, context)));
});

test('les formulations du Gloria et les refrains de Noël produisent des conseils sélectionnables', () => {
  const context = getLiturgicalContext('2026-12-20');
  const decision = evaluateSelection(context, [], {
    categoryId: 'chant-entree', songId: 'exemple',
    songLyrics: 'Gloria in excelsis Deo ! Et in terra pax. Il est né le divin enfant.'
  });
  assert.deepEqual(decision.matchedExpressions, ['Gloria in excelsis Deo', 'Et in terra pax', 'Il est né le divin enfant']);
  assert.equal(decision.status, 'discouraged');
  assert.equal(decision.incompatible, false);
  const alleluia = evaluateSelection(context, [], { categoryId: 'chant-entree', songId: 'alleluia', songLyrics: 'Alléluia !' });
  assert.equal(alleluia.status, 'recommended');
});
