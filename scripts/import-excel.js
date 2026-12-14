import ExcelJS from 'exceljs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';
import { createWriteStream } from 'node:fs';
import unzipper from 'unzipper';
import { sourceMarkerToTags } from '../src/liturgical-tags.js';

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(scriptPath), '..');
const MAX_ARCHIVE_ENTRY_SIZE = 100 * 1024 * 1024;
const MAX_ARCHIVE_SIZE = 1024 * 1024 * 1024;

const categoryMappings = new Map([
  ['chant d entree sortie', [
    { id: 'chant-entree', name: 'Chant d’entrée', kind: 'principal', sortOrder: 10 },
    { id: 'envoi', name: 'Envoi', kind: 'principal', sortOrder: 120 }
  ]],
  ['kyrie', [
    { id: 'kyrie', name: 'Kyrie / Prière pénitentielle', kind: 'principal', sortOrder: 20 }
  ]],
  ['priere penitentiel', [
    { id: 'kyrie', name: 'Kyrie / Prière pénitentielle', kind: 'principal', sortOrder: 20, folder: '03' }
  ]],
  ['gloire a dieu', [
    { id: 'gloria', name: 'Gloria', kind: 'principal', sortOrder: 30 }
  ]],
  ['alleluia', [
    { id: 'alleluia', name: 'Alléluia', kind: 'principal', sortOrder: 50, folder: '06' }
  ]],
  ['priere universelle', [
    { id: 'priere-universelle', name: 'Prière universelle', kind: 'principal', sortOrder: 60, folder: '07' }
  ]],
  ['offertoire', [
    { id: 'offertoire', name: 'Offertoire', kind: 'principal', sortOrder: 70, folder: '08' }
  ]],
  ['sanctus', [
    { id: 'sanctus', name: 'Sanctus', kind: 'principal', sortOrder: 80, folder: '09' }
  ]],
  ['anamnese', [
    { id: 'anamnese', name: 'Anamnèse', kind: 'principal', sortOrder: 90, folder: '10' }
  ]],
  ['rite de la paix', [
    { id: 'rite-paix', name: 'Rite de la Paix', kind: 'bonus', sortOrder: 190, folder: '11' }
  ]],
  ['notre pere', [
    { id: 'notre-pere', name: 'Notre Père chanté', kind: 'bonus', sortOrder: 150, folder: '12' }
  ]],
  ['agneau de dieu', [
    { id: 'agneau-dieu', name: 'Agneau de Dieu', kind: 'principal', sortOrder: 100, folder: '13' }
  ]],
  ['communion', [
    { id: 'communion', name: 'Communion', kind: 'principal', sortOrder: 110, folder: '14' }
  ]],
  ['actions de grace', [
    { id: 'action-grace', name: 'Action de grâce', kind: 'bonus', sortOrder: 140, folder: '15' }
  ]],
  ['priere scoute', [
    { id: 'chants-scouts', name: 'Chants scouts', kind: 'bonus', sortOrder: 160, folder: '16' }
  ]],
  ['promesse scoute', [
    { id: 'chants-scouts', name: 'Chants scouts', kind: 'bonus', sortOrder: 160 }
  ]],
  ['non classes', [
    { id: 'non-classes', name: 'Non classés', kind: 'bonus', sortOrder: 200 }
  ]]
]);

const folderHints = new Map([
  ['chant d entree sortie', '01'],
  ['kyrie', '02'],
  ['priere penitentiel', '03'],
  ['gloire a dieu', '04'],
  ['alleluia', '06'],
  ['priere universelle', '07'],
  ['offertoire', '08'],
  ['sanctus', '09'],
  ['anamnese', '10'],
  ['rite de la paix', '11'],
  ['notre pere', '12'],
  ['agneau de dieu', '13'],
  ['communion', '14'],
  ['actions de grace', '15'],
  ['priere scoute', '16'],
  ['promesse scoute', '16']
]);

function normalizeText(value) {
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
  for (const letter of letters) {
    number = number * 26 + letter.charCodeAt(0) - 64;
  }
  return number;
}

function parseCategoryBlocks(worksheet) {
  const merges = worksheet.model.merges || [];
  return merges
    .filter(range => /^[A-Z]+3:[A-Z]+3$/.test(range))
    .map(range => {
      const [startAddress, endAddress] = range.split(':');
      const start = columnNumber(startAddress.replace(/3$/, ''));
      const end = columnNumber(endAddress.replace(/3$/, ''));
      const width = end - start + 1;
      const hasMarker = width === 4;
      return {
        name: cellText(worksheet.getRow(3).getCell(start)),
        range,
        start,
        end,
        width,
        titleColumn: start + (hasMarker ? 1 : 0),
        markerColumn: hasMarker ? start : null,
        audioColumn: start + (hasMarker ? 2 : 1),
        pdfColumn: start + (hasMarker ? 3 : 2),
        layout: hasMarker ? 'marker/title/audio/pdf' : 'title/audio/pdf'
      };
    })
    .filter(block => block.name);
}

function hasCellContent(cell) {
  return Boolean(cellText(cell) || cellHyperlink(cell));
}

function isLinkLabel(value) {
  const normalized = normalizeText(value);
  return normalized === 'pdf' || normalized === 'ecouter';
}

