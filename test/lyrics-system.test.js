import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.AUTHORIZED_LYRICS_PROVIDERS = '';
const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-lyrics-test-'));
process.env.DATA_DIR = dataDirectory;
process.env.NODE_ENV = 'test';

const { createDatabase, db } = await import('../src/database.js');
await createDatabase();
const { LyricsSystem, scoreLyricsMatch } = await import('../src/lyrics-system.js');

after(() => {
  delete process.env.DATA_DIR;
  delete process.env.NODE_ENV;
  fs.rmSync(dataDirectory, { recursive: true, force: true });
});

function createSong({ title, author = null, lyrics = null, secliReference = null }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO songs (id,title,author,category_id,pdf_filename,lyrics,active,created_at,updated_at,secli_reference)
    VALUES (?,?,?,'chant-entree','test.pdf',?,1,?,?,?)
  `).run(id, title, author, lyrics, now, now, secliReference);
  return id;
}

function createTask(songId) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO lyrics_lookup_tasks (id,song_id,state,attempts,created_at,updated_at)
    VALUES (?,?,'pending',0,?,?)
  `).run(id, songId, now, now);
  return id;
}

function configuredSystem() {
  const system = new LyricsSystem();
  system.loadScrolleur = async () => [];
  system.loadChantsDeMesse = async () => [];
  system.providerStatus = () => [
    { name: 'Scrolleur Chanteur', status: 'configured' },
    { name: 'Chants de Messe', status: 'configured' },
    { name: 'BibleSlide', status: 'configured' }
  ];
  return system;
}

test('normalise accents et variantes; utilise les références SECLI lorsqu’elles correspondent', () => {
  const exact = scoreLyricsMatch(
    { title: 'À l’Agneau (version chorale)', author: 'Jean Exemple' },
    { title: 'A l Agneau', author: 'Jean Exemple' }
  );
  assert.equal(exact.highConfidence, true);

  const secli = scoreLyricsMatch(
    { title: 'Titre différent', secli_reference: 'A 123-1' },
    { title: 'Autre titre', secli: 'A1231' }
  );
  assert.equal(secli.secliExact, true);
  assert.equal(secli.score, 100);
});

