import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeLyricsForContext,
  evaluateSelection,
  getEasterSunday,
  getLiturgicalContext,
  isRequiredCategory,
  isValidLiturgicalDate
} from '../src/liturgy.js';

test('les expressions déconseillées sont contextuelles et la sélection reste autorisée', () => {
  const lyrics = 'GLOIRE, à Dieu ! Gloria. Alléluia !';
  const advent = getLiturgicalContext('2026-12-06');
  const lent = getLiturgicalContext('2026-03-08');
  const easter = getLiturgicalContext('2026-04-05');
  assert.deepEqual(analyzeLyricsForContext(advent, lyrics), ['Gloire à Dieu', 'Gloria']);
  assert.deepEqual(analyzeLyricsForContext(lent, lyrics), ['Gloire à Dieu', 'Gloria', 'Alléluia']);
  assert.deepEqual(analyzeLyricsForContext(easter, lyrics), []);
  const decision = evaluateSelection(lent, [], { categoryId: 'chant-entree', songId: 'test', songLyrics: lyrics });
  assert.equal(decision.status, 'discouraged');
  assert.equal(decision.incompatible, false);
  assert.match(decision.lyricsWarning, /Déconseillé car contient « Gloire à Dieu »/);
  assert.deepEqual(analyzeLyricsForContext(lent, 'alléluiatique et gloriam'), []);
});

test('les dates représentatives de 2026 sont classées dans le calendrier français', () => {
  const firstAdvent = getLiturgicalContext('2026-11-29');
  assert.equal(firstAdvent.season, 'advent');
  assert.equal(firstAdvent.dateType, '1er dimanche de l’Avent');
  assert.equal(firstAdvent.liturgicalYear, 'B');
  assert.equal(firstAdvent.uncertain, false);

  const christmas = getLiturgicalContext('2026-12-25');
  assert.equal(christmas.season, 'christmas');
  assert.equal(christmas.dateType, 'Solennité');
  assert.equal(christmas.summary, 'Nativité du Seigneur');
  assert.equal(christmas.uncertain, false);

  const januaryThird = getLiturgicalContext('2026-01-03');
  assert.equal(januaryThird.season, 'christmas');
  assert.equal(januaryThird.liturgicalYear, 'A');
  assert.equal(januaryThird.uncertain, true);
});

test('le cycle triennal bascule au premier dimanche de l’Avent', () => {
  assert.equal(getLiturgicalContext('2025-11-30').liturgicalYear, 'A');
  assert.equal(getLiturgicalContext('2026-11-28').liturgicalYear, 'A');
  assert.equal(getLiturgicalContext('2026-11-29').liturgicalYear, 'B');
  assert.equal(getLiturgicalContext('2027-11-28').liturgicalYear, 'C');
});

test('les fêtes françaises de l’Épiphanie et du Baptême sont calculées', () => {
  const epiphany = getLiturgicalContext('2026-01-04');
  assert.equal(epiphany.summary, 'Épiphanie du Seigneur (France)');
  assert.equal(epiphany.dateType, 'Solennité');
  assert.equal(getLiturgicalContext('2026-01-11').summary, 'Baptême du Seigneur');
  assert.equal(getLiturgicalContext('2026-01-12').season, 'ordinary');
  assert.equal(getLiturgicalContext('2026-01-18').dateType, '2e dimanche du temps ordinaire');
});

test('Carême, Triduum, Pâques et célébrations mobiles sont distingués', () => {
  assert.equal(getEasterSunday(2026), '2026-04-05');
  assert.equal(getLiturgicalContext('2026-02-18').summary, 'Mercredi des Cendres');
  assert.equal(getLiturgicalContext('2026-03-29').summary, 'Dimanche des Rameaux et de la Passion');
  assert.equal(getLiturgicalContext('2026-04-02').season, 'triduum');
  assert.equal(getLiturgicalContext('2026-04-02').uncertain, true);
  assert.equal(getLiturgicalContext('2026-04-05').summary, 'Dimanche de Pâques — Résurrection du Seigneur');
  assert.equal(getLiturgicalContext('2026-05-24').summary, 'Dimanche de Pentecôte');
  assert.equal(getLiturgicalContext('2026-06-07').summary, 'Saint-Sacrement du Corps et du Sang du Christ (France)');
});