function extractWorkbookData(workbookPath) {
  const workbook = new ExcelJS.Workbook();
  return workbook.xlsx.readFile(workbookPath).then(() => {
    const records = [];
    const orphanedRows = [];
    const worksheetReports = [];
    const unsupportedCategories = [];
    const unmatchedCategoryKeys = new Set();

    for (const worksheet of workbook.worksheets) {
      const blocks = parseCategoryBlocks(worksheet);
      worksheetReports.push({
        name: worksheet.name,
        state: worksheet.state,
        rowCount: worksheet.rowCount,
        columnCount: worksheet.columnCount,
        nonEmptyRowCount: worksheet.actualRowCount,
        blocks: blocks.map(({ name, range, layout }) => ({ name, range, layout }))
      });

      if (!blocks.length) {
        unsupportedCategories.push({
          sheet: worksheet.name,
          reason: 'Aucun bloc de catégorie fusionné sur la ligne 3.'
        });
        continue;
      }

      for (const block of blocks) {
        const categoryKey = normalizeText(block.name);
        if (!categoryMappings.has(categoryKey)) unmatchedCategoryKeys.add(`${worksheet.name}|${block.name}`);

        for (let rowNumber = 4; rowNumber <= worksheet.rowCount; rowNumber++) {
          const row = worksheet.getRow(rowNumber);
          const titleCell = row.getCell(block.titleColumn);
          const title = cellText(titleCell);
          const marker = block.markerColumn ? cellText(row.getCell(block.markerColumn)) : '';
          const audioCell = row.getCell(block.audioColumn);
          const pdfCell = row.getCell(block.pdfColumn);
          const audioUrl = cellHyperlink(audioCell);
          const pdfReference = cellHyperlink(pdfCell);
          const hasBlockContent = [titleCell, audioCell, pdfCell]
            .some(hasCellContent) || (block.markerColumn && hasCellContent(row.getCell(block.markerColumn)));

          if (!title || isLinkLabel(title)) {
            if (hasBlockContent) {
              orphanedRows.push({
                sheet: worksheet.name,
                row: rowNumber,
                category: block.name,
                titleCell: title || null,
                marker: marker || null,
                hasAudioLink: Boolean(audioUrl),
                hasPdfReference: Boolean(pdfReference),
                reason: 'Données présentes dans le bloc sans titre de chant exploitable.'
              });
            }
            continue;
          }

          records.push({
            sheet: worksheet.name,
            row: rowNumber,
            sourceCategory: block.name,
            categoryKey,
            title,
            marker: marker || null,
            audioUrl,
            pdfReference,
            targetCategories: categoryMappings.get(categoryKey) || null,
            expectedFolder: folderHints.get(categoryKey) || null
          });
        }
      }
    }

    const legend = [];
    for (let column = 1; column <= workbook.worksheets[0]?.columnCount; column++) {
      const cell = workbook.worksheets[0]?.getRow(1).getCell(column);
      if (hasCellContent(cell)) {
        legend.push({ address: cell.address, text: cellText(cell), hasLink: Boolean(cellHyperlink(cell)) });
      }
    }

    const duplicateMap = new Map();
    for (const record of records) {
      const key = `${record.sheet}|${record.categoryKey}|${normalizeText(record.title)}`;
      if (!duplicateMap.has(key)) duplicateMap.set(key, []);
      duplicateMap.get(key).push(record);
    }
    const duplicateGroups = [...duplicateMap.values()]
      .filter(group => group.length > 1)
      .map(group => ({
        sheet: group[0].sheet,
        category: group[0].sourceCategory,
        title: group[0].title,
        rows: group.map(record => ({
          row: record.row,
          marker: record.marker,
          hasDifferentPdfReference: group.some(other => other.pdfReference !== record.pdfReference)
        }))
      }));

    const audioMissing = records
      .filter(record => !record.audioUrl)
      .map(({ sheet, row, sourceCategory, title }) => ({ sheet, row, category: sourceCategory, title }));
    const invalidAudioLinks = records
      .filter(record => record.audioUrl && !isSafeAudioUrl(record.audioUrl))
      .map(({ sheet, row, sourceCategory, title }) => ({ sheet, row, category: sourceCategory, title }));

    return {
      workbookPath,
      workbookName: path.basename(workbookPath),
      worksheets: worksheetReports,
      categoryBlocks: worksheetReports.flatMap(sheet => sheet.blocks),
      legend,
      records,
      orphanedRows,
      duplicateGroups,
      audioMissing,
      invalidAudioLinks,
      unsupportedCategories: [...unmatchedCategoryKeys].map(value => {
        const [sheet, category] = value.split('|');
        return { sheet, category, reason: 'Catégorie source sans correspondance définie.' };
      }).concat(unsupportedCategories)
    };
  });
}

function isYouTubeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function isSafeAudioUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function safeArchivePath(entryPath) {
  const normalized = String(entryPath).replace(/\\/g, '/');
  const segments = normalized.split('/');
  return !normalized.startsWith('/') &&
    !/^[a-z]:/i.test(normalized) &&
    !segments.includes('..') &&
    !normalized.includes('\0');
}

