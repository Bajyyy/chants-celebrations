import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import initSqlJs from 'sql.js';
import { createBackup } from '../scripts/backup.js';
import { restoreBackup } from '../scripts/restore.js';

test('la sauvegarde et la restauration couvrent la base et les partitions avec une copie de sécurité', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-backup-test-'));
  const dataDirectory = path.join(root, 'data');
  const storageDirectory = path.join(root, 'storage');
  const backupDirectory = path.join(root, 'offsite-backups');
  const archivePath = path.join(backupDirectory, 'known-good.zip');
  const databasePath = path.join(dataDirectory, 'application.sqlite');
  const pdfPath = path.join(storageDirectory, 'fixture.pdf');
  const extraStoragePath = path.join(storageDirectory, 'not-in-backup.txt');
  const pdf = Buffer.from('%PDF-1.4\nbackup fixture\n%%EOF\n');

  try {
    fs.mkdirSync(dataDirectory, { recursive: true });
    fs.mkdirSync(storageDirectory, { recursive: true });
    const SQL = await initSqlJs();
    const database = new SQL.Database();
    database.run('CREATE TABLE songs (id TEXT PRIMARY KEY, title TEXT NOT NULL)');
    database.run("INSERT INTO songs VALUES ('original', 'Original')");
    fs.writeFileSync(databasePath, Buffer.from(database.export()));
    database.close();
    fs.writeFileSync(pdfPath, pdf);

    const created = await createBackup({ outputPath: archivePath, dataDirectory, storageDirectory });
    assert.equal(created.partitionCount, 1);
    assert.ok(fs.existsSync(archivePath));

    const mutated = new SQL.Database();
    mutated.run('CREATE TABLE songs (id TEXT PRIMARY KEY, title TEXT NOT NULL)');
    mutated.run("INSERT INTO songs VALUES ('changed', 'Changed')");
    fs.writeFileSync(databasePath, Buffer.from(mutated.export()));
    mutated.close();
    fs.writeFileSync(pdfPath, Buffer.from('overwritten'));
    fs.writeFileSync(extraStoragePath, 'remove on restore');

    const restored = await restoreBackup({
      archivePath,
      dataDirectory,
      storageDirectory,
      backupDirectory
    });
    assert.equal(restored.restoredPartitions, 1);
    assert.ok(fs.existsSync(restored.safetyBackup));
    assert.deepEqual(fs.readFileSync(pdfPath), pdf);
    assert.equal(fs.existsSync(extraStoragePath), false);

    const restoredDatabase = new SQL.Database(fs.readFileSync(databasePath));
    assert.deepEqual(restoredDatabase.exec('SELECT id, title FROM songs')[0].values, [['original', 'Original']]);
    restoredDatabase.close();

    const newDataDirectory = path.join(root, 'recovered-data');
    const newStorageDirectory = path.join(root, 'recovered-storage');
    const recovered = await restoreBackup({
      archivePath,
      dataDirectory: newDataDirectory,
      storageDirectory: newStorageDirectory,
      backupDirectory: path.join(root, 'recovery-backups')
    });
    assert.equal(recovered.safetyBackup, null);
    assert.ok(fs.existsSync(path.join(newDataDirectory, 'application.sqlite')));
    assert.deepEqual(fs.readFileSync(path.join(newStorageDirectory, 'fixture.pdf')), pdf);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
