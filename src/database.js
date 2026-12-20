import initSqlJs from 'sql.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { normalizeLiturgicalTags } from './liturgical-tags.js';
import { psalmCatalog } from './psalms.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const dataDirectory = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, '..', 'data');
const dbFile = path.join(dataDirectory, 'application.sqlite');

let rawDb;
let sqlite;

function save() {
  fs.mkdirSync(dataDirectory, { recursive: true });
  const temporaryFile = `${dbFile}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryFile, Buffer.from(rawDb.export()));
  try {
    fs.renameSync(temporaryFile, dbFile);
  } catch (error) {
    fs.rmSync(temporaryFile, { force: true });
    throw error;
  }
}

function prepare(sql) {
  function execute(params, read) {
    const statement = rawDb.prepare(sql);
    try {
      statement.bind(params);
      return read(statement);
    } finally {
      statement.free();
    }
  }

  return {
    run(...params) {
      execute(params, statement => statement.step());
      const result = { changes: rawDb.getRowsModified(), lastInsertRowid: null };
      if (result.changes > 0) {
        try {
          save();
        } catch (error) {
          const persisted = fs.readFileSync(dbFile);
          rawDb.close();
          rawDb = new sqlite.Database(persisted);
          rawDb.run('PRAGMA foreign_keys = ON');
          throw error;
        }
      }
      return result;
    },
    get(...params) {
      return execute(params, statement => statement.step() ? statement.getAsObject() : undefined);
    },
    all(...params) {
      return execute(params, statement => {
        const rows = [];
        while (statement.step()) rows.push(statement.getAsObject());
        return rows;
      });
    }
  };
}

export const db = {
  prepare,
  exec(sql) {
    rawDb.run(sql);
    save();
  }
};

export async function createDatabase({ beforeMigration, includeReferenceCatalog = true } = {}) {
  fs.mkdirSync(dataDirectory, { recursive: true });
  sqlite = await initSqlJs();
  if (fs.existsSync(dbFile)) {
    rawDb = new sqlite.Database(fs.readFileSync(dbFile));
    const hasMigrations = rawDb.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='migrations'").length > 0;
    const targetVersion = includeReferenceCatalog ? 17 : 14;
    const appliedCount = hasMigrations
      ? rawDb.exec('SELECT COUNT(*) FROM migrations WHERE version BETWEEN 1 AND ?', [targetVersion])[0].values[0][0]
      : 0;
    if (appliedCount < targetVersion) await beforeMigration?.();
  } else {
    rawDb = new sqlite.Database();
  }

  rawDb.run(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      kind TEXT NOT NULL CHECK(kind IN ('principal','bonus')),
      sort_order INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS songs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT,
      composer TEXT,
      category_id TEXT NOT NULL,
      pdf_filename TEXT NOT NULL,
      lyrics TEXT,
      youtube_url TEXT,
      validation_status TEXT NOT NULL DEFAULT 'draft',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(category_id) REFERENCES categories(id)
    );
    CREATE INDEX IF NOT EXISTS idx_songs_category ON songs(category_id);
    CREATE INDEX IF NOT EXISTS idx_songs_title ON songs(title);
    CREATE TABLE IF NOT EXISTS liturgical_rules (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      nature TEXT NOT NULL CHECK(nature IN ('official','local')),
      status TEXT NOT NULL CHECK(status IN ('recommended','discouraged','incompatible')),
      scope TEXT,
      reason TEXT,
      applies_from TEXT,
      applies_to TEXT,
      published INTEGER NOT NULL DEFAULT 0,
      song_id TEXT,
      category_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(song_id) REFERENCES songs(id),
      FOREIGN KEY(category_id) REFERENCES categories(id)
    );
    CREATE TABLE IF NOT EXISTS preparations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      mass_date TEXT,
      selection_json TEXT NOT NULL DEFAULT '[]',
      revision INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_preparations_date ON preparations(mass_date);
    CREATE TABLE IF NOT EXISTS contents (
      key TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const version = rawDb.exec("SELECT COUNT(*) AS count FROM migrations WHERE version = 1")[0]?.values[0]?.[0] || 0;
  if (!version) {
    seedCategories();
    seedContent();
    rawDb.run("INSERT OR IGNORE INTO migrations (version, applied_at) VALUES (1, CURRENT_TIMESTAMP)");
  }
  applyMigration2();
  applyMigration3();
  applyMigration4();
  applyMigration5();
  applyMigration6();
  applyMigration7();
  applyMigration8();
  applyMigration9();
  applyMigration10();
  applyMigration11();
  applyMigration12();
  applyMigration13();
  applyMigration14();
  if (includeReferenceCatalog) {
    applyMigration15();
    applyMigration16();
    applyMigration17();
  }
  save();
}

function applyMigration2() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 2')[0]?.values[0]?.[0];
  if (migration) return;

  rawDb.run(`
    CREATE TABLE IF NOT EXISTS celebrations (
      id TEXT PRIMARY KEY,
      celebration_date TEXT NOT NULL,
      title TEXT NOT NULL,
      kind TEXT NOT NULL CHECK(kind IN ('feast','solemnity','exception')),
      nature TEXT NOT NULL CHECK(nature IN ('official','local')),
      notes TEXT,
      published INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_celebrations_date ON celebrations(celebration_date, published);
  `);

  const ruleColumns = rawDb.exec('PRAGMA table_info(liturgical_rules)')[0]?.values.map(row => row[1]) || [];
  if (!ruleColumns.includes('celebration_id')) {
    rawDb.run('ALTER TABLE liturgical_rules ADD COLUMN celebration_id TEXT REFERENCES celebrations(id)');
  }
  if (!ruleColumns.includes('source_reference')) {
    rawDb.run('ALTER TABLE liturgical_rules ADD COLUMN source_reference TEXT');
  }

  const preparationColumns = rawDb.exec('PRAGMA table_info(preparations)')[0]?.values.map(row => row[1]) || [];
  if (!preparationColumns.includes('celebration_id')) {
    rawDb.run('ALTER TABLE preparations ADD COLUMN celebration_id TEXT');
  }

  const seed = rawDb.prepare(`
    INSERT OR IGNORE INTO liturgical_rules
      (id, title, nature, status, scope, reason, published, category_id, source_reference, created_at, updated_at)
    VALUES (?, ?, 'official', ?, ?, ?, 0, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
  `);
  seed.run([
    'official-gloria-advent', 'Gloria pendant l’Avent', 'discouraged', 'season:advent',
    'Le Gloria n’est pas prévu dans les dimanches et féries de l’Avent ; la règle reste en brouillon jusqu’à validation de l’administrateur.',
    'gloria', 'GIRM, n° 53 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_en.html#53'
  ]);
  seed.run([
    'official-gloria-lent', 'Gloria pendant le Carême', 'incompatible', 'season:lent',
    'Le Gloria n’est pas prévu dans les dimanches et féries du Carême ; la règle reste en brouillon jusqu’à validation de l’administrateur.',
    'gloria', 'GIRM, n° 53 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_en.html#53'
  ]);
  seed.run([
    'official-alleluia-lent', 'Alléluia pendant le Carême', 'incompatible', 'season:lent',
    'L’Alléluia est omis pendant le Carême ; la règle reste en brouillon jusqu’à validation de l’administrateur.',
    'alleluia', 'GIRM, n° 62 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_en.html#62'
  ]);
  seed.free();
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (2, CURRENT_TIMESTAMP)");
}

function applyMigration3() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 3')[0]?.values[0]?.[0];
  if (migration) return;

  const songColumns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('liturgical_tags')) {
    rawDb.run('ALTER TABLE songs ADD COLUMN liturgical_tags TEXT');
  }
  if (!songColumns.includes('source_metadata')) {
    rawDb.run('ALTER TABLE songs ADD COLUMN source_metadata TEXT');
  }
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (3, CURRENT_TIMESTAMP)");
}

function applyMigration4() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 4')[0]?.values[0]?.[0];
  if (migration) return;

  const songColumns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('audio_url')) {
    rawDb.run('ALTER TABLE songs ADD COLUMN audio_url TEXT');
  }
  rawDb.run('UPDATE songs SET audio_url = youtube_url WHERE audio_url IS NULL AND youtube_url IS NOT NULL');
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (4, CURRENT_TIMESTAMP)");
}

function applyMigration5() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 5')[0]?.values[0]?.[0];
  if (migration) return;

  rawDb.run(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      session_id TEXT PRIMARY KEY,
      session_json TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiration ON admin_sessions(expires_at);
    INSERT INTO migrations (version, applied_at) VALUES (5, CURRENT_TIMESTAMP);
  `);
}

function applyMigration6() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 6')[0]?.values[0]?.[0];
  if (migration) return;

  const songColumns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('source_identity')) {
    rawDb.run('ALTER TABLE songs ADD COLUMN source_identity TEXT');
    rawDb.run('CREATE INDEX IF NOT EXISTS idx_songs_source_identity ON songs(source_identity)');
  }
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (6, CURRENT_TIMESTAMP)");
}

