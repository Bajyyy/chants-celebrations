import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { spawnSync } from 'node:child_process';
import ExcelJS from 'exceljs';
import { ZipArchive } from 'archiver';
import initSqlJs from 'sql.js';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function createWorkbook(filePath) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Index');
  worksheet.mergeCells('A3:D3');
  worksheet.getCell('A3').value = 'Chant d’entrée/sortie';
  worksheet.mergeCells('E3:G3');
  worksheet.getCell('E3').value = 'Prière Scoute';
  worksheet.mergeCells('H3:K3');
  worksheet.getCell('H3').value = 'Non classés';

  const rows = [
    ['🟢', 'Chant exact', { text: 'Écouter', hyperlink: 'https://www.youtube.com/watch?v=abc123' }, { text: 'PDF', hyperlink: 'https://drive.google.com/file/d/example/view' }],
    ['🟡', 'Chant exact', { text: 'Écouter', hyperlink: 'https://www.chantonseneglise.fr/chant/example' }, { text: 'PDF', hyperlink: 'https://drive.google.com/file/d/example-duplicate/view' }],
    ['🔴', 'PDF invalide', { text: 'Écouter', hyperlink: 'https://www.youtube.com/watch?v=invalid' }, { text: 'PDF', hyperlink: 'https://drive.google.com/file/d/invalid/view' }]
  ];
  rows.forEach((row, index) => {
    const rowNumber = index + 4;
    row.forEach((value, indexInRow) => {
      worksheet.getRow(rowNumber).getCell(indexInRow + 1).value = value;
    });
  });
  worksheet.getCell('E4').value = 'Prière scoute';
  worksheet.getCell('F4').value = { text: 'Écouter', hyperlink: 'https://www.youtube.com/watch?v=scout123' };
  worksheet.getCell('G4').value = { text: 'PDF', hyperlink: 'https://drive.google.com/file/d/scout/view' };
  worksheet.getCell('H4').value = '⚪';
  worksheet.getCell('I4').value = 'Chant sans correspondance';
  worksheet.getCell('J4').value = { text: 'Écouter', hyperlink: 'https://www.youtube.com/watch?v=other123' };
  worksheet.getCell('K4').value = { text: 'PDF', hyperlink: 'https://drive.google.com/file/d/other/view' };
  await workbook.xlsx.writeFile(filePath);
}

async function createArchive(filePath) {
  const archive = new ZipArchive({ zlib: { level: 9 } });
  const output = fs.createWriteStream(filePath);
  const closed = once(output, 'close');
  archive.on('error', error => output.destroy(error));
  archive.pipe(output);
  archive.append(Buffer.from('%PDF-1.4\nfixture\n%%EOF\n'), {
    name: 'Chants/01 - chant d_entrée_sortie/Chant exact.pdf'
  });
  archive.append(Buffer.from('%PDF-1.7\nscout\n%%EOF\n'), {
    name: 'Chants/16 - Prière Scoute/Prière scoute.pdf'
  });
  archive.append(Buffer.from('<html>not a PDF</html>'), {
    name: 'Chants/01 - chant d_entrée_sortie/PDF invalide.pdf'
  });
  archive.append(Buffer.from('%PDF-1.5\norphan\n%%EOF\n'), {
    name: 'Chants/14 - Communion/Partition hors index.pdf'
  });
  archive.append(Buffer.from('audio fixture'), { name: 'Chants/audio.m4a' });
  archive.finalize();
  await closed;
}

