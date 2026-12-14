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
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 5').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 6').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 7').get());
    assert.ok(db.prepare('SELECT version FROM migrations WHERE version = 8').get());
  } finally {
    delete process.env.DATA_DIR;
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
