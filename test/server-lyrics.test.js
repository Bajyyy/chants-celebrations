import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

test('admin peut valider une proposition et relancer explicitement des recherches sans écraser les paroles', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-lyrics-http-test-'));
  const directories = {
    data: path.join(root, 'data'),
    storage: path.join(root, 'storage'),
    backups: path.join(root, 'backups')
  };
  for (const directory of Object.values(directories)) fs.mkdirSync(directory, { recursive: true });

  const previous = {
    data: process.env.DATA_DIR,
    storage: process.env.STORAGE_DIR,
    backups: process.env.BACKUP_DIR,
    password: process.env.ADMIN_PASSWORD,
    nodeEnv: process.env.NODE_ENV
  };
  process.env.DATA_DIR = directories.data;
  process.env.STORAGE_DIR = directories.storage;
  process.env.BACKUP_DIR = directories.backups;
  process.env.ADMIN_PASSWORD = 'lyrics-integration-test-password';
  process.env.NODE_ENV = 'test';
  process.env.SITE_PASSWORD = 'site-test-password';
  process.env.AUTHORIZED_LYRICS_PROVIDERS = 'chants-de-messe';

  let server;
  try {
    const { app } = await import('../server.js');
    const { db } = await import('../src/database.js');
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    let sessionCookie;
    const request = async (url, options = {}) => {
      const headers = new Headers(options.headers);
      if (sessionCookie && !headers.has('cookie')) headers.set('cookie', sessionCookie);
      const response = await fetch(`${base}${url}`, { ...options, headers });
      const cookie = response.headers.get('set-cookie');
      if (cookie) sessionCookie = cookie.split(';', 1)[0];
      return response;
    };
    assert.equal((await request('/api/songs')).status, 401);
    assert.equal((await request('/api/site/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: process.env.SITE_PASSWORD })
    })).status, 200);
    assert.equal((await request('/api/admin/songs')).status, 401);
    const login = await request('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD })
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(cookie);

    async function addSong(title, lyrics = '') {
      const form = new FormData();
      form.set('title', title);
      form.set('category_id', 'chant-entree');
      form.set('secli_reference', 'A 123-1');
      if (lyrics) form.set('lyrics', lyrics);
      form.set('pdf', new Blob(['%PDF-1.4\nfixture\n%%EOF\n'], { type: 'application/pdf' }), 'fixture.pdf');
      const response = await request('/api/songs', { method: 'POST', headers: { cookie }, body: form });
      assert.equal(response.status, 201);
      return response.json();
    }

    const song = await addSong('Chant à valider');
    assert.equal(song.secli_reference, 'A 123-1');
    const now = new Date().toISOString();
    const candidate = {
      provider: 'Chants de Messe',
      title: 'Chant à valider',
      author: 'Auteur',
      url: 'https://chantsdemesse.fr/chants/fiche-test',
      lyrics: 'Refrain\nTexte vérifié',
      score: 80,
      reason: 'Titre exact; auteur à confirmer',
      highConfidence: false
    };
    db.prepare(`
      INSERT INTO lyrics_lookup_tasks (id,song_id,state,result_status,candidate_json,created_at,updated_at)
      VALUES ('lyrics-test',?,'done','awaiting-review',?,?,?)
    `).run(song.id, JSON.stringify([candidate]), now, now);

    const proposalsResponse = await request('/api/admin/lyrics/proposals', { headers: { cookie } });
    assert.equal(proposalsResponse.status, 200);
    const proposals = await proposalsResponse.json();
    const proposal = proposals.find(item => item.song_id === song.id);
    assert.ok(proposal);
    const accepted = await request(`/api/admin/lyrics/proposals/${proposal.task_id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ candidate_index: 0 })
    });
    assert.equal(accepted.status, 200);
    const savedSong = await (await request(`/api/songs/${song.id}`)).json();
    assert.equal(savedSong.lyrics, candidate.lyrics);
    assert.equal(savedSong.lyrics_origin, 'reviewed');
    assert.equal(savedSong.lyrics_source_url, candidate.url);
    const staleDraft = new FormData();
    staleDraft.set('lyrics', 'Autre texte proposé');
    staleDraft.set('lyrics_source_url', candidate.url);
    staleDraft.set('lyrics_from_search', 'true');
    assert.equal((await request(`/api/songs/${song.id}`, { method: 'PATCH', body: staleDraft })).status, 409);

    const changeSource = new FormData();
    changeSource.set('lyrics_source_url', 'https://chantsdemesse.fr/chants/fiche-corrigee');
    const changedSource = await request(`/api/songs/${song.id}`, { method: 'PATCH', body: changeSource });
    assert.equal(changedSource.status, 200);
    const updatedSong = await changedSource.json();
    assert.equal(updatedSong.lyrics, candidate.lyrics);
    assert.equal(updatedSong.lyrics_source_url, 'https://chantsdemesse.fr/chants/fiche-corrigee');

    changeSource.set('lyrics_source_url', 'ftp://example.org/paroles');
    assert.equal((await request(`/api/songs/${song.id}`, { method: 'PATCH', body: changeSource })).status, 400);

    db.prepare(`
      UPDATE lyrics_lookup_tasks
      SET state='done', result_status='awaiting-review', candidate_json=?, updated_at=?
      WHERE song_id=?
    `).run(JSON.stringify([candidate]), new Date().toISOString(), song.id);
    const protectedAccept = await request(`/api/admin/lyrics/proposals/${proposal.task_id}/accept`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ candidate_index: 0 })
    });
    assert.equal(protectedAccept.status, 409);
    assert.equal((await (await request(`/api/songs/${song.id}`)).json()).lyrics, candidate.lyrics);

    const retrySong = await addSong('Chant à retester');
    db.prepare(`
      INSERT INTO lyrics_lookup_tasks (id,song_id,state,result_status,created_at,updated_at)
      VALUES ('lyrics-retry-test',?,'done','needs-recheck',?,?)
    `).run(retrySong.id, now, now);
    const unconfirmed = await request('/api/admin/lyrics/retry', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ result_status: 'needs-recheck' })
    });
    assert.equal(unconfirmed.status, 400);
    const retried = await request('/api/admin/lyrics/retry', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ result_status: 'needs-recheck', confirmed: true })
    });
    assert.equal(retried.status, 200);
    assert.equal((await retried.json()).queued, 1);
    assert.equal(db.prepare('SELECT state FROM lyrics_lookup_tasks WHERE song_id=?').get(retrySong.id).state, 'pending');

    const status = await (await request('/api/admin/lyrics/status', { headers: { cookie } })).json();
    assert.equal(status.providers.find(provider => provider.name === 'Scrolleur Chanteur').status, 'unconfigured');
  } finally {
    if (server) {
      server.close();
      await once(server, 'close');
    }
    for (const [key, value] of Object.entries(previous)) {
      const envKey = { data: 'DATA_DIR', storage: 'STORAGE_DIR', backups: 'BACKUP_DIR', password: 'ADMIN_PASSWORD', nodeEnv: 'NODE_ENV' }[key];
      if (value === undefined) delete process.env[envKey];
      else process.env[envKey] = value;
    }
    fs.rmSync(root, { recursive: true, force: true });
  }
});