function applyMigration7() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 7')[0]?.values[0]?.[0];
  if (migration) return;

  const update = rawDb.prepare('UPDATE songs SET source_identity = ? WHERE id = ?');
  const songs = rawDb.exec('SELECT id, source_metadata FROM songs')[0]?.values || [];
  for (const [id, sourceMetadata] of songs) {
    if (!sourceMetadata) continue;
    const metadata = JSON.parse(sourceMetadata);
    const row = Number(metadata.row);
    if (!metadata.workbook || !metadata.sheet || !Number.isInteger(row) ||
        typeof metadata.sourceCategory !== 'string' || !metadata.sourceCategory) continue;
    const identity = crypto.createHash('sha256')
      .update(JSON.stringify([metadata.workbook, metadata.sheet, row, metadata.sourceCategory]))
      .digest('hex');
    update.bind([identity, id]);
    update.step();
    update.reset();
  }
  update.free();
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (7, CURRENT_TIMESTAMP)");
}

function applyMigration8() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 8')[0]?.values[0]?.[0];
  if (migration) return;

  const ruleColumns = rawDb.exec('PRAGMA table_info(liturgical_rules)')[0]?.values.map(row => row[1]) || [];
  if (!ruleColumns.includes('rule_kind')) {
    rawDb.run("ALTER TABLE liturgical_rules ADD COLUMN rule_kind TEXT NOT NULL DEFAULT 'liturgical'");
  }
  if (!ruleColumns.includes('pastoral_validated')) {
    rawDb.run('ALTER TABLE liturgical_rules ADD COLUMN pastoral_validated INTEGER NOT NULL DEFAULT 0');
  }
  rawDb.run(`
    UPDATE liturgical_rules
    SET pastoral_validated = 1
    WHERE published = 1 AND nature = 'local'
  `);

  rawDb.run(`
    INSERT OR IGNORE INTO categories (id, name, kind, sort_order, active)
    VALUES ('chants-scouts', 'Chants scouts', 'bonus', 160, 1)
  `);
  rawDb.run(`
    UPDATE songs SET category_id = 'chants-scouts'
    WHERE category_id IN ('priere-scout', 'promesse-scout')
  `);
  rawDb.run(`
    UPDATE liturgical_rules SET category_id = 'chants-scouts'
    WHERE category_id IN ('priere-scout', 'promesse-scout')
  `);

  const preparations = rawDb.exec('SELECT id, selection_json FROM preparations')[0]?.values || [];
  const updatePreparation = rawDb.prepare('UPDATE preparations SET selection_json = ? WHERE id = ?');
  for (const [id, selectionJson] of preparations) {
    const selection = JSON.parse(selectionJson || '[]');
    if (!Array.isArray(selection)) throw new Error(`Sélection de préparation invalide pendant la migration 8 : ${id}`);
    let changed = false;
    for (const item of selection) {
      if (item && ['priere-scout', 'promesse-scout'].includes(item.category_id)) {
        item.category_id = 'chants-scouts';
        changed = true;
      }
    }
    if (changed) {
      updatePreparation.bind([JSON.stringify(selection), id]);
      updatePreparation.step();
      updatePreparation.reset();
    }
  }
  updatePreparation.free();
  rawDb.run("DELETE FROM categories WHERE id IN ('priere-scout', 'promesse-scout')");

  const songs = rawDb.exec('SELECT id, liturgical_tags, source_metadata FROM songs')[0]?.values || [];
  const updateSongTags = rawDb.prepare('UPDATE songs SET liturgical_tags = ?, source_metadata = ? WHERE id = ?');
  for (const [id, storedTags, sourceMetadata] of songs) {
    const tags = normalizeLiturgicalTags(storedTags);
    let metadata = {};
    if (sourceMetadata) {
      try {
        metadata = JSON.parse(sourceMetadata);
      } catch {
        metadata = { previousSourceMetadata: sourceMetadata };
      }
    }
    if (!Object.hasOwn(metadata, 'sourceColorMarker') && storedTags &&
        !storedTags.trim().startsWith('[') && !storedTags.trim().startsWith('{')) {
      metadata.sourceColorMarker = storedTags;
    }
    updateSongTags.bind([JSON.stringify(tags), JSON.stringify(metadata), id]);
    updateSongTags.step();
    updateSongTags.reset();
  }
  updateSongTags.free();

  rawDb.run(`
    UPDATE liturgical_rules
    SET title = 'Gloria pendant l’Avent',
        status = 'incompatible',
        reason = 'Le Gloria est omis aux messes ordinaires de l’Avent.',
        source_reference = 'PGMR, n° 53 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_fr.html#53'
    WHERE id = 'official-gloria-advent' AND published = 0
  `);
  rawDb.run(`
    UPDATE liturgical_rules
    SET reason = 'Le Gloria est omis aux messes ordinaires du Carême.',
        source_reference = 'PGMR, n° 53 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_fr.html#53'
    WHERE id = 'official-gloria-lent' AND published = 0
  `);
  rawDb.run(`
    UPDATE liturgical_rules
    SET reason = 'Pendant le Carême, l’Alléluia est remplacé par le verset avant l’Évangile ou un autre chant autorisé. Cette règle concerne l’acclamation à l’Évangile, pas les mots présents dans tout chant.',
        source_reference = 'PGMR, n° 62 — https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20030317_ordinamento-messale_fr.html#62'
    WHERE id = 'official-alleluia-lent' AND published = 0
  `);

  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (8, CURRENT_TIMESTAMP)");
}