test('l’import réel sait lire les blocs Excel, préserver les doublons et importer uniquement les PDF exacts valides', async () => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-import-test-'));
  try {
    const workbookPath = path.join(temporaryDirectory, 'fixture.xlsx');
    const archivePath = path.join(temporaryDirectory, 'fixture.zip');
    const dataDirectory = path.join(temporaryDirectory, 'data');
    const storageDirectory = path.join(temporaryDirectory, 'storage');
    const reportPath = path.join(temporaryDirectory, 'report.json');
    const markdownPath = path.join(temporaryDirectory, 'report.md');
    await createWorkbook(workbookPath);
    await createArchive(archivePath);

    const scriptPath = path.join(projectRoot, 'scripts', 'import-excel.js');
    const run = spawnSync(process.execPath, [
      scriptPath,
      '--workbook', workbookPath,
      '--pdf-zip', archivePath,
      '--data-dir', dataDirectory,
      '--storage-dir', storageDirectory,
      '--report', reportPath,
      '--markdown', markdownPath,
      '--execute'
    ], { cwd: projectRoot, encoding: 'utf8' });
    assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);

    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    assert.equal(report.summary.sourceSongRows, 5);
    assert.equal(report.summary.importableSourceRows, 3);
    assert.equal(report.summary.importedSourceRows, 5);
    assert.equal(report.summary.importedSongRecords, 8);
    assert.equal(report.summary.importedWithoutPartition, 3);
    assert.equal(report.summary.invalidPdfMatches, 1);
    assert.equal(report.summary.unmatchedSourceRows, 1);
    assert.equal(report.summary.orphanPdfFiles, 1);
    assert.equal(report.summary.missingAudioLinks, 0);
    assert.equal(report.summary.nonYoutubeAudioLinks, 1);
    assert.equal(report.workbook.invalidAudioLinks.length, 0);
    assert.equal(report.importResult.verifiedSongRecords, 8);
    assert.equal(report.importResult.songsWithoutPartition, 3);
    assert.equal(report.workbook.duplicateGroups.length, 1);
    assert.ok(report.archive.nonPdfEntries.some(entry => entry.path.endsWith('.m4a')));
    const sourceRow = report.workbook.records.find(record => record.row === 4);
    assert.equal(sourceRow.audioReference, 'https://www.youtube.com/watch?v=abc123');
    assert.equal(sourceRow.pdfReference, 'https://drive.google.com/file/d/example/view');
    assert.match(fs.readFileSync(markdownPath, 'utf8'), /Aucune donnée de production/);

    const SQL = await initSqlJs();
    const database = new SQL.Database(fs.readFileSync(path.join(dataDirectory, 'application.sqlite')));
    const songs = database.exec(`
      SELECT s.title, s.author, s.composer, s.category_id, s.pdf_filename, s.lyrics,
             s.audio_url, s.youtube_url, s.liturgical_tags, s.source_metadata, s.source_identity,
             c.name AS category_name
      FROM songs s JOIN categories c ON c.id = s.category_id
      ORDER BY c.sort_order, s.title
    `)[0];
    const records = songs.values.map(values => Object.fromEntries(songs.columns.map((name, index) => [name, values[index]])));
    assert.equal(records.length, 8);
    assert.equal(new Set(records.map(song => song.source_identity)).size, 5);
    assert.equal(records.filter(song => song.title === 'Chant exact' && song.category_id === 'chant-entree').length, 2);
    assert.equal(records.filter(song => song.title === 'Chant exact' && song.category_id === 'envoi').length, 2);
    assert.equal(records.filter(song => song.title === 'Prière scoute' && song.category_id === 'chants-scouts').length, 1);

    const exactSong = records.find(song => song.title === 'Chant exact' && song.category_id === 'chant-entree');
    assert.equal(exactSong.author, null);
    assert.equal(exactSong.composer, null);
    assert.equal(exactSong.lyrics, null);
    assert.equal(exactSong.liturgical_tags, '["ordinary"]');
    assert.equal(exactSong.audio_url, 'https://www.youtube.com/watch?v=abc123');
    assert.equal(exactSong.youtube_url, 'https://www.youtube.com/watch?v=abc123');
    const sameSourceForExit = records.find(song =>
      song.title === 'Chant exact' && song.category_id === 'envoi' && song.liturgical_tags === '["ordinary"]'
    );
    assert.equal(sameSourceForExit.source_identity, exactSong.source_identity);
    const sourceMetadata = JSON.parse(exactSong.source_metadata);
    assert.equal(sourceMetadata.sheet, 'Index');
    assert.equal(sourceMetadata.row, 4);
    assert.equal(sourceMetadata.importedCategory, 'Chant d’entrée');
    assert.equal(sourceMetadata.sourceAudioReference, 'https://www.youtube.com/watch?v=abc123');
    assert.ok(fs.existsSync(path.join(storageDirectory, exactSong.pdf_filename)));
    const externalAudioSong = records.find(song => song.title === 'Chant exact' && song.category_id === 'envoi' && song.liturgical_tags === '["easter"]');
    assert.equal(externalAudioSong.audio_url, 'https://www.chantonseneglise.fr/chant/example');
    assert.equal(externalAudioSong.youtube_url, null);
    assert.equal(records.filter(song => song.title === 'PDF invalide').length, 2);
    assert.ok(records.filter(song => song.title === 'PDF invalide').every(song => song.pdf_filename === ''));
    assert.equal(records.filter(song => song.title === 'Chant sans correspondance').length, 1);
    assert.equal(records.find(song => song.title === 'Chant sans correspondance').pdf_filename, '');
    database.close();
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});
