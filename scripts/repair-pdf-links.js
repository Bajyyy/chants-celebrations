import '../src/load-env.js';
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import initSqlJs from 'sql.js';

const args = process.argv.slice(2);
const execute = args.includes('--execute');
const workbookArgument = args.indexOf('--workbook');
const workbookPath = workbookArgument >= 0
  ? path.resolve(args[workbookArgument + 1])
  : path.resolve('import', 'Index chants de messe (1).xlsx');
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve('data');
const storageDir = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.resolve('storage');
const dbPath = path.join(dataDir, 'application.sqlite');

function normalize(value) {
  return String(value ?? '')
    .replace(/\u0153/gi, 'oe')
    .replace(/\u00e6/gi, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function cellText(cell) {
  return String(cell?.text ?? '').replace(/\s+/g, ' ').trim();
}

function cellHyperlink(cell) {
  const value = cell?.value;
  return cell?.hyperlink || (value && typeof value === 'object' ? value.hyperlink : null) || null;
}

function columnNumber(letters) {
  let number = 0;
  for (const letter of letters) number = number * 26 + letter.charCodeAt(0) - 64;
  return number;
}

function categoryBlocks(sheet) {
  return (sheet.model.merges || [])
    .filter(range => /^[A-Z]+3:[A-Z]+3$/.test(range))
    .map(range => {
      const [startAddress, endAddress] = range.split(':');
      const start = columnNumber(startAddress.replace(/3$/, ''));
      const end = columnNumber(endAddress.replace(/3$/, ''));
      const marked = end - start + 1 === 4;
      return {
        name: cellText(sheet.getRow(3).getCell(start)),
        titleColumn: start + (marked ? 1 : 0),
        pdfColumn: start + (marked ? 3 : 2)
      };
    })
    .filter(block => block.name);
}

function expectedSourceIdentity(workbookName, sheet, row, category) {
  return crypto.createHash('sha256')
    .update(JSON.stringify([workbookName, sheet, row, category]))
    .digest('hex');
}

function isReadablePdf(filename) {
  if (!filename) return false;
  const file = path.resolve(storageDir, filename);
  if (path.relative(storageDir, file).startsWith('..') || !fs.existsSync(file)) return false;
  const descriptor = fs.openSync(file, 'r');
  try {
    const header = Buffer.alloc(5);
    return fs.readSync(descriptor, header, 0, header.length, 0) === header.length &&
      header.toString('ascii') === '%PDF-';
  } finally {
    fs.closeSync(descriptor);
  }
}

async function main() {
  if (!fs.existsSync(dbPath)) throw new Error(`Base introuvable : ${dbPath}`);
  if (!fs.existsSync(workbookPath)) throw new Error(`Classeur introuvable : ${workbookPath}`);

  const SQL = await initSqlJs();
  const db = new SQL.Database(fs.readFileSync(dbPath));
  const songColumns = db.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!songColumns.includes('partition_url')) {
    throw new Error('La colonne songs.partition_url est absente; aucune modification effectuée.');
  }
  const songs = db.exec(`
    SELECT id, title, author, pdf_filename, partition_url, source_metadata, source_identity
    FROM songs WHERE active = 1
  `)[0]?.values || [];
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(workbookPath);
  const workbookName = path.basename(workbookPath);
  const details = [];
  const assignments = new Map();
  let titleRows = 0;
  let linksFound = 0;
  let ambiguous = 0;
  let noMatch = 0;
  let invalidLinks = 0;

  for (const sheet of workbook.worksheets) {
    for (const block of categoryBlocks(sheet)) {
      for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber++) {
        const row = sheet.getRow(rowNumber);
        const title = cellText(row.getCell(block.titleColumn));
        if (!title || ['pdf', 'ecouter'].includes(normalize(title))) continue;
        titleRows++;

        const originalUrl = cellHyperlink(row.getCell(block.pdfColumn));
        if (!originalUrl) {
          details.push({
            sheet: sheet.name, row: rowNumber, category: block.name, title,
            author: null, originalUrl: null, localPdfFiles: [], songIds: [], status: 'aucun lien Excel'
          });
          continue;
        }
        linksFound++;

        let validUrl = false;
        try {
          const parsed = new URL(originalUrl);
          validUrl = ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password;
        } catch {
          validUrl = false;
        }
        if (!validUrl) {
          invalidLinks++;
          details.push({
            sheet: sheet.name, row: rowNumber, category: block.name, title,
            author: null, originalUrl, localPdfFiles: [], songIds: [], status: 'URL invalide'
          });
          continue;
        }

        const identity = expectedSourceIdentity(workbookName, sheet.name, rowNumber, block.name);
        const candidates = songs
          .filter(song => song[6] === identity && normalize(song[1]) === normalize(title))
          .filter(song => {
            try {
              const metadata = JSON.parse(song[5] || 'null');
              return metadata?.workbook === workbookName &&
                metadata?.sheet === sheet.name &&
                metadata?.row === rowNumber &&
                metadata?.sourceCategory === block.name;
            } catch {
              return false;
            }
          })
          .map(song => ({
            id: song[0],
            title: song[1],
            author: song[2],
            pdfFilename: song[3],
            partitionUrl: song[4],
            sourceIdentity: song[6]
          }));

        if (!candidates.length) {
          noMatch++;
          details.push({
            sheet: sheet.name, row: rowNumber, category: block.name, title,
            author: null, originalUrl, localPdfFiles: [], songIds: [], status: 'correspondance exacte introuvable'
          });
          continue;
        }
        if (candidates.some(song => song.sourceIdentity !== identity) ||
            new Set(candidates.map(song => song.sourceIdentity)).size !== 1) {
          ambiguous++;
          details.push({
            sheet: sheet.name, row: rowNumber, category: block.name, title,
            author: null, originalUrl, localPdfFiles: [],
            songIds: candidates.map(song => song.id), status: 'correspondance ambiguë'
          });
          continue;
        }

        for (const song of candidates) {
          const existing = assignments.get(song.id);
          if (existing && existing !== originalUrl) {
            ambiguous++;
            continue;
          }
          assignments.set(song.id, originalUrl);
        }

        const authors = [...new Set(candidates.map(song => song.author).filter(Boolean))];
        const localPdfFiles = candidates
          .filter(song => isReadablePdf(song.pdfFilename))
          .map(song => song.pdfFilename);
        details.push({
          sheet: sheet.name,
          row: rowNumber,
          category: block.name,
          title,
          author: authors.length ? authors.join('; ') : null,
          originalUrl,
          localPdfFiles: [...new Set(localPdfFiles)],
          songIds: candidates.map(song => song.id),
          status: localPdfFiles.length === candidates.length
            ? 'PDF local existant; URL Excel conservée en secours'
            : 'URL Excel conservée; droits de copie à confirmer'
        });
      }
    }
  }

  const conflicts = ambiguous > 0 || noMatch > 0 || invalidLinks > 0;
  const distinctLinks = new Set(details.map(row => row.originalUrl).filter(Boolean)).size;
  const mappedSongIds = new Set(assignments.keys());
  const changedSongCount = songs.filter(song =>
    assignments.has(song[0]) && song[4] !== assignments.get(song[0])
  ).length;

  if (execute && !conflicts) {
    db.run('BEGIN IMMEDIATE');
    try {
      const update = db.prepare('UPDATE songs SET partition_url = ? WHERE id = ?');
      for (const [songId, url] of assignments) {
        update.bind([url, songId]);
        update.step();
        update.reset();
      }
      update.free();
      db.run('COMMIT');
    } catch (error) {
      db.run('ROLLBACK');
      throw error;
    }

    fs.mkdirSync(dataDir, { recursive: true });
    const temporaryPath = `${dbPath}.${process.pid}.${crypto.randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temporaryPath, Buffer.from(db.export()), { flag: 'wx' });
      fs.renameSync(temporaryPath, dbPath);
    } catch (error) {
      fs.rmSync(temporaryPath, { force: true });
      throw error;
    }
  }

  const report = {
    workbook: workbookPath,
    mode: execute && !conflicts ? 'execute' : 'dry-run',
    titleRows,
    linksFound,
    distinctLinks,
    exactRows: details.filter(row => row.songIds.length > 0).length,
    songRecordsMatched: mappedSongIds.size,
    songRecordsUpdated: execute && !conflicts ? changedSongCount : 0,
    localPdfAssociations: details.reduce((sum, row) => sum + row.localPdfFiles.length, 0),
    ambiguous,
    noMatch,
    invalidLinks,
    conflictsPreventedExecution: execute && conflicts,
    details
  };
  fs.writeFileSync(path.resolve('IMPORT_PDF_REPAIR_REPORT.json'), JSON.stringify(report, null, 2));
  const markdown = [
    '# Rapport de réparation des liens PDF',
    '',
    `- Lignes de chants Excel : ${titleRows}.`,
    `- Liens Excel : ${linksFound} (${distinctLinks} URL distinctes).`,
    `- Lignes associées par provenance Excel exacte : ${report.exactRows}.`,
    `- Fiches associées : ${mappedSongIds.size}.`,
    `- Associations URL ${execute && !conflicts ? 'mises à jour' : 'à mettre à jour'} : ${execute && !conflicts ? changedSongCount : changedSongCount}.`,
    `- Ambiguës : ${ambiguous}; introuvables : ${noMatch}; URL invalides : ${invalidLinks}.`,
    '- Aucun PDF externe n’est copié par ce script : les liens restent la solution de secours lorsque les droits de redistribution ne sont pas établis.',
    '',
    '| Ligne Excel | Catégorie | Chant | Auteur | URL originale | PDF local | État |',
    '|---|---|---|---|---|---|---|'
  ];
  for (const row of details) {
    const escape = value => String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
    markdown.push(`| ${escape(`${row.sheet}!${row.row}`)} | ${escape(row.category)} | ${escape(row.title)} | ${escape(row.author || 'Non renseigné')} | ${escape(row.originalUrl || '—')} | ${escape(row.localPdfFiles.join(', ') || '—')} | ${escape(row.status)} |`);
  }
  fs.writeFileSync(path.resolve('IMPORT_PDF_REPAIR_REPORT.md'), markdown.join('\n'));
  console.log(JSON.stringify({
    mode: report.mode,
    titleRows,
    linksFound,
    distinctLinks,
    exactRows: report.exactRows,
    songRecordsMatched: mappedSongIds.size,
    songRecordsUpdated: report.songRecordsUpdated,
    ambiguous,
    noMatch,
    invalidLinks,
    conflictsPreventedExecution: report.conflictsPreventedExecution
  }, null, 2));
  if (execute && conflicts) {
    throw new Error('Réparation annulée : des liens ont une correspondance absente, ambiguë ou invalide.');
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