function applyMigration9() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 9')[0]?.values[0]?.[0];
  if (migration) return;
  const columns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!columns.includes('lyrics_origin')) rawDb.run("ALTER TABLE songs ADD COLUMN lyrics_origin TEXT");
  if (!columns.includes('lyrics_source_url')) rawDb.run("ALTER TABLE songs ADD COLUMN lyrics_source_url TEXT");
  if (!columns.includes('lyrics_status')) rawDb.run("ALTER TABLE songs ADD COLUMN lyrics_status TEXT");
  rawDb.run(`
    CREATE TABLE IF NOT EXISTS lyrics_lookup_attempts (
      id TEXT PRIMARY KEY,
      song_id TEXT NOT NULL,
      status TEXT NOT NULL,
      provider TEXT,
      candidate_url TEXT,
      detail TEXT,
      attempted_at TEXT NOT NULL,
      FOREIGN KEY(song_id) REFERENCES songs(id)
    )
  `);
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (9, CURRENT_TIMESTAMP)");
}

function applyMigration10() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 10')[0]?.values[0]?.[0];
  if (migration) return;
  const songColumns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('partition_url')) rawDb.run('ALTER TABLE songs ADD COLUMN partition_url TEXT');
  rawDb.run(`
    CREATE TABLE IF NOT EXISTS lyrics_lookup_tasks (
      id TEXT PRIMARY KEY,
      song_id TEXT NOT NULL UNIQUE,
      state TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      next_run_at TEXT,
      result_status TEXT,
      candidate_json TEXT,
      detail TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(song_id) REFERENCES songs(id)
    )
  `);
  rawDb.run(`
    CREATE TABLE IF NOT EXISTS lyrics_lookup_cache (
      key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      fetched_at TEXT NOT NULL
    )
  `);
  rawDb.run(`
    CREATE TABLE IF NOT EXISTS lyrics_lookup_attempts (
      id TEXT PRIMARY KEY,
      song_id TEXT NOT NULL,
      status TEXT NOT NULL,
      provider TEXT,
      candidate_url TEXT,
      detail TEXT,
      attempted_at TEXT NOT NULL,
      FOREIGN KEY(song_id) REFERENCES songs(id)
    )
  `);
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (10, CURRENT_TIMESTAMP)");
}

