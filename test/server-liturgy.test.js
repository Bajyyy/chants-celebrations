import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

test('les règles et célébrations publiées sont appliquées par les routes et enregistrées', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-http-test-'));
  const previousDataDir = process.env.DATA_DIR;
  const previousAdminPassword = process.env.ADMIN_PASSWORD;
  let server;
  let testPdfFilename;

  try {
    process.env.DATA_DIR = dataDir;
    process.env.ADMIN_PASSWORD = 'integration-test-password';
    const { app } = await import('../server.js');
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    const base = `http://127.0.0.1:${address.port}`;
    const request = (url, options = {}) => fetch(`${base}${url}`, options);
    const login = await request('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: process.env.ADMIN_PASSWORD })
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(cookie);

    const songForm = new FormData();
    songForm.set('title', 'Chant avec lien audio externe');
    songForm.set('category_id', 'chant-entree');
    songForm.set('audio_url', 'https://www.chantonseneglise.fr/chant/example');
    songForm.set('pdf', new Blob(['%PDF-1.4\nfixture\n%%EOF\n'], { type: 'application/pdf' }), 'partition.pdf');
    const createSong = await request('/api/songs', {
      method: 'POST',
      headers: { cookie },
      body: songForm
    });
    assert.equal(createSong.status, 201);
    const song = await createSong.json();
    testPdfFilename = song.pdf_filename;
    assert.equal(song.audio_url, 'https://www.chantonseneglise.fr/chant/example');
    assert.equal(song.youtube_url, null);

    const searchSongs = await request('/api/songs?q=audio+externe');
    assert.equal(searchSongs.status, 200);
    assert.ok((await searchSongs.json()).some(item => item.id === song.id));
    const readSong = await request(`/api/songs/${song.id}`);
    assert.equal((await readSong.json()).audio_url, song.audio_url);
    const readPdf = await request(`/api/songs/${song.id}/pdf`);
    assert.equal(readPdf.status, 200);
    assert.match(readPdf.headers.get('content-type'), /application\/pdf/);
    assert.equal(readPdf.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.match(readPdf.headers.get('content-security-policy'), /frame-ancestors 'self'/);
    assert.match(Buffer.from(await readPdf.arrayBuffer()).toString('ascii'), /%PDF-/);

    const invalidAudioSong = await request('/api/songs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        title: 'Lien non autorisé',
        category_id: 'chant-entree',
        audio_url: 'ftp://example.com/audio'
      })
    });
    assert.equal(invalidAudioSong.status, 400);

    const createRule = await request('/api/rules', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        title: 'Règle HTTP de test',
        nature: 'local',
        status: 'incompatible',
        scope: 'season:advent',
        reason: 'Incompatibilité de test',
        category_id: 'gloria'
      })
    });
    assert.equal(createRule.status, 201);
    const rule = await createRule.json();
    assert.equal(rule.published, 0);

    let evaluation = await request('/api/liturgy/selection?date=2026-12-06');
    let payload = await evaluation.json();
    let gloria = payload.categories.find(category => category.id === 'gloria');
    assert.equal(gloria.decision.incompatible, false);

    const publishRule = await request(`/api/rules/${rule.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ published: true })
    });
    assert.equal(publishRule.status, 200);
    evaluation = await request('/api/liturgy/selection?date=2026-12-06');
    payload = await evaluation.json();
    gloria = payload.categories.find(category => category.id === 'gloria');
    assert.equal(gloria.decision.status, 'incompatible');

    const invalidPreparation = await request('/api/preparations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mass_date: '2026-12-06',
        selection: [{ song_id: 'unknown-song', category_id: 'gloria' }]
      })
    });
    assert.equal(invalidPreparation.status, 422);

    const createCelebration = await request('/api/celebrations', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        celebration_date: '2026-12-06',
        title: 'Célébration locale de test',
        kind: 'exception',
        nature: 'local'
      })
    });
    assert.equal(createCelebration.status, 201);
    const celebration = await createCelebration.json();

    let celebrations = await request('/api/celebrations?date=2026-12-06');
    assert.deepEqual(await celebrations.json(), []);
    const publishCelebration = await request(`/api/celebrations/${celebration.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ published: true })
    });
    assert.equal(publishCelebration.status, 200);

    evaluation = await request(`/api/liturgy/selection?date=2026-12-06&celebration_id=${celebration.id}`);
    payload = await evaluation.json();
    assert.equal(payload.context.summary, 'Célébration locale de test');
    assert.equal(payload.context.uncertain, false);

    const preparationResponse = await request('/api/preparations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mass_date: '2026-12-06',
        celebration_id: celebration.id,
        selection: []
      })
    });
    assert.equal(preparationResponse.status, 201);
    const preparation = await preparationResponse.json();
    assert.equal(preparation.celebration_id, celebration.id);

    const readPreparation = await request(`/api/preparations/${preparation.id}`);
    assert.equal((await readPreparation.json()).celebration_id, celebration.id);

    const updatePreparation = await request(`/api/preparations/${preparation.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Préparation enregistrée et modifiée',
        mass_date: '2026-12-06',
        celebration_id: celebration.id,
        selection: [],
        revision: 1
      })
    });
    assert.equal(updatePreparation.status, 200);
    const updated = await updatePreparation.json();
    assert.equal(updated.title, 'Préparation enregistrée et modifiée');
    assert.equal(updated.revision, 2);

    const staleUpdate = await request(`/api/preparations/${preparation.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ revision: 1 })
    });
    assert.equal(staleUpdate.status, 409);

    const sharePreparation = await request(`/api/preparations/${preparation.id}`);
    assert.equal((await sharePreparation.json()).id, preparation.id);
    const exportPreparation = await request(`/api/preparations/${preparation.id}/export`, { method: 'POST' });
    assert.equal(exportPreparation.status, 200);
    assert.equal(Buffer.from(await exportPreparation.arrayBuffer()).subarray(0, 2).toString('ascii'), 'PK');

    const deletePreparation = await request(`/api/preparations/${preparation.id}`, { method: 'DELETE' });
    assert.equal(deletePreparation.status, 200);
    assert.equal((await request(`/api/preparations/${preparation.id}`)).status, 404);
  } finally {
    if (server) {
      server.close();
      await once(server, 'close');
    }
    if (previousDataDir === undefined) delete process.env.DATA_DIR;
    else process.env.DATA_DIR = previousDataDir;
    if (previousAdminPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previousAdminPassword;
    if (testPdfFilename) {
      const storageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'storage');
      fs.rmSync(path.join(storageDirectory, testPdfFilename), { force: true });
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
