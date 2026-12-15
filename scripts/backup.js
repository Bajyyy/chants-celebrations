import '../src/load-env.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ZipArchive } from 'archiver';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const backupName = (date = new Date()) => `chants-messe-backup-${date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}.zip`;

function listStorageFiles(directory, relative = '') {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const absolute = path.join(directory, entry.name);
    const relativePath = path.join(relative, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Lien symbolique refusé dans le stockage : ${relativePath}`);
    if (entry.isDirectory()) return listStorageFiles(absolute, relativePath);
    if (!entry.isFile()) throw new Error(`Fichier de stockage non pris en charge : ${relativePath}`);
    return [{ absolute, relative: relativePath.split(path.sep).join('/') }];
  });
}

export async function createBackup({
  outputPath,
  dataDirectory = path.join(projectRoot, 'data'),
  storageDirectory = path.join(projectRoot, 'storage')
}) {
  const resolvedOutput = path.resolve(outputPath);
  const resolvedData = path.resolve(dataDirectory);
  const resolvedStorage = path.resolve(storageDirectory);
  const databasePath = path.join(resolvedData, 'application.sqlite');
  if (!fs.existsSync(databasePath)) throw new Error(`Base de données introuvable : ${databasePath}`);
  const databaseBuffer = fs.readFileSync(databasePath);
  const storageFiles = listStorageFiles(resolvedStorage).map(file => ({
    ...file,
    buffer: fs.readFileSync(file.absolute)
  }));
  const manifest = {
    format: 1,
    createdAt: new Date().toISOString(),
    database: {
      path: 'application.sqlite',
      size: databaseBuffer.length,
      sha256: crypto.createHash('sha256').update(databaseBuffer).digest('hex')
    },
    storage: storageFiles.map(file => ({
      path: `storage/${file.relative}`,
      size: file.buffer.length,
      sha256: crypto.createHash('sha256').update(file.buffer).digest('hex')
    }))
  };
  fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
  const temporaryPath = `${resolvedOutput}.${process.pid}.${crypto.randomUUID()}.tmp`;
  const archive = new ZipArchive({ zlib: { level: 1 } });
  const output = fs.createWriteStream(temporaryPath, { flags: 'wx' });
  const completed = new Promise((resolve, reject) => {
    output.once('close', resolve);
    output.once('error', reject);
    archive.once('error', error => {
      output.destroy();
      reject(error);
    });
  });
  archive.pipe(output);
  archive.append(databaseBuffer, { name: 'application.sqlite' });
  for (const file of storageFiles) archive.append(file.buffer, { name: `storage/${file.relative}` });
  archive.append(Buffer.from(JSON.stringify(manifest, null, 2)), { name: 'manifest.json' });

  try {
    await archive.finalize();
    await completed;
    fs.renameSync(temporaryPath, resolvedOutput);
  } catch (error) {
    fs.rmSync(temporaryPath, { force: true });
    throw error;
  }
  return {
    path: resolvedOutput,
    databaseBytes: manifest.database.size,
    partitionCount: storageFiles.filter(file => path.extname(file.relative).toLowerCase() === '.pdf').length,
    storageFileCount: storageFiles.length
  };
}

export function pruneBackups(directory, retentionDays = 30, now = Date.now()) {
  if (!fs.existsSync(directory)) return 0;
  const expiration = now - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !/^chants-messe-backup-\d{8}T\d{6}Z\.zip$/.test(entry.name)) continue;
    const filePath = path.join(directory, entry.name);
    if (fs.statSync(filePath).mtimeMs >= expiration) continue;
    fs.rmSync(filePath);
    removed++;
  }
  return removed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const outputDirectory = path.resolve(process.env.BACKUP_DIR || path.join(projectRoot, 'backups'));
    const result = await createBackup({
      outputPath: path.join(outputDirectory, backupName()),
      dataDirectory: process.env.DATA_DIR || path.join(projectRoot, 'data'),
      storageDirectory: process.env.STORAGE_DIR || path.join(projectRoot, 'storage')
    });
    const removed = pruneBackups(outputDirectory, Number(process.env.BACKUP_RETENTION_DAYS || 30));
    console.log(`Sauvegarde créée : ${result.path} (${result.partitionCount} partitions).`);
    if (removed) console.log(`${removed} sauvegarde(s) expirée(s) supprimée(s).`);
  } catch (error) {
    console.error(`Sauvegarde impossible : ${error.message}`);
    process.exitCode = 1;
  }
}