function applyMigration11() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 11')[0]?.values[0]?.[0];
  if (migration) return;
  const songColumns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('secli_reference')) rawDb.run('ALTER TABLE songs ADD COLUMN secli_reference TEXT');
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (11, CURRENT_TIMESTAMP)");
}

function applyMigration12() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 12')[0]?.values[0]?.[0];
  if (migration) return;
  rawDb.run(`
    UPDATE lyrics_lookup_tasks
    SET result_status='needs-recheck',
        detail='Ancien résultat à relancer avec la recherche corrigée.'
    WHERE result_status IN ('not-found','ambiguous')
  `);
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (12, CURRENT_TIMESTAMP)");
}

function applyMigration13() {
  const migration = rawDb.exec('SELECT version FROM migrations WHERE version = 13')[0]?.values[0]?.[0];
  if (migration) return;

  rawDb.run(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const songColumns = rawDb.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('usage_count')) {
    rawDb.run('ALTER TABLE songs ADD COLUMN usage_count INTEGER NOT NULL DEFAULT 0');
  }

  rawDb.run(`
    INSERT OR IGNORE INTO categories (id, name, kind, sort_order, active)
    VALUES ('kyrie', 'Kyrie / Prière pénitentielle', 'principal', 20, 1)
  `);
  rawDb.run(`
    UPDATE categories
    SET name = 'Kyrie / Prière pénitentielle',
        kind = 'principal',
        sort_order = 20,
        active = 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = 'kyrie'
  `);
  rawDb.run(`
    UPDATE songs SET category_id = 'kyrie'
    WHERE category_id = 'priere-penitentielle'
  `);
  rawDb.run(`
    UPDATE liturgical_rules SET category_id = 'kyrie'
    WHERE category_id = 'priere-penitentielle'
  `);

  const preparations = rawDb.exec('SELECT id, selection_json FROM preparations')[0]?.values || [];
  const updatePreparation = rawDb.prepare('UPDATE preparations SET selection_json = ? WHERE id = ?');
  for (const [id, selectionJson] of preparations) {
    let selection;
    try {
      selection = JSON.parse(selectionJson || '[]');
    } catch (error) {
      throw new Error(`Préparation ${id} illisible : migration 13 interrompue.`, { cause: error });
    }
    if (!Array.isArray(selection) || !selection.some(item => item?.category_id === 'priere-penitentielle')) continue;
    let changed = false;
    const seen = new Set();
    const rewritten = [];
    for (const item of selection) {
      if (!item || typeof item !== 'object') {
        rewritten.push(item);
        continue;
      }
      if (item.category_id === 'priere-penitentielle') {
        item.category_id = 'kyrie';
        changed = true;
      }
      const key = `${item.category_id}:${item.song_id}`;
      if (item.category_id !== 'kyrie' || !seen.has(key)) {
        seen.add(key);
        rewritten.push(item);
      } else {
        changed = true;
      }
    }
    if (changed) {
      updatePreparation.bind([JSON.stringify(rewritten), id]);
      updatePreparation.step();
      updatePreparation.reset();
    }
  }
  updatePreparation.free();

  rawDb.run("DELETE FROM categories WHERE id = 'priere-penitentielle'");
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (13, CURRENT_TIMESTAMP)");
}