async function inspectArchive(archivePath) {
  const directory = await unzipper.Open.file(archivePath);
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-import-'));
  const pdfEntries = [];
  const nonPdfEntries = [];
  const extractionErrors = [];
  let totalUncompressedSize = 0;

  try {
    for (const [index, entry] of directory.files.entries()) {
      const entryPath = String(entry.path || '');
      if (!safeArchivePath(entryPath)) {
        throw new Error(`Chemin dangereux dans l’archive : ${entryPath}`);
      }
      if (entry.type === 'Directory') continue;

      const size = Number(entry.uncompressedSize || 0);
      totalUncompressedSize += size;
      if (totalUncompressedSize > MAX_ARCHIVE_SIZE || size > MAX_ARCHIVE_ENTRY_SIZE) {
        extractionErrors.push({
          path: entryPath,
          reason: 'Limite de taille d’extraction dépassée.',
          size
        });
        continue;
      }

      if (path.posix.extname(entryPath).toLowerCase() !== '.pdf') {
        nonPdfEntries.push({ path: entryPath, size });
        continue;
      }

      const temporaryPath = path.join(temporaryDirectory, `entry-${index}.pdf`);
      try {
        await pipeline(entry.stream(), createWriteStream(temporaryPath, { flags: 'wx' }));
        const bytes = fs.readFileSync(temporaryPath);
        const header = bytes.subarray(0, Math.min(bytes.length, 1024)).toString('latin1');
        const tail = bytes.subarray(Math.max(0, bytes.length - 4096)).toString('latin1');
        const headerMatch = header.replace(/^\uFEFF/, '').trimStart().match(/^%PDF-(\d\.\d)/);
        const hasEofMarker = tail.includes('%%EOF');
        const hash = crypto.createHash('sha256').update(bytes).digest('hex');
        pdfEntries.push({
          archivePath: entryPath.replace(/\\/g, '/'),
          baseName: path.posix.basename(entryPath, path.posix.extname(entryPath)),
          normalizedBaseName: normalizeText(path.posix.basename(entryPath, path.posix.extname(entryPath))),
          size: bytes.length,
          temporaryPath,
          valid: Boolean(headerMatch && hasEofMarker),
          pdfVersion: headerMatch?.[1] || null,
          hasEofMarker,
          sha256: hash,
          invalidReason: !headerMatch
            ? 'Le contenu ne commence pas par une signature PDF ; fichier possiblement HTML ou autre format.'
            : !hasEofMarker ? 'Marqueur de fin PDF %%EOF absent.' : null
        });
      } catch (error) {
        extractionErrors.push({ path: entryPath, reason: error.message, size });
      }
    }
  } catch (error) {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
    throw error;
  }

  return {
    archivePath,
    archiveName: path.basename(archivePath),
    entryCount: directory.files.length,
    totalUncompressedSize,
    pdfEntries,
    nonPdfEntries,
    extractionErrors,
    temporaryDirectory
  };
}

function editDistance(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
    let diagonal = previous[0];
    previous[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
      const oldValue = previous[rightIndex];
      previous[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + 1,
        diagonal + (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1)
      );
      diagonal = oldValue;
    }
  }
  return previous[right.length];
}

function similarity(left, right) {
  if (!left || !right) return 0;
  const length = Math.max(left.length, right.length);
  const edit = 1 - editDistance(left, right) / length;
  const leftTokens = new Set(left.split(' ').filter(token => token.length > 2));
  const rightTokens = new Set(right.split(' ').filter(token => token.length > 2));
  const intersection = [...leftTokens].filter(token => rightTokens.has(token)).length;
  const union = new Set([...leftTokens, ...rightTokens]).size;
  const tokens = union ? intersection / union : 0;
  return Math.max(edit, tokens * 0.9);
}

function expectedFolderMatches(entry, expectedFolder) {
  if (!expectedFolder) return false;
  const folders = entry.archivePath.split('/').slice(0, -1);
  return folders.some(folder => folder.startsWith(`${expectedFolder} -`));
}

function bestSuggestions(name, candidates, limit = 3) {
  return candidates
    .map(candidate => ({
      candidate,
      score: similarity(name, candidate.normalizedBaseName)
    }))
    .filter(item => item.score >= 0.45)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(item => ({ path: item.candidate.archivePath, score: Number(item.score.toFixed(3)) }));
}

function matchRecords(workbookData, archiveData) {
  const matchedArchivePaths = new Set();
  const issues = {
    exactMatches: [],
    invalidPdfMatches: [],
    ambiguousMatches: [],
    unmatchedRecords: [],
    sourceRows: []
  };

  for (const record of workbookData.records) {
    const exact = archiveData.pdfEntries.filter(pdf => pdf.normalizedBaseName === normalizeText(record.title));
    let selected = null;
    let status = 'unmatched';
    let candidates = exact;

    if (exact.length > 1 && record.expectedFolder) {
      const folderMatches = exact.filter(pdf => expectedFolderMatches(pdf, record.expectedFolder));
      if (folderMatches.length === 1) {
        selected = folderMatches[0];
        status = 'exact-by-category-folder';
      }
    } else if (exact.length === 1) {
      selected = exact[0];
      status = 'exact';
    }

    if (!selected && exact.length > 1) {
      status = 'ambiguous-exact';
      issues.ambiguousMatches.push({
        sheet: record.sheet,
        row: record.row,
        category: record.sourceCategory,
        title: record.title,
        candidates: exact.map(pdf => ({
          path: pdf.archivePath,
          validPdf: pdf.valid,
          categoryFolderMatch: expectedFolderMatches(pdf, record.expectedFolder)
        }))
      });
    } else if (!selected) {
      candidates = bestSuggestions(record.title, archiveData.pdfEntries).map(suggestion => ({
        archivePath: suggestion.path,
        score: suggestion.score
      }));
      issues.unmatchedRecords.push({
        sheet: record.sheet,
        row: record.row,
        category: record.sourceCategory,
        title: record.title,
        suggestions: candidates
      });
    }

    if (selected) {
      matchedArchivePaths.add(selected.archivePath);
      if (!selected.valid) {
        status = 'invalid-pdf';
        issues.invalidPdfMatches.push({
          sheet: record.sheet,
          row: record.row,
          category: record.sourceCategory,
          title: record.title,
          pdf: selected.archivePath,
          reason: selected.invalidReason
        });
      } else {
        issues.exactMatches.push({
          sheet: record.sheet,
          row: record.row,
          category: record.sourceCategory,
          title: record.title,
          pdf: selected.archivePath,
          method: status
        });
      }
      record.matchedPdf = selected;
    }

    record.matchStatus = status;
    record.importedSongIds = [];
    issues.sourceRows.push(record);
  }

  const duplicateHashes = new Map();
  for (const pdf of archiveData.pdfEntries) {
    if (!duplicateHashes.has(pdf.sha256)) duplicateHashes.set(pdf.sha256, []);
    duplicateHashes.get(pdf.sha256).push(pdf.archivePath);
  }
  const identicalPdfGroups = [...duplicateHashes.values()].filter(paths => paths.length > 1);
  const unmatchedPdfEntries = archiveData.pdfEntries
    .filter(pdf => !matchedArchivePaths.has(pdf.archivePath))
    .map(pdf => ({
      path: pdf.archivePath,
      validPdf: pdf.valid,
      size: pdf.size,
      suggestions: bestSuggestions(pdf.normalizedBaseName, workbookData.records.map(record => ({
        normalizedBaseName: normalizeText(record.title),
        archivePath: `${record.sheet}!row ${record.row} — ${record.sourceCategory}`
      })))
    }));

  return { ...issues, matchedArchivePaths, identicalPdfGroups, unmatchedPdfEntries };
}

