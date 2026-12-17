import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import initSqlJs from 'sql.js';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const runtimeArgument = process.argv[2];
if (!runtimeArgument || !path.isAbsolute(runtimeArgument)) {
  throw new Error('Indiquez le chemin absolu du dossier persistant du NAS.');
}

const instance = path.join(runtimeArgument, 'instance');
const database = path.join(instance, 'data', 'application.sqlite');
const storage = path.join(instance, 'storage');

if (fs.existsSync(instance)) {
  if (!fs.statSync(database, { throwIfNoEntry: false })?.isFile() ||
      !fs.statSync(storage, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('Instance NAS incomplète. Vérifiez la base et le dossier des partitions avant de redémarrer.');
  }
} else {
  if (!process.env.ADMIN_PASSWORD || !process.env.SITE_PASSWORD) {
    throw new Error('Renseignez ADMIN_PASSWORD et SITE_PASSWORD dans .env pour la première installation.');
  }

  fs.mkdirSync(runtimeArgument, { recursive: true });
  const staging = fs.mkdtempSync(path.join(runtimeArgument, '.initialisation-'));
  try {
    const SQL = await initSqlJs();
    const seed = new SQL.Database(fs.readFileSync(path.join(projectRoot, 'data', 'application.sqlite')));
    try {
      seed.run('DELETE FROM admin_sessions; DELETE FROM admins;');
      if (seed.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'site_settings'").length) {
        seed.run("DELETE FROM site_settings WHERE key = 'site_password_hash'");
      }
      fs.mkdirSync(path.join(staging, 'data'));
      fs.writeFileSync(path.join(staging, 'data', 'application.sqlite'), seed.export());
    } finally {
      seed.close();
    }
    fs.cpSync(path.join(projectRoot, 'storage'), path.join(staging, 'storage'), { recursive: true });
    fs.renameSync(staging, instance);
    console.log('Bibliothèque initiale copiée dans le dossier persistant du NAS.');
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}