function applyMigration14() {
  if (rawDb.exec('SELECT version FROM migrations WHERE version = 14').length) return;
  const columns = rawDb.exec('PRAGMA table_info(liturgical_rules)')[0].values.map(row => row[1]);
  if (!columns.includes('celebration_id')) {
    rawDb.run('ALTER TABLE liturgical_rules ADD COLUMN celebration_id TEXT REFERENCES celebrations(id)');
  }
  rawDb.run("INSERT INTO migrations (version, applied_at) VALUES (14, CURRENT_TIMESTAMP)");
}

function applyMigration15() {
  if (rawDb.exec('SELECT version FROM migrations WHERE version = 15').length) return;
  const add = rawDb.prepare(`
    INSERT INTO songs (id, title, author, category_id, pdf_filename, partition_url, lyrics_source_url, validation_status, active, created_at, updated_at)
    VALUES (?, ?, ?, 'psaume', '', ?, ?, 'draft', 1, ?, ?) ON CONFLICT(id) DO NOTHING
  `);
  const now = new Date().toISOString();
  try {
    for (const entry of psalmCatalog) {
      add.run([entry.id, entry.title, entry.cycle ? `Année ${entry.cycle}` : 'Années A, B et C', entry.url, entry.url, now, now]);
    }
  } finally {
    add.free();
  }
  applySongEnrichment('./song-enrichment.json', now);
  rawDb.run('INSERT INTO migrations (version, applied_at) VALUES (15, CURRENT_TIMESTAMP)');
}