function duplicateSourceGroups(records) {
  const groups = new Map();
  for (const record of records) {
    const key = `${record.sheet}|${record.categoryKey}|${normalizeText(record.title)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return [...groups.values()]
    .filter(group => group.length > 1)
    .map(group => ({
      sheet: group[0].sheet,
      category: group[0].sourceCategory,
      title: group[0].title,
      rows: group.map(record => ({
        row: record.row,
        marker: record.marker,
        pdfReferencePresent: Boolean(record.pdfReference)
      }))
    }));
}

function summarize(report) {
  const rows = report.sourceRows;
  const importedRows = rows.filter(row => row.importedSongIds.length);
  const rowsWithPartition = rows.filter(row => row.importedSongIds.length && row.matchedPdf?.valid);
  return {
    sourceSongRows: rows.length,
    exactPdfMatches: report.exactMatches.length,
    importableSourceRows: rowsWithPartition.length,
    importedSourceRows: importedRows.length,
    importedSongRecords: importedRows.reduce((count, row) => count + row.importedSongIds.length, 0),
    importedWithoutPartition: importedRows
      .filter(row => !row.matchedPdf?.valid)
      .reduce((count, row) => count + row.importedSongIds.length, 0),
    invalidPdfMatches: report.invalidPdfMatches.length,
    ambiguousMatches: report.ambiguousMatches.length,
    unmatchedSourceRows: report.unmatchedRecords.length,
    orphanPdfFiles: report.unmatchedPdfEntries.length,
    nonPdfArchiveFiles: report.archive.nonPdfEntries.length,
    invalidPdfFiles: report.archive.pdfEntries.filter(pdf => !pdf.valid).length,
    duplicateExcelGroups: report.workbook.duplicateGroups.length,
    duplicatePdfContentGroups: report.identicalPdfGroups.length,
    missingAudioLinks: report.workbook.audioMissing.length,
    nonYoutubeAudioLinks: rows.filter(row => row.audioUrl && isSafeAudioUrl(row.audioUrl) && !isYouTubeUrl(row.audioUrl)).length
  };
}

function safeReportSource(report) {
  return {
    generatedAt: report.generatedAt,
    mode: report.mode,
    productionImport: report.productionImport,
    summary: report.summary,
    importResult: report.importResult,
    workbook: {
      name: report.workbook.workbookName,
      worksheets: report.workbook.worksheets,
      categoryBlocks: report.workbook.categoryBlocks,
      legend: report.workbook.legend,
      orphanedRows: report.workbook.orphanedRows,
      duplicateGroups: report.workbook.duplicateGroups,
      audioMissing: report.workbook.audioMissing,
      invalidAudioLinks: report.workbook.invalidAudioLinks,
      unsupportedCategories: report.workbook.unsupportedCategories,
      records: report.workbook.records.map(record => ({
        sheet: record.sheet,
        row: record.row,
        sourceCategory: record.sourceCategory,
        title: record.title,
        marker: record.marker,
        audioLinkPresent: Boolean(record.audioUrl),
        audioReference: record.audioUrl || null,
        audioLinkSupported: record.audioUrl ? isSafeAudioUrl(record.audioUrl) : null,
        audioLinkIsYouTube: record.audioUrl ? isYouTubeUrl(record.audioUrl) : null,
        pdfReferencePresent: Boolean(record.pdfReference),
        pdfReference: record.pdfReference || null,
        mappedCategories: record.targetCategories?.map(category => category.name) || [],
        matchStatus: record.matchStatus,
        matchedPdf: record.matchedPdf?.archivePath || null,
        importedWithoutPartition: Boolean(record.importedSongIds.length && !record.matchedPdf?.valid),
        importedSongIds: record.importedSongIds,
        suggestions: record.matchStatus === 'unmatched'
          ? report.unmatchedRecords.find(item => item.row === record.row && item.title === record.title)?.suggestions || []
          : []
      }))
    },
    archive: {
      name: report.archive.archiveName,
      entryCount: report.archive.entryCount,
      totalUncompressedSize: report.archive.totalUncompressedSize,
      pdfEntries: report.archive.pdfEntries.map(pdf => ({
        path: pdf.archivePath,
        size: pdf.size,
        valid: pdf.valid,
        pdfVersion: pdf.pdfVersion,
        invalidReason: pdf.invalidReason,
        sha256: pdf.sha256
      })),
      nonPdfEntries: report.archive.nonPdfEntries,
      extractionErrors: report.archive.extractionErrors
    },
    duplicateSourceGroups: report.duplicateSourceGroups,
    exactMatches: report.exactMatches,
    invalidPdfMatches: report.invalidPdfMatches,
    ambiguousMatches: report.ambiguousMatches,
    unmatchedRecords: report.unmatchedRecords,
    unmatchedPdfEntries: report.unmatchedPdfEntries,
    identicalPdfGroups: report.identicalPdfGroups
  };
}

function markdownReport(report) {
  const summary = report.summary;
  const lines = [
    '# Rapport de migration initiale — bibliothèque de chants',
    '',
    `Rapport généré le ${report.generatedAt}. ${report.productionImport ? 'Un import de production a été exécuté.' : 'Aucune donnée de production n’a été importée.'}`,
    '',
    '## Sources analysées',
    '',
    `- Classeur : \`${report.workbook.workbookName}\``,
    `- Archive : \`${report.archive.archiveName}\``,
    `- Feuille(s) : ${report.workbook.worksheets.map(sheet => `\`${sheet.name}\` (${sheet.rowCount} lignes, ${sheet.columnCount} colonnes)`).join(', ')}`,
    `- Blocs de catégories : ${report.workbook.categoryBlocks.length}; lignes de chants : ${summary.sourceSongRows}.`,
    '- Disposition constatée : blocs fusionnés sur la ligne 3 ; quatre colonnes (marqueur, titre, lien audio, lien PDF) ou trois (titre, lien audio, lien PDF).',
    `- Extraction temporaire de l’archive : ${report.archive.pdfEntries.length} entrées PDF lues ; erreurs d’extraction : ${report.archive.extractionErrors.length}.`,
    '- Le classeur ne fournit ni colonnes auteur/compositeur ni paroles ; les paroles ne sont pas inventées et restent nulles.',
    '- Les marqueurs de couleur sont convertis selon la légende du classeur en associations liturgiques persistantes ; le marqueur source reste conservé dans les métadonnées.',
    '',
    '## Résultat de l’analyse et de l’import',
    '',
    '| Mesure | Résultat |',
    '|---|---:|',
    `| Lignes de chants trouvées | ${summary.sourceSongRows} |`,
    `| Associations exactes avec un PDF | ${summary.exactPdfMatches} |`,
    `| Lignes avec partition PDF certaine et valide | ${summary.importableSourceRows} |`,
    `| Lignes source importées | ${summary.importedSourceRows} |`,
    `| Enregistrements créés | ${summary.importedSongRecords} |`,
    `| Enregistrements sans partition (correspondance incertaine/invalide) | ${summary.importedWithoutPartition} |`,
    `| Associations menant à un fichier PDF invalide | ${summary.invalidPdfMatches} |`,
    `| Lignes Excel sans association PDF exacte | ${summary.unmatchedSourceRows} |`,
    `| Correspondances exactes ambiguës | ${summary.ambiguousMatches} |`,
    `| PDF sans association exacte retenue | ${summary.orphanPdfFiles} |`,
    `| Fichiers PDF dans l’archive | ${report.archive.pdfEntries.length} (${report.archive.pdfEntries.filter(pdf => pdf.valid).length} signatures PDF valides) |`,
    `| Fichiers non PDF dans l’archive | ${summary.nonPdfArchiveFiles} |`,
    `| Liens audio absents / externes à YouTube | ${summary.missingAudioLinks} / ${summary.nonYoutubeAudioLinks} |`,
    '',
    `### Résultat de validation ${report.productionImport ? 'de l’import définitif' : 'temporaire'}`,
    '',
    report.importResult
      ? `- Destination : **${report.importResult.databasePath}** (${report.importResult.productionImport ? 'production' : 'temporaire'}).`
      : '- Aucun enregistrement exécuté (analyse seule).',
    report.importResult
      ? `- Contrôles des associations chant/catégorie/fichier : **${report.importResult.verifiedSongRecords}/${report.importResult.createdSongRecords} réussis**.`
      : '',
    report.importResult
      ? '- Tous les enregistrements source pris en charge conservent le marqueur brut, les liens d’origine, la feuille/ligne Excel et les références de partition. Les suggestions de PDF incertaines ne sont jamais appliquées; les doublons Excel restent distincts.'
      : '',
    '',
    '## Répartition par catégorie source',
    '',
    '| Bloc Excel | Lignes | Catégorie(s) cible(s) |',
    '|---|---:|---|',
    ...report.workbook.categoryBlocks.map(block => {
      const key = normalizeText(block.name);
      const targets = categoryMappings.get(key)?.map(category => category.name).join(' ; ') || 'À corriger';
      const count = report.workbook.records.filter(record => record.categoryKey === key).length;
      return `| ${escapeTable(block.name)} | ${count} | ${escapeTable(targets)} |`;
    }),
    '',
    '## Anomalies à corriger ou confirmer avant production',
    ''
  ];

  if (report.archive.pdfEntries.some(pdf => !pdf.valid)) {
    lines.push('### Fichiers `.pdf` dont le contenu n’est pas un PDF valide', '');
    for (const pdf of report.archive.pdfEntries.filter(item => !item.valid)) {
      lines.push(`- \`${pdf.archivePath}\` (${pdf.size} octets) — ${pdf.invalidReason}`);
    }
    lines.push('');
  }

  if (report.duplicateSourceGroups.length) {
    lines.push('### Doublons possibles dans le classeur — conservés sans fusion', '');
    for (const group of report.duplicateSourceGroups) {
      lines.push(`- ${escapeTable(group.category)} — **${escapeTable(group.title)}** : lignes ${group.rows.map(row => `${row.row}${row.marker ? ` [${escapeTable(row.marker)}]` : ''}`).join(', ')}.`);
    }
    lines.push('');
  }

  if (report.workbook.audioMissing.length) {
    lines.push('### Lien audio absent', '');
    for (const item of report.workbook.audioMissing) {
      lines.push(`- ${escapeTable(item.category)} — ${escapeTable(item.title)} (ligne ${item.row}).`);
    }
    lines.push('');
  }

  if (report.workbook.invalidAudioLinks.length) {
    lines.push('### Liens audio invalides', '');
    for (const item of report.workbook.invalidAudioLinks) {
      lines.push(`- ${escapeTable(item.category)} — ${escapeTable(item.title)} (ligne ${item.row}).`);
    }
    lines.push('');
  }

  const externalAudioRows = report.sourceRows.filter(record =>
    record.audioUrl && isSafeAudioUrl(record.audioUrl) && !isYouTubeUrl(record.audioUrl)
  );
  if (externalAudioRows.length) {
    lines.push('### Liens audio externes à YouTube — conservés', '');
    for (const record of externalAudioRows) {
      lines.push(`- ${escapeTable(record.sourceCategory)} — ${escapeTable(record.title)} (ligne ${record.row}).`);
    }
    lines.push('');
  }

  if (report.workbook.orphanedRows.length) {
    lines.push('### Cellules de données sans titre exploitable', '');
    for (const item of report.workbook.orphanedRows) {
      lines.push(`- ${escapeTable(item.category)} — ligne ${item.row} (${item.reason}; PDF ${item.hasPdfReference ? 'présent' : 'absent'}).`);
    }
    lines.push('');
  }

  if (report.workbook.unsupportedCategories.length) {
    lines.push('### Catégories source non prises en charge', '');
    for (const item of report.workbook.unsupportedCategories) {
      lines.push(`- ${escapeTable(item.category || item.sheet)} — ${item.reason}`);
    }
    lines.push('');
  }

  if (report.ambiguousMatches.length) {
    lines.push('### Correspondances exactes ambiguës — non importées', '');
    for (const item of report.ambiguousMatches) {
      lines.push(`- ${escapeTable(item.category)} — **${escapeTable(item.title)}** (ligne ${item.row}) : ${item.candidates.map(candidate => `\`${candidate.path}\`${candidate.validPdf ? '' : ' (PDF invalide)'}`).join('; ')}.`);
    }
    lines.push('');
  }

  if (report.unmatchedRecords.length) {
    lines.push('### Chants sans correspondance exacte — importés sans partition', '');
    for (const item of report.unmatchedRecords) {
      const suggestions = item.suggestions.length
        ? ` Suggestions non appliquées : ${item.suggestions.map(candidate => `\`${candidate.archivePath}\` (${candidate.score})`).join('; ')}.`
        : '';
      lines.push(`- ${escapeTable(item.category)} — **${escapeTable(item.title)}** (ligne ${item.row}) : conservé sans partition.${suggestions}`);
    }
    lines.push('');
  }

  lines.push(
    '## Correspondances retenues par nom exact',
    '',
    '| Feuille / ligne | Catégorie source | Chant | PDF dans l’archive | État |',
    '|---|---|---|---|---|'
  );
  for (const item of report.sourceRows.filter(row => row.matchedPdf)) {
    lines.push(`| ${escapeTable(item.sheet)}!${item.row} | ${escapeTable(item.sourceCategory)} | ${escapeTable(item.title)} | \`${item.matchedPdf.archivePath}\` | ${item.matchStatus === 'invalid-pdf' ? 'PDF invalide — non importé' : item.importedSongIds.length ? `Importé (${item.importedSongIds.length} catégorie(s))` : 'Match exact'} |`);
  }
  lines.push('');

  if (report.unmatchedPdfEntries.length) {
    lines.push('## Fichiers PDF sans correspondance exacte retenue', '');
    for (const item of report.unmatchedPdfEntries) {
      const suggestions = item.suggestions.length
        ? ` — suggestions : ${item.suggestions.map(candidate => `${escapeTable(candidate.path)} (${candidate.score})`).join('; ')}`
        : '';
      lines.push(`- \`${item.path}\`${item.validPdf ? '' : ' (contenu PDF invalide)'}${suggestions}`);
    }
    lines.push('');
  }

  if (report.archive.nonPdfEntries.length) {
    lines.push('## Fichiers non PDF de l’archive — non importés', '');
    for (const item of report.archive.nonPdfEntries) {
      lines.push(`- \`${item.path}\` (${item.size} octets).`);
    }
    lines.push('');
  }

  if (report.identicalPdfGroups.length) {
    lines.push('## Fichiers PDF au contenu identique — non fusionnés', '');
    for (const group of report.identicalPdfGroups) lines.push(`- ${group.map(file => `\`${file}\``).join(' ; ')}.`);
    lines.push('');
  }

  lines.push(
    '## Décision de migration',
    '',
    'Toutes les lignes Excel prises en charge sont importées même sans partition. Seules les associations PDF exactes, non ambiguës et validées sont retenues; les suggestions floues ne sont jamais appliquées. Les partitions manquantes ou invalides restent absentes et sont recensées ci-dessus. Les doublons restent des enregistrements distincts.',
    ''
  );
  return lines.filter((line, index) => line !== '' || lines[index - 1] !== '').join('\n');
}

function escapeTable(value) {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function ensureTargetCategory(db, targetCategory, createdCategories) {
  const byId = db.prepare('SELECT id, name FROM categories WHERE id = ?').get(targetCategory.id);
  if (byId) return byId;
  const byName = db.prepare('SELECT id, name FROM categories').all()
    .find(category => normalizeText(category.name) === normalizeText(targetCategory.name));
  if (byName) return byName;
  db.prepare('INSERT INTO categories (id, name, kind, sort_order, active) VALUES (?, ?, ?, ?, 1)')
    .run(targetCategory.id, targetCategory.name, targetCategory.kind, targetCategory.sortOrder);
  createdCategories.push(targetCategory.name);
  return { id: targetCategory.id, name: targetCategory.name };
}

function importSourceRecords(report, dataDirectory, storageDirectory, allowProduction) {
  const resolvedData = path.resolve(dataDirectory);
  const resolvedStorage = path.resolve(storageDirectory);
  const productionData = path.resolve(projectRoot, 'data');
  const productionStorage = path.resolve(projectRoot, 'storage');
  const isProductionPath = [resolvedData, resolvedStorage].some(destination =>
    [productionData, productionStorage].some(production =>
      destination.toLowerCase() === production.toLowerCase())
  );
  const productionDestinationsSelected =
    resolvedData.toLowerCase() === productionData.toLowerCase() &&
    resolvedStorage.toLowerCase() === productionStorage.toLowerCase();
  if (isProductionPath && (!allowProduction || !productionDestinationsSelected)) {
    throw new Error('Destination data/storage de production refusée. Le contrôle explicite --allow-production est requis.');
  }

  fs.mkdirSync(resolvedData, { recursive: true });
  fs.mkdirSync(resolvedStorage, { recursive: true });
  process.env.DATA_DIR = resolvedData;

  return import('../src/database.js').then(async ({ createDatabase, db }) => {
    await createDatabase();
    const existingCount = db.prepare('SELECT COUNT(*) AS count FROM songs').get().count;
    if (existingCount > 0) {
      throw new Error(`La base de destination contient déjà ${existingCount} chants ; import initial annulé pour éviter un doublon.`);
    }

    const createdCategories = [];
    const now = new Date().toISOString();
    let createdSongRecords = 0;
    let importedSourceRows = 0;
    const verification = [];

    for (const record of report.sourceRows) {
      if (!record.targetCategories?.length) continue;

      const targets = record.targetCategories.map(target => {
        const category = ensureTargetCategory(db, target, createdCategories);
        return { source: target, database: category };
      });
      for (const target of targets) {
        const id = crypto.randomUUID();
        const filename = record.matchedPdf?.valid ? `${id}.pdf` : '';
        if (filename) {
          const destination = path.join(resolvedStorage, filename);
          fs.copyFileSync(record.matchedPdf.temporaryPath, destination, fs.constants.COPYFILE_EXCL);
        }
        const sourceMetadata = JSON.stringify({
          workbook: report.workbook.workbookName,
          sheet: record.sheet,
          row: record.row,
          sourceCategory: record.sourceCategory,
          sourceColorMarker: record.marker,
          importedCategory: target.database.name,
          sourcePdfReference: record.pdfReference,
          sourceAudioReference: record.audioUrl,
          sourcePdfMatchStatus: record.matchStatus,
          sourceMatchedPdfPath: record.matchedPdf?.archivePath || null,
          sourcePdfSuggestions: record.matchStatus === 'unmatched'
            ? report.unmatchedRecords.find(item => item.row === record.row && item.title === record.title)?.suggestions || []
            : [],
          noPartitionReason: filename ? null : record.matchStatus === 'invalid-pdf'
            ? 'La correspondance exacte désigne un fichier PDF invalide.'
            : 'Aucune correspondance PDF exacte et non ambiguë n’a été retenue.'
        });
        const sourceIdentity = crypto.createHash('sha256')
          .update(JSON.stringify([report.workbook.workbookName, record.sheet, record.row, record.sourceCategory]))
          .digest('hex');
        db.prepare(`
          INSERT INTO songs
            (id, title, author, composer, category_id, pdf_filename, lyrics, audio_url, youtube_url,
             validation_status, active, created_at, updated_at, liturgical_tags, source_metadata, source_identity)
          VALUES (?, ?, NULL, NULL, ?, ?, NULL, ?, ?, 'draft', 1, ?, ?, ?, ?, ?)
        `).run(
          id,
          record.title,
          target.database.id,
          filename,
          record.audioUrl && isSafeAudioUrl(record.audioUrl) ? record.audioUrl : null,
          record.audioUrl && isYouTubeUrl(record.audioUrl) ? record.audioUrl : null,
          now,
          now,
          JSON.stringify(sourceMarkerToTags(record.marker)),
          sourceMetadata,
          sourceIdentity
        );
        record.importedSongIds.push(id);
        verification.push({
          id,
          expectedTitle: record.title,
          expectedCategory: target.database.id,
          expectedFilename: filename,
          expectedTags: JSON.stringify(sourceMarkerToTags(record.marker)),
          expectedAudio: record.audioUrl && isSafeAudioUrl(record.audioUrl) ? record.audioUrl : null,
          expectedYoutube: record.audioUrl && isYouTubeUrl(record.audioUrl) ? record.audioUrl : null,
          expectedSourceRow: record.row,
          expectedSourceIdentity: sourceIdentity,
          expectedLyrics: null,
          expectedPdfHash: record.matchedPdf?.valid ? record.matchedPdf.sha256 : null
        });
        createdSongRecords++;
      }
      importedSourceRows++;
    }

    for (const expected of verification) {
      const song = db.prepare('SELECT * FROM songs WHERE id = ?').get(expected.id);
      if (!song) throw new Error(`Enregistrement importé introuvable : ${expected.id}`);
      if (song.title !== expected.expectedTitle ||
        song.category_id !== expected.expectedCategory ||
        song.pdf_filename !== expected.expectedFilename ||
        song.lyrics !== expected.expectedLyrics ||
        song.liturgical_tags !== expected.expectedTags) {
        throw new Error(`Métadonnées incohérentes après import pour le chant ${expected.id}.`);
      }
      if (expected.expectedPdfHash) {
        const filePath = path.join(resolvedStorage, song.pdf_filename);
        if (!fs.existsSync(filePath)) throw new Error(`Partition manquante après import : ${filePath}`);
        const fileHash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
        if (fileHash !== expected.expectedPdfHash) throw new Error(`Partition mal associée pour le chant ${expected.id}.`);
      } else if (song.pdf_filename !== '') {
        throw new Error(`Une partition incertaine a été associée au chant ${expected.id}.`);
      }
      if (song.youtube_url !== expected.expectedYoutube) throw new Error(`Lien audio mal associé pour le chant ${expected.id}.`);
      const metadata = JSON.parse(song.source_metadata);
      if (metadata.row !== expected.expectedSourceRow || !metadata.sourceCategory || !metadata.importedCategory) {
        throw new Error(`Traçabilité Excel absente pour le chant ${expected.id}.`);
      }
      if (song.audio_url !== expected.expectedAudio) {
        throw new Error(`Lien audio mal associé pour le chant ${expected.id}.`);
      }
      if (song.source_identity !== expected.expectedSourceIdentity) {
        throw new Error(`Identité source mal associée pour le chant ${expected.id}.`);
      }
    }

    return {
      databasePath: 'Base créée dans le dossier --data-dir explicitement fourni.',
      storagePath: 'Partitions copiées dans le dossier --storage-dir explicitement fourni.',
      productionImport: isProductionPath,
      createdCategories,
      importedSourceRows,
      createdSongRecords,
      verifiedSongRecords: verification.length,
      skippedSourceRows: report.sourceRows.length - importedSourceRows,
      songsWithoutPartition: verification.filter(item => !item.expectedPdfHash).length
    };
  });
}

function parseArguments(argv) {
  const options = { execute: false, allowProduction: false, help: false };
  const booleanOptions = new Set(['execute', 'allow-production', 'help']);
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (!argument.startsWith('--')) throw new Error(`Argument inattendu : ${argument}`);
    const key = argument.slice(2);
    if (booleanOptions.has(key)) {
      options[key === 'allow-production' ? 'allowProduction' : key] = true;
      continue;
    }
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Valeur manquante pour ${argument}.`);
    options[key.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())] = value;
    index++;
  }
  return options;
}

