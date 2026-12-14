import '../src/load-env.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import unzipper from 'unzipper';
import initSqlJs from 'sql.js';
import { createBackup } from './backup.js';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BACKUP_SIZE = 2 * 1024 * 1024 * 1024;
const MAX_ENTRY_SIZE = 512 * 1024 * 1024;
const MAX_TOTAL_UNCOMPRESSED_SIZE = 2 * 1024 * 1024 * 1024;

function isSafeEntryPath(entryPath) {
  const normalized = String(entryPath).replace(/\\/g, '/');
  return normalized.length > 0 &&
    !normalized.startsWith('/') &&
    !/^[a-z]:/i.test(normalized) &&
    !normalized.split('/').includes('..') &&
    !normalized.includes('\0');
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function validateDatabase(buffer) {
  const SQL = await initSqlJs();
  const database = new SQL.Database(buffer);
  try {
    const result = database.exec('PRAGMA integrity_check')[0]?.values?.[0]?.[0];
    if (result !== 'ok') throw new Error('La base de sauvegarde échoue à PRAGMA integrity_check.');
    if (!database.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'songs'").length) {
      throw new Error('La base de sauvegarde ne contient pas la table des chants.');
    }
    if (database.exec('PRAGMA foreign_key_check').length) {
      throw new Error('La base de sauvegarde contient des références étrangères invalides.');
    }
  } finally {
    database.close();
  }
}

export async function restoreBackup({
  archivePath,
  dataDirectory = path.join(projectRoot, 'data'),
  storageDirectory = path.join(projectRoot, 'storage'),
  backupDirectory = process.env.BACKUP_DIR || path.join(projectRoot, 'backups')
}) {
  const resolvedArchive = path.resolve(archivePath);
  const resolvedData = path.resolve(dataDirectory);
  const resolvedStorage = path.resolve(storageDirectory);
  const resolvedBackups = path.resolve(backupDirectory);
  if (!fs.existsSync(resolvedArchive)) throw new Error(`Sauvegarde introuvable : ${resolvedArchive}`);
  if (fs.statSync(resolvedArchive).size > MAX_BACKUP_SIZE) throw new Error('La sauvegarde dépasse la taille maximale autorisée.');

  const directory = await unzipper.Open.file(resolvedArchive);
  const entries = new Map();
  let totalUncompressedSize = 0;
  for (const entry of directory.files) {
    if (entry.type === 'Directory') continue;
    if (!isSafeEntryPath(entry.path)) throw new Error(`Chemin dangereux dans la sauvegarde : ${entry.path}`);
    if (entry.uncompressedSize > MAX_ENTRY_SIZE) throw new Error(`Fichier trop volumineux dans la sauvegarde : ${entry.path}`);
    totalUncompressedSize += entry.uncompressedSize;
    if (totalUncompressedSize > MAX_TOTAL_UNCOMPRESSED_SIZE) {
      throw new Error('La taille décompressée totale de la sauvegarde dépasse la limite autorisée.');
    }
    if (entry.path === 'manifest.json' && entry.uncompressedSize > 4 * 1024 * 1024) {
      throw new Error('Le manifeste de sauvegarde dépasse la taille maximale autorisée.');
    }
    if (!['application.sqlite', 'manifest.json'].includes(entry.path) && !entry.path.startsWith('storage/')) {
      throw new Error(`Fichier inattendu dans la sauvegarde : ${entry.path}`);
    }
    if (entry.path.startsWith('storage/') && !isSafeEntryPath(entry.path.slice('storage/'.length))) {
      throw new Error(`Chemin de partition dangereux : ${entry.path}`);
    }
    if (entries.has(entry.path)) throw new Error(`Entrée dupliquée dans la sauvegarde : ${entry.path}`);
    entries.set(entry.path, await entry.buffer());
  }

  const databaseBuffer = entries.get('application.sqlite');
  const manifestBuffer = entries.get('manifest.json');
  if (!databaseBuffer || !manifestBuffer) throw new Error('Sauvegarde incomplète : base ou manifeste manquant.');
  const manifest = JSON.parse(manifestBuffer.toString('utf8'));
  if (manifest.format !== 1 || manifest.database?.size !== databaseBuffer.length ||
      manifest.database?.sha256 !== sha256(databaseBuffer) || !Array.isArray(manifest.storage)) {
    throw new Error('Manifeste invalide ou empreinte de la base incorrecte.');
  }
  const expectedStorage = new Map(manifest.storage.map(file => [file.path, file]));
  if (expectedStorage.size !== manifest.storage.length) throw new Error('Le manifeste contient des partitions en doublon.');
  const actualStorageNames = [...entries.keys()].filter(name => name.startsWith('storage/'));
  if (expectedStorage.size !== actualStorageNames.length) throw new Error('La liste des partitions ne correspond pas au manifeste.');
  for (const name of actualStorageNames) {
    const expected = expectedStorage.get(name);
    if (!expected || expected.sha256 !== sha256(entries.get(name))) {
      throw new Error(`Empreinte invalide ou manifeste manquant pour ${name}.`);
    }
    if (expected.size !== entries.get(name).length) throw new Error(`Taille invalide pour ${name}.`);
    if (name.toLowerCase().endsWith('.pdf')) {
      const buffer = entries.get(name);
      const header = buffer.subarray(0, Math.min(buffer.length, 1024)).toString('ascii');
      const trailer = buffer.subarray(Math.max(0, buffer.length - 2048)).toString('ascii');
      if (!header.includes('%PDF-') || !trailer.includes('%%EOF')) {
        throw new Error(`La partition n’est pas un PDF valide : ${name}.`);
      }
    }
  }
  await validateDatabase(databaseBuffer);

  const currentDatabase = path.join(resolvedData, 'application.sqlite');
  let safetyBackup = null;
  if (fs.existsSync(currentDatabase)) {
    fs.mkdirSync(resolvedBackups, { recursive: true });
    const safetyArchive = path.join(resolvedBackups,
      `chants-messe-backup-before-restore-${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}.zip`);
    safetyBackup = await createBackup({
      outputPath: safetyArchive,
      dataDirectory: resolvedData,
      storageDirectory: resolvedStorage
    });
  }

  fs.mkdirSync(resolvedData, { recursive: true });
  fs.mkdirSync(resolvedStorage, { recursive: true });
  const databaseStagingDirectory = fs.mkdtempSync(path.join(resolvedData, '.restore-data-'));
  const storageStagingDirectory = fs.mkdtempSync(path.join(resolvedStorage, '.restore-storage-'));
  const stagedDatabase = path.join(databaseStagingDirectory, 'application.sqlite');
  const storageOld = path.join(resolvedStorage, `.restore-old-${crypto.randomUUID()}`);
  const storageStagingName = path.basename(storageStagingDirectory);
  const storageOldName = path.basename(storageOld);
  const databaseOld = path.join(resolvedData, `.application.sqlite.${crypto.randomUUID()}.old`);
  let databaseMoved = false;
  let databaseInstalled = false;
  let storageOldCreated = false;
  const movedStorageEntries = [];
  const installedStorageEntries = [];
  try {
    fs.writeFileSync(stagedDatabase, databaseBuffer, { flag: 'wx' });
    for (const [name, buffer] of entries) {
      if (!name.startsWith('storage/')) continue;
      const relative = name.slice('storage/'.length);
      const destination = path.resolve(storageStagingDirectory, relative);
      if (!destination.startsWith(`${storageStagingDirectory}${path.sep}`)) {
        throw new Error(`Chemin de partition hors stockage : ${name}`);
      }
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, buffer, { flag: 'wx' });
    }
    if (fs.existsSync(currentDatabase)) {
      fs.renameSync(currentDatabase, databaseOld);
      databaseMoved = true;
    }
    fs.renameSync(stagedDatabase, currentDatabase);
    databaseInstalled = true;

    fs.mkdirSync(storageOld);
    storageOldCreated = true;
    for (const name of fs.readdirSync(resolvedStorage)) {
      if (name === storageStagingName || name === storageOldName) continue;
      fs.renameSync(path.join(resolvedStorage, name), path.join(storageOld, name));
      movedStorageEntries.push(name);
    }
    for (const name of fs.readdirSync(storageStagingDirectory)) {
      fs.renameSync(path.join(storageStagingDirectory, name), path.join(resolvedStorage, name));
      installedStorageEntries.push(name);
    }
  } catch (error) {
    if (databaseInstalled) fs.rmSync(currentDatabase, { force: true });
    if (databaseMoved) {
      fs.renameSync(databaseOld, currentDatabase);
    }
    for (const name of installedStorageEntries) {
      fs.rmSync(path.join(resolvedStorage, name), { recursive: true, force: true });
    }
    if (storageOldCreated) {
      for (const name of movedStorageEntries) {
        fs.renameSync(path.join(storageOld, name), path.join(resolvedStorage, name));
      }
    }
    throw error;
  } finally {
    fs.rmSync(databaseStagingDirectory, { recursive: true, force: true });
    fs.rmSync(storageStagingDirectory, { recursive: true, force: true });
  }
  try {
    fs.rmSync(databaseOld, { force: true });
    fs.rmSync(storageOld, { recursive: true, force: true });
  } catch {
    console.warn('Restauration réussie ; un ancien fichier de stockage est conservé à côté de la nouvelle version.');
  }
  return {
    databasePath: currentDatabase,
    restoredPartitions: actualStorageNames.filter(name => path.extname(name).toLowerCase() === '.pdf').length,
    restoredStorageFiles: actualStorageNames.length,
    safetyBackup: safetyBackup?.path || null
  };
}

function parseArguments(argv) {
  const [archivePath, ...args] = argv;
  const options = { archivePath };
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!key?.startsWith('--') || !value || value.startsWith('--')) throw new Error(`Argument invalide : ${key || ''}`);
    options[key.slice(2).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())] = value;
  }
  if (!archivePath) throw new Error('Usage : node scripts/restore.js <sauvegarde.zip> [--data-dir <dossier>] [--storage-dir <dossier>] [--backup-dir <dossier>]');
  return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArguments(process.argv.slice(2));
    const result = await restoreBackup({
      archivePath: options.archivePath,
      dataDirectory: options.dataDir || process.env.DATA_DIR,
      storageDirectory: options.storageDir || process.env.STORAGE_DIR,
      backupDirectory: options.backupDir || process.env.BACKUP_DIR
    });
    console.log(`Restauration terminée : ${result.restoredPartitions} partitions. Sauvegarde de sécurité : ${result.safetyBackup}`);
  } catch (error) {
    console.error(`Restauration impossible : ${error.message}`);
    process.exitCode = 1;
  }
}