test('une solennité fixe et le transfert de l’Annonciation sont traités', () => {
  assert.equal(getLiturgicalContext('2026-08-15').summary, 'Assomption de la Vierge Marie');
  assert.equal(getLiturgicalContext('2024-03-25').summary, 'Temps du Carême');
  assert.equal(getLiturgicalContext('2024-04-08').summary, 'Annonciation du Seigneur (date transférée)');
  assert.equal(getLiturgicalContext('2024-12-08').summary, '2e dimanche de l’Avent');
  assert.equal(getLiturgicalContext('2024-12-09').summary, 'Immaculée Conception de la Vierge Marie (date transférée)');
});

test('les fêtes fixes et leur priorité face aux célébrations mobiles sont reconnues', () => {
  const presentation = getLiturgicalContext('2026-02-02');
  assert.equal(presentation.summary, 'Présentation du Seigneur');
  assert.equal(presentation.dateType, 'Fête');
  assert.equal(presentation.uncertain, false);

  const visitation = getLiturgicalContext('2025-05-31');
  assert.equal(visitation.summary, 'Visitation de la Vierge Marie');
  assert.equal(visitation.dateType, 'Fête');

  assert.equal(getLiturgicalContext('2026-05-14').summary, 'Ascension du Seigneur');
});

test('Gloria, Alléluia et jours propres suivent le rang de la célébration', () => {
  const gloria = { id: 'gloria', kind: 'principal' };
  const adventSunday = getLiturgicalContext('2026-12-06');
  assert.equal(evaluateSelection(adventSunday, [], { categoryId: 'gloria' }).status, 'incompatible');
  assert.equal(isRequiredCategory(adventSunday, gloria), false);

  const christmas = getLiturgicalContext('2026-12-25');
  assert.equal(evaluateSelection(christmas, [], { categoryId: 'gloria' }).status, 'recommended');
  assert.equal(isRequiredCategory(christmas, gloria), true);

  const lentSolemnity = getLiturgicalContext('2026-03-19');
  assert.equal(lentSolemnity.season, 'lent');
  assert.equal(lentSolemnity.dateType, 'Solennité');
  assert.equal(evaluateSelection(lentSolemnity, [], { categoryId: 'gloria' }).status, 'recommended');

  const alleluiaLent = getLiturgicalContext('2026-03-08');
  const alleluiaEaster = getLiturgicalContext('2026-04-12');
  assert.equal(evaluateSelection(alleluiaLent, [], { categoryId: 'alleluia' }).status, 'incompatible');
  assert.equal(evaluateSelection(alleluiaEaster, [], { categoryId: 'alleluia' }).status, 'recommended');

  const goodFriday = getLiturgicalContext('2026-04-03');
  assert.equal(goodFriday.isMass, false);
  assert.equal(isRequiredCategory(goodFriday, { id: 'chant-entree', kind: 'principal' }), false);
});

test('une célébration locale n’est certaine qu’après sélection d’un enregistrement validé', () => {
  const context = getLiturgicalContext('2026-12-06', {
    id: 'local-event',
    title: 'Messe du groupe',
    kind: 'exception',
    nature: 'local'
  });
  assert.equal(context.uncertain, false);
  assert.equal(context.summary, 'Messe du groupe');
  assert.equal(context.celebration.id, 'local-event');
  assert.equal(context.hasOwnCelebration, true);
});

test('une date impossible ou mal formée reste incertaine', () => {
  assert.equal(isValidLiturgicalDate('2026-02-30'), false);
  assert.equal(getLiturgicalContext('2026-02-30').uncertain, true);
  assert.equal(getLiturgicalContext('pas-une-date').uncertain, true);
});

