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

    db.exec(`
      DELETE FROM migrations WHERE version IN (13, 14);
      ALTER TABLE liturgical_rules DROP COLUMN celebration_id;
      UPDATE categories SET name='Kyrie' WHERE id='kyrie';
      INSERT INTO categories (id,name,kind,sort_order) VALUES ('priere-penitentielle','Prière pénitentielle','principal',21);
      INSERT INTO songs (id,title,category_id,pdf_filename,lyrics,created_at,updated_at) VALUES
        ('kyrie-test','Kyrie de test','kyrie','kyrie.pdf','Premier texte',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
        ('penitence-test','Pénitence de test','priere-penitentielle','penitence.pdf','Deuxième texte',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
      INSERT INTO liturgical_rules (id,title,nature,status,category_id,created_at,updated_at)
        VALUES ('penitence-rule','Règle conservée','local','recommended','priere-penitentielle',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
      INSERT INTO preparations (id,title,mass_date,selection_json,created_at,updated_at) VALUES
        ('legacy-prep','Préparation conservée','2026-03-08',
          '[{"category_id":"kyrie","song_id":"kyrie-test"},{"category_id":"priere-penitentielle","song_id":"penitence-test"}]',
          CURRENT_TIMESTAMP,CURRENT_TIMESTAMP);
    `);
    const original = fs.readFileSync(path.join(dataDir, 'application.sqlite'));
    let backedUp = false;
    await createDatabase({ beforeMigration() {
      assert.deepEqual(fs.readFileSync(path.join(dataDir, 'application.sqlite')), original);
      backedUp = true;
    } });
    assert.ok(backedUp);
    assert.deepEqual(db.prepare("SELECT category_id,pdf_filename,lyrics FROM songs WHERE id IN ('kyrie-test','penitence-test') ORDER BY id").all(), [
      { category_id: 'kyrie', pdf_filename: 'kyrie.pdf', lyrics: 'Premier texte' },
      { category_id: 'kyrie', pdf_filename: 'penitence.pdf', lyrics: 'Deuxième texte' }
    ]);
    assert.deepEqual(db.prepare("SELECT category_id,celebration_id FROM liturgical_rules WHERE id='penitence-rule'").get(),
      { category_id: 'kyrie', celebration_id: null });
    assert.deepEqual(JSON.parse(db.prepare("SELECT selection_json FROM preparations WHERE id='legacy-prep'").get().selection_json), [
      { category_id: 'kyrie', song_id: 'kyrie-test' },
      { category_id: 'kyrie', song_id: 'penitence-test' }
    ]);
    assert.equal(db.prepare("SELECT name FROM categories WHERE id='kyrie'").get().name, 'Kyrie / Prière pénitentielle');
    assert.equal(db.prepare("SELECT name FROM categories WHERE id='priere-penitentielle'").get(), undefined);
  } finally {
    delete process.env.DATA_DIR;
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
