import '../src/load-env.js';
import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import initSqlJs from 'sql.js';

const workbookArgument = process.argv.indexOf('--workbook');
const workbookPath = workbookArgument >= 0
  ? path.resolve(process.argv[workbookArgument + 1])
  : path.resolve('import', 'Index chants de messe (1).xlsx');
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve('data');
const storageDir = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.resolve('storage');
const appBaseUrl = process.env.APP_BASE_URL ? new URL(process.env.APP_BASE_URL) : null;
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

function fileIsPdf(filename) {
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

function driveDownloadUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  const fileId = parsed.hostname === 'drive.google.com'
    ? parsed.pathname.match(/\/file\/d\/([^/]+)/)?.[1]
    : null;
  return fileId
    ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`
    : parsed.toString();
}

async function readPrefix(response, maximumBytes = 1024) {
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (length < maximumBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      const remaining = maximumBytes - length;
      chunks.push(chunk.subarray(0, remaining));
      length += Math.min(chunk.length, remaining);
      if (chunk.length > remaining) break;
    }
  } finally {
    await reader.cancel();
  }
  return Buffer.concat(chunks, length);
}

async function verifyExternalPdf(rawUrl) {
  try {
    const response = await fetch(driveDownloadUrl(rawUrl), {
      headers: {
        Range: 'bytes=0-1023',
        'User-Agent': 'Application-Chants-Messe/1.0 PDF link verification'
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(20000)
    });
    const prefix = await readPrefix(response);
    const validPdf = response.ok && prefix.subarray(0, 5).toString('ascii') === '%PDF-';
    return {
      accessible: validPdf,
      httpStatus: response.status,
      contentType: response.headers.get('content-type'),
      finalHost: new URL(response.url).hostname,
      pdfSignature: validPdf,
      detail: validPdf ? 'En-tête PDF reçu' : 'La réponse ne commence pas par une signature PDF'
    };
  } catch (error) {
    return {
      accessible: false,
      httpStatus: null,
      contentType: null,
      finalHost: null,
      pdfSignature: false,
      detail: `${error.name}: ${error.message}`
    };
  }
}

async function verifyApplicationRoute(song) {
  if (!appBaseUrl) return null;
  try {
    const url = new URL(`/api/songs/${encodeURIComponent(song.id)}/pdf`, appBaseUrl);
    const response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(15000)
    });
    if (song.localPdfValid) {
      const prefix = await readPrefix(response, 8);
      const valid = response.status === 200 &&
        /application\/pdf/i.test(response.headers.get('content-type') || '') &&
        prefix.subarray(0, 5).toString('ascii') === '%PDF-';
      return {
        accessible: valid,
        httpStatus: response.status,
        detail: valid ? 'Route locale servie en PDF' : 'La route locale n’a pas servi un PDF valide'
      };
    }
    await response.body?.cancel();
    const location = response.headers.get('location');
    let matchesSourceUrl = false;
    try {
      matchesSourceUrl = response.status === 302 &&
        new URL(location, url).toString() === song.partitionUrl;
    } catch {
      matchesSourceUrl = false;
    }
    return {
      accessible: matchesSourceUrl,
      httpStatus: response.status,
      detail: matchesSourceUrl ? 'Redirection vers l’URL source exacte' : 'Redirection externe absente ou incorrecte'
    };
  } catch (error) {
    return {
      accessible: false,
      httpStatus: null,
      detail: `${error.name}: ${error.message}`
    };
  }
}

async function parallelMap(items, concurrency, callback) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await callback(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function main() {
  if (!fs.existsSync(dbPath)) throw new Error(`Base introuvable : ${dbPath}`);
  if (!fs.existsSync(workbookPath)) throw new Error(`Classeur introuvable : ${workbookPath}`);

  const SQL = await initSqlJs();
  const db = new SQL.Database(fs.readFileSync(dbPath));
  const columns = db.exec('PRAGMA table_info(songs)')[0]?.values.map(row => row[1]) || [];
  if (!columns.includes('partition_url')) {
    throw new Error('La colonne songs.partition_url est absente; vérification impossible.');
  }
  const rawSongs = db.exec(`
    SELECT s.id, s.title, s.author, s.category_id, s.pdf_filename, s.partition_url,
           s.source_metadata, s.source_identity, s.active, c.active
    FROM songs s LEFT JOIN categories c ON c.id = s.category_id
    WHERE s.active = 1
  `)[0]?.values || [];
  const songs = rawSongs.map(row => ({
    id: row[0],
    title: row[1],
    author: row[2],
    categoryId: row[3],
    pdfFilename: row[4],
    partitionUrl: row[5],
    sourceMetadata: row[6],
    sourceIdentity: row[7],
    active: row[8],
    categoryActive: row[9],
    localPdfValid: fileIsPdf(row[4])
  }));
  const songById = new Map(songs.map(song => [song.id, song]));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(workbookPath);
  const workbookName = path.basename(workbookPath);
  const sourceRows = [];

  for (const sheet of workbook.worksheets) {
    for (const block of categoryBlocks(sheet)) {
      for (let rowNumber = 4; rowNumber <= sheet.rowCount; rowNumber++) {
        const row = sheet.getRow(rowNumber);
        const title = cellText(row.getCell(block.titleColumn));
        if (!title || ['pdf', 'ecouter'].includes(normalize(title))) continue;
        const originalUrl = cellHyperlink(row.getCell(block.pdfColumn));
        if (!originalUrl) continue;

        const identity = expectedSourceIdentity(workbookName, sheet.name, rowNumber, block.name);
        const candidates = songs.filter(song => {
          if (song.sourceIdentity !== identity || normalize(song.title) !== normalize(title)) return false;
          try {
            const metadata = JSON.parse(song.sourceMetadata || 'null');
            return metadata?.workbook === workbookName &&
              metadata?.sheet === sheet.name &&
              metadata?.row === rowNumber &&
              metadata?.sourceCategory === block.name;
          } catch {
            return false;
          }
        });
        const identitySet = new Set(candidates.map(song => song.sourceIdentity));
        const exact = candidates.length > 0 && identitySet.size === 1;
        const authors = [...new Set(candidates.map(song => song.author).filter(Boolean))];
        sourceRows.push({
          sheet: sheet.name,
          row: rowNumber,
          category: block.name,
          title,
          author: authors.length ? authors.join('; ') : 'Non renseigné',
          originalUrl,
          candidates,
          exact,
          localPdfFiles: [...new Set(candidates.filter(song => song.localPdfValid).map(song => song.pdfFilename))],
          baseUrlMatches: candidates.length > 0 && candidates.every(song => song.partitionUrl === originalUrl)
        });
      }
    }
  }

  const uniqueUrls = [...new Set(sourceRows.map(row => row.originalUrl))];
  const externalResults = await parallelMap(uniqueUrls, 4, verifyExternalPdf);
  const externalByUrl = new Map(uniqueUrls.map((url, index) => [url, externalResults[index]]));
  const linkedSongs = [...new Map(sourceRows.flatMap(row => row.candidates).map(song => [song.id, song])).values()];
  const routeResults = appBaseUrl
    ? await parallelMap(linkedSongs, 6, song => verifyApplicationRoute(song))
    : null;
  const routeBySongId = appBaseUrl
    ? new Map(linkedSongs.map((song, index) => [song.id, routeResults[index]]))
    : null;

  for (const row of sourceRows) {
    const external = externalByUrl.get(row.originalUrl);
    const songChecks = row.candidates.map(song => {
      const route = routeBySongId?.get(song.id) || null;
      const externalWorks = song.partitionUrl === row.originalUrl && external?.accessible;
      const accessibleBySource = song.localPdfValid || externalWorks;
      const accessibleInApp = route
        ? route.accessible && (song.localPdfValid || externalWorks)
        : null;
      return { song, route, accessibleBySource, accessibleInApp };
    });
    const sourceAccessible = row.exact && songChecks.length > 0 &&
      songChecks.every(check => check.accessibleBySource);
    const appAccessible = appBaseUrl && row.exact && songChecks.length > 0 &&
      songChecks.every(check => check.accessibleInApp);
    const mismatch = row.candidates.length > 0 && !row.baseUrlMatches;
    row.state = !row.exact
      ? row.candidates.length ? 'Correspondance ambiguë' : 'Correspondance introuvable'
      : mismatch
        ? 'URL source non associée en base'
        : appBaseUrl && appAccessible
          ? 'Accessible et vérifiée depuis l’application'
          : sourceAccessible
            ? 'Source PDF vérifiée; route application non testée'
            : `Échec source externe: ${external?.detail || 'non vérifiée'}`;
    row.externalCheck = external;
    row.applicationAccessible = appAccessible;
    row.routeDetails = songChecks.map(check => ({
      songId: check.song.id,
      status: check.route?.httpStatus ?? null,
      detail: check.route?.detail ?? 'Route non testée',
      accessible: check.accessibleInApp
    }));
    row.songIds = row.candidates.map(song => song.id);
  }

  const storageFiles = fs.readdirSync(storageDir, { withFileTypes: true })
    .filter(entry => entry.isFile() && path.extname(entry.name).toLowerCase() === '.pdf');
  const validLocalAssociations = songs.filter(song => song.localPdfValid);
  const externalAssociations = linkedSongs.filter(song => !song.localPdfValid && song.partitionUrl);
  const associatedSongIds = new Set();
  for (const row of sourceRows) {
    for (const song of row.candidates) {
      if (song.localPdfValid || song.partitionUrl === row.originalUrl) associatedSongIds.add(song.id);
    }
  }
  const accessibleLinkedSongs = linkedSongs.filter(song => {
    if (song.localPdfValid) return true;
    const external = externalByUrl.get(song.partitionUrl);
    return Boolean(external?.accessible);
  });
  const inaccessibleRows = sourceRows.filter(row => !row.applicationAccessible);
  const summary = {
    workbookTitleRows: sourceRows.length,
    rowsWithPdfLink: sourceRows.length,
    distinctPdfLinks: uniqueUrls.length,
    activeSongs: songs.length,
    linkedSongRecords: linkedSongs.length,
    exactRows: sourceRows.filter(row => row.exact).length,
    ambiguousRows: sourceRows.filter(row => !row.exact && row.candidates.length > 0).length,
    unmatchedRows: sourceRows.filter(row => !row.exact && row.candidates.length === 0).length,
    localPdfFiles: storageFiles.length,
    validLocalPdfFiles: storageFiles.filter(entry => fileIsPdf(entry.name)).length,
    validLocalSongAssociations: validLocalAssociations.length,
    externalSongAssociations: externalAssociations.length,
    externalPdfLinksVerified: externalResults.filter(result => result.accessible).length,
    externalPdfLinksFailed: externalResults.filter(result => !result.accessible).length,
    associatedSongRecords: associatedSongIds.size,
    accessibleSongRecordsBySource: accessibleLinkedSongs.length,
    applicationRouteTested: Boolean(appBaseUrl),
    applicationRoutesPassed: routeResults?.filter(result => result.accessible).length ?? null,
    accessibleRowsInApplication: appBaseUrl
      ? sourceRows.filter(row => row.applicationAccessible).length
      : null,
    unresolvedRowsInApplication: appBaseUrl ? inaccessibleRows.length : null,
    localDownloadsAddedByVerifier: 0,
    localDownloadNote: 'Le vérificateur est en lecture seule : il contrôle les PDF stockés sans en télécharger.'
  };
  const report = {
    generatedAt: new Date().toISOString(),
    workbook: workbookPath,
    applicationBaseUrl: appBaseUrl?.toString() || null,
    summary,
    externalFailures: uniqueUrls
      .map((url, index) => ({ url, ...externalResults[index] }))
      .filter(result => !result.accessible),
    rows: sourceRows.map(row => ({
      sheet: row.sheet,
      row: row.row,
      category: row.category,
      title: row.title,
      author: row.author,
      originalUrl: row.originalUrl,
      localPdfFiles: row.localPdfFiles,
      songIds: row.songIds,
      associatedInDatabase: row.baseUrlMatches,
      externalCheck: row.externalCheck,
      applicationAccessible: row.applicationAccessible,
      routeDetails: row.routeDetails,
      status: row.state
    }))
  };
  fs.writeFileSync(path.resolve('PDF_LINK_CONTROL_REPORT.json'), JSON.stringify(report, null, 2));
  const markdown = [
    '# Contrôle exhaustif des partitions',
    '',
    `- Lignes Excel avec lien PDF : ${summary.rowsWithPdfLink}.`,
    `- URL distinctes : ${summary.distinctPdfLinks}.`,
    `- Chants actifs : ${summary.activeSongs}; fiches appariées exactement : ${summary.linkedSongRecords}.`,
    `- PDF locaux : ${summary.localPdfFiles}; signatures PDF valides : ${summary.validLocalPdfFiles}.`,
    `- Associations locales valides : ${summary.validLocalSongAssociations}.`,
    `- Associations externes sans PDF local : ${summary.externalSongAssociations}.`,
    `- Liens externes renvoyant une signature PDF : ${summary.externalPdfLinksVerified}/${uniqueUrls.length}.`,
    `- Fiches avec ressource locale ou externe associée : ${summary.associatedSongRecords}/${summary.linkedSongRecords}.`,
    `- Fiches accessibles par la source : ${summary.accessibleSongRecordsBySource}/${summary.linkedSongRecords}.`,
    `- Routes de l’application vérifiées : ${summary.applicationRouteTested ? `${summary.applicationRoutesPassed}/${linkedSongs.length}` : 'non testées (APP_BASE_URL absent)'}.`,
    `- Lignes entièrement accessibles depuis l’application : ${summary.accessibleRowsInApplication ?? 'non vérifiées'}/${sourceRows.length}.`,
    `- Téléchargements ajoutés par le vérificateur : 0. ${summary.localDownloadNote}`,
    '',
    '| Ligne Excel | Catégorie | Chant | Auteur | URL originale | PDF local | État vérifié |',
    '|---|---|---|---|---|---|---|'
  ];
  for (const row of report.rows) {
    const escape = value => String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
    markdown.push(`| ${escape(`${row.sheet}!${row.row}`)} | ${escape(row.category)} | ${escape(row.title)} | ${escape(row.author)} | ${escape(row.originalUrl)} | ${escape(row.localPdfFiles.join(', ') || '—')} | ${escape(row.status)} |`);
  }
  if (report.externalFailures.length) {
    markdown.push('', '## Liens externes qui ne renvoient pas un PDF', '');
    for (const failure of report.externalFailures) {
      markdown.push(`- ${failure.url} — HTTP ${failure.httpStatus ?? 'erreur'}; ${failure.contentType || 'type inconnu'}; ${failure.detail}.`);
    }
  }
  fs.writeFileSync(path.resolve('PDF_LINK_CONTROL_REPORT.md'), markdown.join('\n'));
  console.log(JSON.stringify(summary, null, 2));
  if (summary.ambiguousRows || summary.unmatchedRows) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