test('le moteur applique uniquement les règles publiées et distingue les trois statuts', () => {
  const context = getLiturgicalContext('2026-12-06');
  const rules = [
    { id: 'unpublished', published: 0, nature: 'official', status: 'incompatible', scope: 'season:advent', category_id: 'communion', reason: 'Brouillon' },
    { id: 'discouraged', published: 1, nature: 'official', status: 'discouraged', scope: 'season:advent', category_id: 'communion', reason: 'Motif de test' },
    { id: 'song-incompatible', published: 1, nature: 'local', pastoral_validated: 1, status: 'incompatible', scope: 'season:advent', song_id: 'song-1', reason: 'Motif chant' },
    { id: 'recommended', published: 1, nature: 'local', pastoral_validated: 1, status: 'recommended', scope: 'season:advent', category_id: 'sanctus', reason: 'Suggestion' }
  ];

  const category = evaluateSelection(context, rules, { categoryId: 'communion' });
  assert.equal(category.status, 'discouraged');
  assert.equal(category.incompatible, false);
  assert.equal(category.reason, 'Motif de test');

  const song = evaluateSelection(context, rules, { categoryId: 'communion', songId: 'song-1' });
  assert.equal(song.status, 'incompatible');
  assert.equal(song.incompatible, true);

  const recommended = evaluateSelection(context, rules, { categoryId: 'sanctus' });
  assert.equal(recommended.status, 'recommended');
});

test('une règle propre à une célébration remplace la règle saisonnière', () => {
  const context = getLiturgicalContext('2026-12-06', {
    id: 'local-event',
    title: 'Fête locale',
    kind: 'exception',
    nature: 'local'
  });
  const rules = [
    { published: 1, status: 'incompatible', scope: 'season:advent', category_id: 'gloria', reason: 'Règle générale Avent' },
    { published: 1, status: 'recommended', scope: 'all', celebration_id: 'local-event', category_id: 'gloria', reason: 'Règle de la fête' }
  ];
  const decision = evaluateSelection(context, rules, { categoryId: 'gloria' });
  assert.equal(decision.status, 'recommended');
  assert.equal(decision.reason, 'Règle de la fête');
});

test('les contenus centraux donnent les fêtes et catégories omises attendues', () => {
  assert.deepEqual(getLiturgicalContext('2026-12-06').omittedCategories, ['gloria']);
  assert.deepEqual(getLiturgicalContext('2026-12-25').omittedCategories, []);
  assert.deepEqual(getLiturgicalContext('2026-03-08').omittedCategories, ['gloria', 'alleluia']);
  assert.deepEqual(getLiturgicalContext('2026-04-02').omittedCategories, []);
  assert.deepEqual(getLiturgicalContext('2026-04-03').omittedCategories, ['gloria', 'alleluia']);
  assert.match(getLiturgicalContext('2026-08-15').description, /Marie/);
  assert.match(getLiturgicalContext('2026-11-01').description, /Toussaint|saints/);
  assert.match(getLiturgicalContext('2026-05-14').description, /Ascension|montée/);
  assert.match(getLiturgicalContext('2026-05-24').description, /Esprit Saint/);
});

test('la règle incompatible prévaut sur les règles déconseillée et recommandée', () => {
  const context = getLiturgicalContext('2026-12-06');
  const rules = [
    { published: 1, status: 'recommended', scope: 'all', category_id: 'communion', reason: 'Conseil' },
    { published: 1, status: 'discouraged', scope: 'season:advent', category_id: 'communion', reason: 'Déconseillé' },
    { published: 1, status: 'incompatible', scope: 'season:advent', category_id: 'communion', reason: 'Incompatible' }
  ];
  const decision = evaluateSelection(context, rules, { categoryId: 'communion' });
  assert.equal(decision.status, 'incompatible');
  assert.equal(decision.reason, 'Incompatible');
});
