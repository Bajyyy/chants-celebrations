import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import unzipper from 'unzipper';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function unusedPort() {
  const listener = net.createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close(error => error ? reject(error) : resolve()));
  return port;
}

function launchServer(port, directories) {
  return spawn(process.execPath, ['server.js'], {
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      DATA_DIR: directories.data,
      STORAGE_DIR: directories.storage,
      BACKUP_DIR: directories.backups,
      SESSION_SECRET: 'session-persistence-test-secret-0123456789',
      ADMIN_PASSWORD: 'integration-test-password'
    },
    stdio: ['ignore', 'ignore', 'pipe']
  });
}

async function waitForServer(child, url) {
  let errors = '';
  child.stderr.setEncoding('utf8').on('data', chunk => { errors += chunk; });
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw new Error(`Le serveur a quitté au démarrage : ${errors}`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  child.kill();
  throw new Error(`Le serveur n’a pas répondu dans le délai prévu : ${errors}`);
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  child.kill();
  await once(child, 'exit');
}

test('le démarrage, l’authentification, les fichiers et les sessions persistent au redémarrage', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-persistence-test-'));
  const directories = {
    data: path.join(root, 'data'),
    storage: path.join(root, 'storage'),
    backups: path.join(root, 'backups')
  };
  for (const directory of Object.values(directories)) fs.mkdirSync(directory, { recursive: true });

  const port = await unusedPort();
  const base = `http://127.0.0.1:${port}`;
  let child;
  try {
    child = launchServer(port, directories);
    await waitForServer(child, `${base}/api/health`);

    const request = (url, options = {}) => fetch(`${base}${url}`, options);
    assert.equal((await request('/api/admin/songs')).status, 401);
    const forgedOrigin = await request('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://attacker.example.org' },
      body: JSON.stringify({ password: 'integration-test-password' })
    });
    assert.equal(forgedOrigin.status, 403);
    const login = await request('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'integration-test-password' })
    });
    assert.equal(login.status, 200);
    const cookie = login.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(cookie);

    const form = new FormData();
    form.set('title', 'Persistance café');
    form.set('category_id', 'chant-entree');
    form.set('audio_url', 'https://audio.example.org/chant');
    form.set('lyrics', 'Refrain:\nLouez le Seigneur\n\nCouplet 1:\nLe premier couplet\n\nCouplet 2:\nLe deuxième couplet');
    form.set('pdf', new Blob(['%PDF-1.4\nfixture\n%%EOF\n'], { type: 'application/pdf' }), 'fixture.pdf');
    const createdSongResponse = await request('/api/songs', {
      method: 'POST',
      headers: { cookie },
      body: form
    });
    assert.equal(createdSongResponse.status, 201);
    const song = await createdSongResponse.json();
    assert.ok((await (await request('/api/songs?q=cafe')).json()).some(item => item.id === song.id));
    assert.equal((await request(`/api/songs/${song.id}`)).status, 200);
    assert.equal((await request(`/api/songs/${song.id}/pdf`)).status, 200);

    const preparationResponse = await request('/api/preparations', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Préparation persistante',
        mass_date: '2026-12-06',
        selection: [{ song_id: song.id, category_id: 'chant-entree', title: song.title }]
      })
    });
    assert.equal(preparationResponse.status, 201);
    const preparation = await preparationResponse.json();
    assert.equal((await request(`/api/preparations/${preparation.id}`)).status, 200);

    await stopServer(child);
    child = launchServer(port, directories);
    await waitForServer(child, `${base}/api/health`);
    const afterRestart = (url, options = {}) => request(url, options);
    const session = await afterRestart('/api/admin/session', { headers: { cookie } });
    assert.equal((await session.json()).authenticated, true);
    const reopened = await afterRestart(`/api/preparations/${preparation.id}`);
    assert.equal((await reopened.json()).title, 'Préparation persistante');

    const exported = await afterRestart(`/api/preparations/${preparation.id}/export`, { method: 'POST' });
    assert.equal(exported.status, 200);
    const exportBuffer = Buffer.from(await exported.arrayBuffer());
    assert.equal(exportBuffer.subarray(0, 2).toString('ascii'), 'PK');
    const exportArchive = await unzipper.Open.buffer(exportBuffer);
    const lyricsFile = exportArchive.files.find(file => file.path === 'Paroles.docx');
    assert.ok(lyricsFile);
    const docxArchive = await unzipper.Open.buffer(await lyricsFile.buffer());
    const documentFile = docxArchive.files.find(file => file.path === 'word/document.xml');
    assert.ok(documentFile);
    const documentXml = (await documentFile.buffer()).toString('utf8');
    const paragraphXml = [...documentXml.matchAll(/<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g)]
      .map(([, paragraph]) => paragraph);
    const paragraphs = paragraphXml.map(paragraph => (
      [...paragraph.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)]
        .map(([, text]) => text)
        .join('')
    ));
    assert.ok(paragraphs.includes('Refrain:Louez le Seigneur'));
    assert.ok(paragraphs.includes('Couplet 1:Le premier couplet'));
    assert.ok(paragraphs.includes('Couplet 2:Le deuxième couplet'));
    assert.ok((documentXml.match(/<w:br\b/g) || []).length >= 3);
    const stanzaParagraphs = paragraphXml.filter((paragraph, index) => (
      ['Refrain:Louez le Seigneur', 'Couplet 1:Le premier couplet', 'Couplet 2:Le deuxième couplet']
        .includes(paragraphs[index])
    ));
    assert.equal(stanzaParagraphs.length, 3);
    for (const paragraph of stanzaParagraphs) assert.match(paragraph, /<w:spacing\b[^>]*w:after="240"/);
    const backup = await afterRestart('/api/maintenance/backup', { headers: { cookie } });
    assert.equal(backup.status, 200);
    assert.equal(Buffer.from(await backup.arrayBuffer()).subarray(0, 2).toString('ascii'), 'PK');
    const { createBackup } = await import('../scripts/backup.js');
    const persistentBackupPath = path.join(directories.backups, 'persistent-backup.zip');
    await createBackup({
      outputPath: persistentBackupPath,
      dataDirectory: directories.data,
      storageDirectory: directories.storage
    });
    assert.ok(fs.existsSync(persistentBackupPath));

    const missingPartitionPath = path.join(directories.storage, song.pdf_filename);
    fs.rmSync(missingPartitionPath);
    assert.equal((await afterRestart(`/api/songs?q=${encodeURIComponent(song.title)}`)).status, 200);
    const missingPartitionSongs = await (await afterRestart(`/api/songs?q=${encodeURIComponent(song.title)}`)).json();
    assert.equal(missingPartitionSongs.some(item => item.id === song.id && item.has_partition === false), true);
    const missingPartitionSong = await afterRestart(`/api/songs/${song.id}`);
    assert.equal(missingPartitionSong.status, 200);
    assert.equal((await missingPartitionSong.json()).has_partition, false);
    const selection = await (await afterRestart('/api/liturgy/selection?date=2026-12-06')).json();
    assert.equal(selection.categories.flatMap(category => category.songs)
      .some(item => item.id === song.id && item.has_partition === false), true);
    const blockedExport = await afterRestart(`/api/preparations/${preparation.id}/export`, { method: 'POST' });
    assert.equal(blockedExport.status, 422);

    const addedCategory = await afterRestart('/api/categories', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ name: 'Catégorie temporaire' })
    });
    assert.equal(addedCategory.status, 201);
    const category = await addedCategory.json();
    const deactivated = await afterRestart(`/api/categories/${category.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ active: false })
    });
    assert.equal(deactivated.status, 200);
    assert.equal((await (await afterRestart('/api/categories')).json()).some(item => item.id === category.id), false);

    const deleted = await afterRestart(`/api/preparations/${preparation.id}`, { method: 'DELETE' });
    assert.equal(deleted.status, 200);
    assert.equal((await afterRestart(`/api/preparations/${preparation.id}`)).status, 404);

    const changedPassword = await afterRestart('/api/admin/password', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify({ password: 'changed-integration-test-password' })
    });
    assert.equal(changedPassword.status, 200);
    assert.equal((await (await afterRestart('/api/admin/session', { headers: { cookie } })).json()).authenticated, false);
    const newLogin = await afterRestart('/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'changed-integration-test-password' })
    });
    assert.equal(newLogin.status, 200);
  } finally {
    if (child) await stopServer(child);
    fs.rmSync(root, { recursive: true, force: true });
  }
});