function applyMigration16() {
  if (rawDb.exec('SELECT version FROM migrations WHERE version = 16').length) return;
  applySongEnrichment('./song-enrichment-followup.json', new Date().toISOString());
  rawDb.run('INSERT INTO migrations (version, applied_at) VALUES (16, CURRENT_TIMESTAMP)');
}

function applyMigration17() {
  if (rawDb.exec('SELECT version FROM migrations WHERE version = 17').length) return;
  applySongEnrichment('./song-enrichment-remaining.json', new Date().toISOString());
  rawDb.run('INSERT INTO migrations (version, applied_at) VALUES (17, CURRENT_TIMESTAMP)');
}

function applySongEnrichment(filename, now) {
  const enrichments = JSON.parse(fs.readFileSync(new URL(filename, import.meta.url), 'utf8'));
  const saveAuthor = rawDb.prepare(`
    UPDATE songs SET author = ?, updated_at = ?
    WHERE id = ? AND title = ? AND pdf_filename = ? AND (author IS NULL OR trim(author) = '')
  `);
  const saveLyrics = rawDb.prepare(`
    UPDATE songs SET lyrics = ?, lyrics_origin = 'reviewed', lyrics_source_url = COALESCE(lyrics_source_url, ?),
      lyrics_status = 'filled', updated_at = ?
    WHERE id = ? AND title = ? AND pdf_filename = ? AND (lyrics IS NULL OR trim(lyrics) = '')
  `);
  const saveLyricsLink = rawDb.prepare(`
    UPDATE songs SET lyrics_source_url = ?, updated_at = ?
    WHERE id = ? AND title = ? AND pdf_filename = ? AND (lyrics IS NULL OR trim(lyrics) = '')
      AND (lyrics_source_url IS NULL OR trim(lyrics_source_url) = '')
  `);
  try {
    for (const item of enrichments) {
      const identity = [item.id, item.title, item.pdfFilename];
      if (item.author) saveAuthor.run([item.author, now, ...identity]);
      if (item.lyrics) saveLyrics.run([item.lyrics, item.lyricsSource ?? null, now, ...identity]);
      else if (item.lyricsSource) saveLyricsLink.run([item.lyricsSource, now, ...identity]);
    }
  } finally {
    saveAuthor.free();
    saveLyrics.free();
    saveLyricsLink.free();
  }
}

function seedCategories() {
  const categories = [
    ['chant-entree', 'Chant d’entrée', 'principal', 10],
    ['kyrie', 'Kyrie / Prière pénitentielle', 'principal', 20],
    ['gloria', 'Gloria', 'principal', 30],
    ['psaume', 'Psaume', 'principal', 40],
    ['alleluia', 'Alléluia', 'principal', 50],
    ['priere-universelle', 'Prière universelle', 'principal', 60],
    ['offertoire', 'Offertoire', 'principal', 70],
    ['sanctus', 'Sanctus', 'principal', 80],
    ['anamnese', 'Anamnèse', 'principal', 90],
    ['agneau-dieu', 'Agneau de Dieu', 'principal', 100],
    ['communion', 'Communion', 'principal', 110],
    ['envoi', 'Envoi', 'principal', 120],
    ['credo', 'Credo chanté', 'bonus', 130],
    ['action-grace', 'Action de grâce', 'bonus', 140],
    ['notre-pere', 'Notre Père chanté', 'bonus', 150],
    ['chants-scouts', 'Chants scouts', 'bonus', 160]
  ];
  const statement = rawDb.prepare('INSERT OR IGNORE INTO categories (id, name, kind, sort_order, active) VALUES (?, ?, ?, ?, 1)');
  for (const row of categories) statement.run(row);
  statement.free();
}

function seedContent() {
  const now = new Date().toISOString();
  const guide = rawDb.prepare('INSERT OR IGNORE INTO contents (key, title, body, updated_at) VALUES (?, ?, ?, ?)');
  guide.run(['guide', 'Guide liturgique', 'Les règles validées apparaîtront ici. Les règles en attente de validation ne sont jamais appliquées automatiquement.', now]);
  guide.run(['pedagogie', 'Comment préparer une messe', 'Une célébration se prépare en suivant son déroulement liturgique : accueil, liturgie de la Parole, eucharistie et envoi. Ce contenu est informatif et ne modifie pas les règles de sélection.', now]);
  guide.free();
}
