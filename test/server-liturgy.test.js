import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import unzipper from 'unzipper';

test('les règles et célébrations publiées sont appliquées par les routes et enregistrées', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-http-test-'));
  const previousDataDir = process.env.DATA_DIR;
  const previous = { ...process.env };
  let server;
  let testPdfFilename;

  try {
    process.env.DATA_DIR = dataDir;
    process.env.ADMIN_PASSWORD = 'integration-test-password';
    process.env.SITE_PASSWORD = 'site-test-password';
    process.env.NODE_ENV = 'test';
    process.env.STORAGE_DIR = path.join(dataDir, 'storage');
    process.env.BACKUP_DIR = path.join(dataDir, 'backups');
    const { app } = await import('../server.js');
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    const base = `http://127.0.0.1:${address.port}`;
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
    const readSongData = await readSong.json();
    assert.equal(readSongData.audio_url, song.audio_url);
    assert.ok(Object.hasOwn(readSongData, 'liturgical_tags'));
    assert.match(readSong.headers.get('content-security-policy'), /media-src 'self' http: https:/);
    const readPdf = await request(`/api/songs/${song.id}/pdf`);
    assert.equal(readPdf.status, 200);
    assert.match(readPdf.headers.get('content-type'), /application\/pdf/);
    assert.equal(readPdf.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.match(readPdf.headers.get('content-security-policy'), /frame-ancestors 'self'/);
    assert.match(Buffer.from(await readPdf.arrayBuffer()).toString('ascii'), /%PDF-/);
    assert.equal((await fetch(`${base}/api/songs/${song.id}/pdf`)).status, 401);
    const badReplacement = new FormData();
    badReplacement.set('pdf', new Blob(['pas un PDF'], { type: 'application/pdf' }), 'fixture.pdf');
    assert.equal((await request(`/api/songs/${song.id}`, { method: 'PATCH', body: badReplacement })).status, 400);
    const oldPdf = await request(`/api/songs/${song.id}/pdf`);
    assert.match(Buffer.from(await oldPdf.arrayBuffer()).toString('ascii'), /fixture/);
    const newPdf = new FormData();
    newPdf.set('pdf', new Blob(['%PDF-1.4\nremplacement\n%%EOF\n'], { type: 'application/pdf' }), 'nouvelle.pdf');
    assert.equal((await request(`/api/songs/${song.id}`, { method: 'PATCH', body: newPdf })).status, 200);
    const replaced = await request(`/api/songs/${song.id}/pdf`);
    assert.match(Buffer.from(await replaced.arrayBuffer()).toString('ascii'), /remplacement/);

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

    const missingTitle = await request('/api/songs', {
      method: 'POST',
      headers: { cookie },
      body: (() => { const form = new FormData(); form.set('category_id', 'chant-entree'); form.set('pdf', new Blob(['%PDF-1.4\nfixture\n%%EOF\n'], { type: 'application/pdf' }), 'partition.pdf'); return form; })()
    });
    assert.equal(missingTitle.status, 400);
    assert.match((await missingTitle.json()).error, /titre/);

    const missingCategory = await request('/api/songs', {
      method: 'POST',
      headers: { cookie },
      body: (() => { const form = new FormData(); form.set('title', 'Chant sans catégorie'); form.set('pdf', new Blob(['%PDF-1.4\nfixture\n%%EOF\n'], { type: 'application/pdf' }), 'partition.pdf'); return form; })()
    });
    assert.equal(missingCategory.status, 400);
    assert.match((await missingCategory.json()).error, /catégorie/);

    const missingPdf = await request('/api/songs', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ title: 'Chant sans PDF', category_id: 'chant-entree' })
    });
    assert.equal(missingPdf.status, 400);
    assert.match((await missingPdf.json()).error, /PDF/);

    const notPdf = new FormData();
    notPdf.set('title', 'Fichier non PDF');
    notPdf.set('category_id', 'chant-entree');
    notPdf.set('pdf', new Blob(['not a pdf'], { type: 'text/plain' }), 'partition.txt');
    const invalidPdf = await request('/api/songs', { method:'POST', headers:{cookie}, body:notPdf });
    assert.equal(invalidPdf.status, 400);

    const createRule = await request('/api/rules', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({
        title: 'Règle HTTP de test',
        nature: 'local',
        status: 'incompatible',
        scope: 'season:advent',
        reason: 'Incompatibilité de test',
        category_id: 'communion'
      })
    });
    assert.equal(createRule.status, 201);
    const rule = await createRule.json();
    assert.equal(rule.published, 0);

    let evaluation = await request('/api/liturgy/selection?date=2026-12-06');
    let payload = await evaluation.json();
    let communion = payload.categories.find(category => category.id === 'communion');
    assert.equal(communion.decision.incompatible, false);

    const publishUnvalidatedRule = await request(`/api/rules/${rule.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ published: true })
    });
    assert.equal(publishUnvalidatedRule.status, 400);
    const publishRule = await request(`/api/rules/${rule.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ published: true, pastoral_validated: true })
    });
    assert.equal(publishRule.status, 200);
    evaluation = await request('/api/liturgy/selection?date=2026-12-06');
    payload = await evaluation.json();
    communion = payload.categories.find(category => category.id === 'communion');
    assert.equal(communion.decision.status, 'incompatible');

    const { db } = await import('../src/database.js');
    const insert = db.prepare(`
      INSERT INTO songs (id,title,category_id,pdf_filename,lyrics,liturgical_tags,usage_count,created_at,updated_at)
      VALUES (?,?,'offertoire','',?,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
    `);
    insert.run('advent-2', 'Zèbre', null, '["advent"]', 0);
    insert.run('ordinary-2', 'Nuage', null, '["ordinary"]', 500);
    insert.run('discouraged-2', 'Aube', 'Gloire à Dieu', '["advent"]', 900);
    insert.run('advent-1', 'Étoile', null, '["advent"]', 1);
    insert.run('ordinary-1', 'Arbre', null, '[]', 3);
    const sorted = await (await request('/api/liturgy/selection?date=2026-12-06')).json();
    const offering = sorted.categories.find(category => category.id === 'offertoire');
    assert.deepEqual(offering.songs.map(chosen => chosen.title), ['Étoile', 'Zèbre', 'Arbre', 'Nuage', 'Aube']);
    assert.equal(offering.songs.at(-1).decision.lyricsWarning, 'Déconseillé car contient « Gloire à Dieu »');
    assert.equal(offering.songs.at(-1).decision.incompatible, false);

    const invalidPreparation = await request('/api/preparations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mass_date: '2026-12-06',
        selection: [{ song_id: 'unknown-song', category_id: 'gloria' }]
      })
    });
    assert.equal(invalidPreparation.status, 422);

    const preparationResponse = await request('/api/preparations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mass_date: '2026-12-06',
        selection: []
      })
    });
    assert.equal(preparationResponse.status, 201);
    const preparation = await preparationResponse.json();
    assert.equal(preparation.celebration_id, null);

    const readPreparation = await request(`/api/preparations/${preparation.id}`);
    assert.equal((await readPreparation.json()).celebration_id, null);

    const updatePreparation = await request(`/api/preparations/${preparation.id}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Préparation enregistrée et modifiée',
        mass_date: '2026-12-06',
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
    const frenchDatePreparation = await request('/api/preparations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Messe du 13 décembre 2027', mass_date: '2027-12-13', selection: [] })
    });
    assert.equal(frenchDatePreparation.status, 201);
    const frenchDateRow = await frenchDatePreparation.json();
    const exportPreparation = await request(`/api/preparations/${frenchDateRow.id}/export`, { method: 'POST' });
    assert.equal(exportPreparation.status, 200);
    assert.match(exportPreparation.headers.get('content-disposition'), /Messe 13\.12\.2027\.zip/);
    const exportBuffer = Buffer.from(await exportPreparation.arrayBuffer());
    assert.equal(exportBuffer.subarray(0, 2).toString('ascii'), 'PK');
    const zip = await unzipper.Open.buffer(exportBuffer);
    const names = zip.files.map(file => file.path);
    assert.ok(names.includes('Paroles.docx'));
    assert.ok(!names.includes('Paroles.txt'));
    for (const [title, filename] of [
      ['Messe du 15 février 2027 LJ', 'Messe 15.02.2027 LJ.zip'],
      ['Chantez Noël 2027', 'Chantez Noël 2027.zip'],
      ['Église et chœur', 'Église et chœur.zip']
    ]) {
      const create = await request('/api/preparations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title, mass_date: '2027-02-15', selection: [] })
      });
      assert.equal(create.status, 201);
      const { id } = await create.json();
      const response = await request(`/api/preparations/${id}/export`, { method: 'POST' });
      assert.equal(response.status, 200);
      const header = response.headers.get('content-disposition');
      const encoded = header.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      assert.equal(encoded ? decodeURIComponent(encoded) : header.match(/filename="([^"]+)"/)?.[1], filename);
      await response.arrayBuffer();
    }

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
    for (const key of ['ADMIN_PASSWORD', 'SITE_PASSWORD', 'NODE_ENV', 'STORAGE_DIR', 'BACKUP_DIR']) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
    if (testPdfFilename) {
      const storageDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'storage');
      fs.rmSync(path.join(storageDirectory, testPdfFilename), { force: true });
    }
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
