import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.AUTHORIZED_LYRICS_PROVIDERS = '';
process.env.YOUTUBE_API_KEY = '';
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
    assert.equal(first.proposal.author, 'Auteur du catalogue');
    assert.equal(first.proposal.lyrics, 'Premier couplet\nSeconde ligne\n\nRefrain');
    assert.equal(first.proposal.lyricsSourceUrl, 'https://chantsdemesse.fr/chants/catalogue-test');
    assert.deepEqual(await system.searchReference(title, 'Auteur du catalogue'), first);
    assert.equal(requests, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('combine les crédits de l’éditeur, les paroles autorisées et le premier résultat YouTube', async () => {
  const title = 'Chant vérifié';
  const originalFetch = globalThis.fetch;
  process.env.YOUTUBE_API_KEY = 'test-key';
  process.env.AUTHORIZED_LYRICS_PROVIDERS = 'chantons-en-eglise';
  let textRequests = 0;
  let receivedQuery;
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    if (url.hostname === 'www.googleapis.com') {
      receivedQuery = url.searchParams.get('q');
      assert.equal(url.searchParams.get('maxResults'), '1');
      assert.equal(url.searchParams.get('order'), 'relevance');
      return Response.json({ items: [
        { id: { videoId: '0123456789A' }, snippet: { title: 'Premier résultat', channelTitle: 'Chaîne' } },
        { id: { videoId: 'ABCDEFGHIJK' }, snippet: { title: 'Deuxième résultat' } }
      ] });
    }
    if (url.pathname === '/catalogue/recherche' && options.method !== 'POST') {
      return new Response('<input name="_token" type="hidden" value="test-token">', {
        headers: { 'set-cookie': 'session=example; Path=/; HttpOnly' }
      });
    }
    if (url.pathname === '/catalogue/recherche') {
      assert.equal(options.body.get('catalogue_search[titre]'), title);
      assert.equal(options.body.get('_token'), 'test-token');
      assert.equal(options.headers.Cookie, 'session=example');
      return new Response(`<div class="flex-grow-1 pe-2 nocolor"><div><div>${title}
        <div class="small d-inline">(Test)</div></div></div></div>
        <button data-bs-target="#detail-1234">Voir</button>`);
    }
    if (url.pathname === '/chant/1234') {
      return new Response(`<h1>${title}</h1><div>Auteur : Auteur vérifié</div>
        <button data-bs-modal-href="/voir-texte/1234">Voir les paroles</button>`);
    }
    assert.equal(url.pathname, '/voir-texte/1234');
    textRequests++;
    return new Response('<div class="modal-body"><div>Crédits</div><p class="py-4">Première ligne<br>Seconde ligne</p></div>');
  };
  try {
    const system = new LyricsSystem();
    system.loadChantsDeMesse = async () => [];
    const result = await system.searchReference(title);
    assert.deepEqual(result.proposal, {
      author: 'Auteur vérifié',
      authorSource: 'Chantons en Église',
      authorSourceUrl: 'https://www.chantonseneglise.fr/chant/1234',
      lyrics: 'Première ligne\nSeconde ligne',
      lyricsSource: 'Chantons en Église',
      lyricsSourceUrl: 'https://www.chantonseneglise.fr/voir-texte/1234',
      video: { url: 'https://www.youtube.com/watch?v=0123456789A', title: 'Premier résultat', channel: 'Chaîne', source: 'youtube-search' }
    });
    assert.equal(receivedQuery, 'Chant vérifié Auteur vérifié');
    assert.equal(textRequests, 1);

    process.env.AUTHORIZED_LYRICS_PROVIDERS = '';
    const metadataOnly = await system.searchReference(title);
    assert.equal(metadataOnly.proposal.author, 'Auteur vérifié');
    assert.equal(metadataOnly.proposal.lyrics, '');
    assert.equal(textRequests, 1);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.YOUTUBE_API_KEY = '';
    process.env.AUTHORIZED_LYRICS_PROVIDERS = '';
  }
});

test('retrouve la fiche en cours sans reprendre une autre version et garde sa vidéo sans clé', async () => {
  const title = 'Chant de la bibliothèque';
  const id = createSong({ title, author: 'P. Auteur', lyrics: 'Texte déjà enregistré' });
  createSong({ title, author: 'Autre nom', lyrics: 'Autre version' });
  db.prepare('UPDATE songs SET youtube_url=? WHERE id=?').run('https://youtu.be/0123456789A', id);
  const system = new LyricsSystem();
  system.loadChantsDeMesse = async () => [];
  system.searchPublisher = async () => [{ title: 'Chant semblable', author: 'Homonyme', lyrics: 'Autre chant' }];
  const { proposal, youtubeSearchUrl, versionConflict } = await system.searchReference(title, 'P. Auteur', '', id);
  assert.equal(proposal.author, 'P. Auteur');
  assert.equal(proposal.lyrics, 'Texte déjà enregistré');
  assert.equal(proposal.video.source, 'library');
  assert.equal(versionConflict, false);
  assert.equal(new URL(youtubeSearchUrl).searchParams.get('search_query'), title + ' P. Auteur');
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
