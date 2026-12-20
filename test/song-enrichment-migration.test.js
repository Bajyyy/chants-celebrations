import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('la migration 16 complète les fiches correspondantes et préserve les saisies locales', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-enrichment-'));
  process.env.DATA_DIR = dataDir;
  try {
    const { createDatabase, db } = await import('../src/database.js');
    const entries = JSON.parse(fs.readFileSync(new URL('../src/song-enrichment-followup.json', import.meta.url), 'utf8'));
    const [existing, toComplete, changedScore] = entries.filter(entry => entry.author && entry.lyrics);
    const linkOnly = entries.find(entry => entry.lyricsSource && !entry.lyrics);
    await createDatabase();
    db.exec('DELETE FROM migrations WHERE version = 16');

    const insert = db.prepare(`
      INSERT INTO songs (id, title, pdf_filename, category_id, author, lyrics, lyrics_source_url, created_at, updated_at)
      VALUES (?, ?, ?, 'chant-entree', ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `);
    insert.run(existing.id, existing.title, existing.pdfFilename, 'Crédit local', 'Texte local', 'https://example.org/texte');
    insert.run(toComplete.id, toComplete.title, toComplete.pdfFilename, '  ', '', null);
    insert.run(changedScore.id, changedScore.title, 'autre-partition.pdf', null, null, null);
    insert.run(linkOnly.id, linkOnly.title, linkOnly.pdfFilename, null, null, null);

    let backupCount = 0;
    await createDatabase({ beforeMigration: () => { backupCount += 1; } });

    const read = db.prepare('SELECT author, lyrics, lyrics_status, lyrics_source_url FROM songs WHERE id = ?');
    assert.deepEqual(read.get(existing.id), {
      author: 'Crédit local', lyrics: 'Texte local', lyrics_status: null, lyrics_source_url: 'https://example.org/texte'
    });
    assert.deepEqual(read.get(toComplete.id), {
      author: toComplete.author, lyrics: toComplete.lyrics, lyrics_status: 'filled',
      lyrics_source_url: toComplete.lyricsSource ?? null
    });
    assert.equal(read.get(changedScore.id).lyrics, null);
    assert.equal(read.get(changedScore.id).author, null);
    assert.equal(read.get(linkOnly.id).lyrics, null);
    assert.equal(read.get(linkOnly.id).lyrics_status, null);
    assert.equal(read.get(linkOnly.id).lyrics_source_url, linkOnly.lyricsSource);

    await createDatabase({ beforeMigration: () => { backupCount += 1; } });
    assert.equal(backupCount, 1);
  } finally {
    delete process.env.DATA_DIR;
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
