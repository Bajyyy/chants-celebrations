import test from 'node:test';
import assert from 'node:assert/strict';
import { gloriaRuleNotice, summarizeIncompatibilities } from '../public/liturgical-notices.js';

const seasonRule = season => ({
  status: 'incompatible',
  scope: `season:${season}`
});

test('regroupe les incompatibilités par catégorie sans exposer de titres de chants', () => {
  const categories = [
    {
      id: 'gloria',
      name: 'Gloria',
      decision: { incompatible: true, status: 'incompatible', rules: [seasonRule('advent')] },
      songs: [{ title: 'Titre confidentiel', decision: { incompatible: true } }]
    },
    {
      id: 'alleluia',
      name: 'Alléluia',
      decision: { incompatible: false },
      songs: [
        { title: 'Chant exclu A', decision: { incompatible: true, status: 'incompatible', rules: [seasonRule('advent')] } },
        { title: 'Chant exclu B', decision: { incompatible: true, status: 'incompatible', rules: [seasonRule('advent')] } }
      ]
    },
    {
      id: 'communion',
      name: 'Communion',
      decision: { incompatible: false },
      songs: [{ title: 'Chant autorisé', decision: { incompatible: false } }]
    }
  ];

  const notices = summarizeIncompatibilities(categories, { season: 'advent' });
  assert.deepEqual(notices.map(item => item.message), [
    'Gloria écarté pendant l’Avent.',
    'Alléluia : certains chants écartés pendant l’Avent.'
  ]);
  assert.equal(notices.length, 2);
  assert.equal(notices.some(item => item.message.includes('Chant exclu')), false);
});

test('le contexte du message suit la saison réellement associée à la règle', () => {
  const categories = [{
    id: 'gloria',
    name: 'Gloria',
    decision: { incompatible: true, status: 'incompatible', rules: [seasonRule('lent')] },
    songs: []
  }];
  const [notice] = summarizeIncompatibilities(categories, { season: 'lent' });
  assert.equal(notice.message, 'Gloria écarté pendant le Carême.');
  assert.doesNotMatch(notice.message, /Avent/);
});

test('les célébrations propres et les règles de portée générale ne reçoivent pas une saison inventée', () => {
  const categories = [{
    id: 'gloria',
    name: 'Gloria',
    decision: {
      incompatible: true,
      status: 'incompatible',
      rules: [{ status: 'incompatible', scope: 'celebration:samedi-saint' }]
    },
    songs: []
  }];
  const [notice] = summarizeIncompatibilities(categories, {
    season: 'triduum',
    summary: 'Veillée pascale',
    hasOwnCelebration: true
  });
  assert.equal(notice.message, 'Gloria écarté pour la célébration « Veillée pascale ».');

  categories[0].decision.rules = [{ status: 'incompatible', scope: 'all' }];
  const [generalNotice] = summarizeIncompatibilities(categories, { season: 'lent' });
  assert.equal(generalNotice.message, 'Gloria écarté dans ce contexte.');
});

test('le menu Gloria garde une note courte et ne répète pas la formulation supprimée', () => {
  const category = {
    id: 'gloria',
    decision: {
      status: 'discouraged',
      rules: [{
        status: 'discouraged',
        scope: 'season:advent',
        reason: 'Les solennités, fêtes et célébrations ayant leurs propres rubriques sont évaluées séparément.'
      }]
    }
  };
  assert.equal(
    gloriaRuleNotice(category, { season: 'advent' }),
    'Gloria déconseillé pendant l’Avent. Le choix reste possible.'
  );
  category.decision.status = 'incompatible';
  assert.equal(gloriaRuleNotice(category, { season: 'advent' }), '');
});