test('extrait une référence SECLI d’une fiche source avant de comparer les propositions', async () => {
  const system = configuredSystem();
  system.loadScrolleur = async () => [];
  system.loadChantsDeMesse = async () => [{
    title: 'Titre différent',
    author: 'Auteur',
    url: 'https://lyrics.example.test/chant',
    provider: 'Test'
  }];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(
    '<h1>Titre différent</h1><div data-lyrics><p>Paroles du chant.</p></div><p>Référence SECLI : A 123-1</p>',
    { status: 200 }
  );
  try {
    const result = await system.resolveCandidates({
      id: 'song-secli',
      title: 'Autre titre',
      author: 'Auteur',
      secli_reference: 'A123-1'
    });
    assert.equal(result.candidates[0].secliReference, 'A123-1');
    assert.equal(result.candidates[0].secliExact, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('analyse les champs du catalogue imbriqué et réutilise le cache des recherches abouties', async () => {
  const title = 'Titre du catalogue de test';
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async url => {
    requests++;
    if (new URL(url).pathname === '/chants') {
      return new Response(`<a href="/chants/catalogue-test" class="chant-row group">
        <span class="min-w-0"><span class="block font-serif">${title}</span>
        <span class="block text-muted">Auteur du catalogue</span><span class="chant-excerpt">Extrait</span></span></a>`);
    }
    return new Response(`<h1>${title}</h1><p>Texte éditorial</p>
      <div class="chant-content" data-lyrics><div>Premier couplet<br>Seconde ligne</div><div>Refrain</div></div>`);
  };
  const system = new LyricsSystem();
  system.providerStatus = () => [{ name: 'Chants de Messe', status: 'configured' }];
  try {
    const first = await system.searchReference(title, 'Auteur du catalogue');
    assert.equal(first.status, 'matched');
    assert.equal(first.matches[0].author, 'Auteur du catalogue');
    assert.equal(first.matches[0].lyrics, 'Premier couplet\nSeconde ligne\n\nRefrain');
    assert.equal(first.matches[0].sourceUrl, 'https://chantsdemesse.fr/chants/catalogue-test');
    assert.deepEqual(await system.searchReference(title, 'Auteur du catalogue'), first);
    assert.equal(requests, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('ne classe pas une panne des fournisseurs comme une absence de paroles', async () => {
  const songId = createSong({ title: 'Chant indisponible', author: 'Auteur' });
  const taskId = createTask(songId);
  const system = configuredSystem();
  system.loadScrolleur = async () => { throw new Error('HTTP 503'); };
  system.loadChantsDeMesse = async () => { throw new Error('Timeout'); };

  await system.processTask({ id: taskId, song_id: songId, title: 'Chant indisponible', author: 'Auteur', attempts: 0 });

  const task = db.prepare('SELECT state,result_status,detail FROM lyrics_lookup_tasks WHERE id=?').get(taskId);
  assert.equal(task.state, 'retry');
  assert.equal(task.result_status, 'temporary-error');
  assert.match(task.detail, /HTTP 503/);
  assert.match(task.detail, /Timeout/);
});

test('classe sans résultat comme introuvable lorsque les sources ont répondu', async () => {
  const songId = createSong({ title: 'Aucune correspondance' });
  const taskId = createTask(songId);
  const system = configuredSystem();
  system.providerStatus = () => [
    { name: 'Scrolleur Chanteur', status: 'configured' },
    { name: 'Chants de Messe', status: 'configured' },
    { name: 'BibleSlide', status: 'configured' }
  ];

  await system.processTask({ id: taskId, song_id: songId, title: 'Aucune correspondance', author: null, attempts: 0 });

  assert.equal(db.prepare('SELECT result_status FROM lyrics_lookup_tasks WHERE id=?').get(taskId).result_status, 'not-found');
});

test('signale une source non configurée au lieu de déclarer les paroles introuvables', async () => {
  const songId = createSong({ title: 'Recherche partielle' });
  const taskId = createTask(songId);
  const system = new LyricsSystem();
  system.loadScrolleur = async () => [];
  system.loadChantsDeMesse = async () => [];

  await system.processTask({ id: taskId, song_id: songId, title: 'Recherche partielle', author: null, attempts: 0 });

  const task = db.prepare('SELECT result_status,detail FROM lyrics_lookup_tasks WHERE id=?').get(taskId);
  assert.equal(task.result_status, 'source-unconfigured');
  assert.match(task.detail, /Scrolleur Chanteur/);
});

test('envoie une correspondance incertaine en validation sans remplir la fiche', async () => {
  const songId = createSong({ title: 'Chant connu', author: 'Auteur attendu' });
  const taskId = createTask(songId);
  const system = configuredSystem();
  system.loadScrolleur = async () => [{
    title: 'Chant connu',
    author: 'Autre auteur',
    lyrics: 'Texte candidat',
    url: 'https://lyrics.example.test/chant',
    provider: 'Test'
  }];

  await system.processTask({ id: taskId, song_id: songId, title: 'Chant connu', author: 'Auteur attendu', attempts: 0 });

  const task = db.prepare('SELECT result_status,candidate_json FROM lyrics_lookup_tasks WHERE id=?').get(taskId);
  assert.equal(task.result_status, 'awaiting-review');
  assert.equal(JSON.parse(task.candidate_json)[0].lyrics, 'Texte candidat');
  assert.equal(db.prepare('SELECT lyrics FROM songs WHERE id=?').get(songId).lyrics, null);
});

test('importe une correspondance exacte de titre et auteur, sans écraser des paroles existantes', async () => {
  const songId = createSong({ title: 'Titre précis', author: 'Auteur précis' });
  const taskId = createTask(songId);
  const system = configuredSystem();
  system.loadScrolleur = async () => [{
    title: 'Titre précis',
    author: 'Auteur précis',
    lyrics: 'Paroles vérifiées',
    url: 'https://lyrics.example.test/precis',
    provider: 'Test'
  }];

  await system.processTask({ id: taskId, song_id: songId, title: 'Titre précis', author: 'Auteur précis', attempts: 0 });
  assert.equal(db.prepare('SELECT lyrics FROM songs WHERE id=?').get(songId).lyrics, 'Paroles vérifiées');
  assert.equal(db.prepare('SELECT result_status FROM lyrics_lookup_tasks WHERE id=?').get(taskId).result_status, 'recovered');

  const protectedSongId = createSong({ title: 'Déjà rempli', author: 'Auteur', lyrics: 'Texte original' });
  const protectedTaskId = createTask(protectedSongId);
  system.loadScrolleur = async () => [{
    title: 'Déjà rempli',
    author: 'Auteur',
    lyrics: 'Autre texte',
    url: 'https://lyrics.example.test/autre',
    provider: 'Test'
  }];
  await system.processTask({ id: protectedTaskId, song_id: protectedSongId, title: 'Déjà rempli', author: 'Auteur', lyrics: 'Texte original', attempts: 0 });
  assert.equal(db.prepare('SELECT lyrics FROM songs WHERE id=?').get(protectedSongId).lyrics, 'Texte original');
  assert.equal(db.prepare('SELECT result_status FROM lyrics_lookup_tasks WHERE id=?').get(protectedTaskId).result_status, 'preserved');
});