function usage() {
  return [
    'Usage : node scripts/import-excel.js --workbook <fichier.xlsx> --pdf-zip <partitions.zip>',
    '       [--execute --data-dir <dossier> --storage-dir <dossier>]',
    '       [--report <rapport.json>] [--markdown <rapport.md>] [--allow-production]',
    'Sans --execute, le script analyse les sources et ne crée aucune base ni partition.',
    '--execute importe toutes les lignes prises en charge dans une base sans chants existants; seuls les PDF exacts, non ambigus et valides sont liés.',
    '--allow-production est obligatoire pour cibler explicitement les dossiers data/ et storage/ du projet.'
  ].join('\n');
}

export async function runImport(options) {
  const workbookPath = path.resolve(options.workbook);
  const archivePath = path.resolve(options.pdfZip);
  if (!fs.existsSync(workbookPath)) throw new Error(`Classeur introuvable : ${workbookPath}`);
  if (!fs.existsSync(archivePath)) throw new Error(`Archive ZIP introuvable : ${archivePath}`);
  if (options.execute && (!options.dataDir || !options.storageDir)) {
    throw new Error('--data-dir et --storage-dir sont requis avec --execute.');
  }

  const reportPath = path.resolve(options.report || path.join(projectRoot, 'IMPORT_REPORT.json'));
  const markdownPath = path.resolve(options.markdown || path.join(projectRoot, 'IMPORT_REPORT.md'));
  const workbook = await extractWorkbookData(workbookPath);
  const archive = await inspectArchive(archivePath);
  try {
    const matching = matchRecords(workbook, archive);
    const report = {
      generatedAt: new Date().toISOString(),
      mode: options.execute ? 'temporary-or-explicit-import' : 'analysis-only',
      productionImport: false,
      workbook,
      archive,
      ...matching,
      duplicateSourceGroups: workbook.duplicateGroups,
      importResult: null
    };

    if (options.execute) {
      report.importResult = await importSourceRecords(
        report,
        options.dataDir,
        options.storageDir,
        options.allowProduction
      );
      report.productionImport = report.importResult.productionImport;
    }

    report.summary = summarize(report);
    const serializableReport = safeReportSource(report);
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.mkdirSync(path.dirname(markdownPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(serializableReport, null, 2), 'utf8');
    fs.writeFileSync(markdownPath, markdownReport(report), 'utf8');
    return { report: serializableReport, reportPath, markdownPath };
  } finally {
    fs.rmSync(archive.temporaryDirectory, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  try {
    const options = parseArguments(process.argv.slice(2));
    if (options.help) {
      console.log(usage());
    } else {
      const result = await runImport(options);
      const summary = result.report.summary;
      console.log(`Analyse : ${summary.sourceSongRows} lignes Excel, ${summary.exactPdfMatches} correspondances exactes, ${summary.invalidPdfFiles} PDF invalides.`);
      if (result.report.importResult) {
        console.log(`Import ${result.report.importResult.productionImport ? 'production' : 'temporaire'} : ${result.report.importResult.createdSongRecords} enregistrements, ${result.report.importResult.verifiedSongRecords} vérifiés, ${result.report.importResult.songsWithoutPartition} sans partition.`);
      } else {
        console.log('Mode analyse seule : aucune base et aucune partition n’ont été créées.');
      }
      console.log(`Rapport détaillé : ${result.markdownPath}`);
      console.log(`Rapport JSON : ${result.reportPath}`);
    }
  } catch (error) {
    console.error(`Import Excel interrompu : ${error.message}`);
    process.exitCode = 1;
  }
}
