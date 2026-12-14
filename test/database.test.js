import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('les migrations créent catégories, événements, règles brouillon et métadonnées de migration', async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-db-test-'));
  process.env.DATA_DIR = dataDir;
  try {
    const { createDatabase, db } = await import('../src/database.js');
    await createDatabase();
    const categories = db.prepare('SELECT * FROM categories').all();
    assert.equal(categories.length, 16);
    assert.ok(categories.some(category => category.name === 'Chant d’entrée'));
    assert.ok(categories.some(category => category.name === 'Credo chanté'));
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'celebrations'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('preparations') WHERE name = 'celebration_id'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('liturgical_rules') WHERE name = 'source_reference'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('songs') WHERE name = 'liturgical_tags'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('songs') WHERE name = 'source_metadata'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('songs') WHERE name = 'audio_url'").get());
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM liturgical_rules WHERE published = 0').get().count, 3);
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 3').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 4').get());
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'admin_sessions'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('songs') WHERE name = 'source_identity'").get());
    assert.ok(db.prepare("SELECT name FROM pragma_table_info('songs') WHERE name = 'secli_reference'").get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 5').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 6').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 7').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 8').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 11').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 12').get());

    db.prepare('DELETE FROM migrations WHERE version=12').run();
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO songs (id,title,category_id,pdf_filename,created_at,updated_at)
      VALUES ('old-lyrics-result','Chant ancien','chant-entree','old.pdf',?,?)
    `).run(now, now);
    db.prepare(`
      INSERT INTO lyrics_lookup_tasks (id,song_id,state,attempts,result_status,created_at,updated_at)
      VALUES ('old-lyrics-task','old-lyrics-result','done',1,'not-found',?,?)
    `).run(now, now);
    await createDatabase();
    assert.equal(db.prepare("SELECT result_status FROM lyrics_lookup_tasks WHERE id='old-lyrics-task'").get().result_status, 'needs-recheck');
    assert.equal(db.prepare("SELECT lyrics FROM songs WHERE id='old-lyrics-result'").get().lyrics, null);
  } finally {
    delete process.env.DATA_DIR;
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
