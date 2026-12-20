import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { ZipArchive } from 'archiver';
import { Document, ExternalHyperlink, Packer, Paragraph, HeadingLevel, TextRun } from 'docx';
import { db } from './database.js';
import { fetchExternalPdf, localPartitionPath } from './partitions.js';
import { psalmEntry } from './psalms.js';

export async function collectPreparationPartitions(selection, storageDirectory) {
  const partitions = [];
  const missingFiles = [];
  for (const item of selection) {
    const song = db.prepare('SELECT s.*, c.name AS category_name FROM songs s JOIN categories c ON c.id = s.category_id WHERE s.id = ?').get(item.song_id);
    if (!song) {
      missingFiles.push(`Chant introuvable : ${item.title || item.song_id}`);
      continue;
    }
    const local = localPartitionPath(song.pdf_filename, storageDirectory);
    const source = !local && psalmEntry(song.id)?.url;
    if (source) {
      partitions.push({ song, source });
      continue;
    }
    const remote = !local && song.partition_url ? await fetchExternalPdf(song.partition_url) : null;
    if (local || remote) partitions.push({ song, local, remote });
    else missingFiles.push(`Partition PDF absente, illisible ou inaccessible : ${song.title}`);
  }
  return { partitions, missingFiles };
}

function lyricsToDocxParagraphs(lyrics) {
  const text = String(lyrics || '').replace(/\r\n?/g, '\n').trim();
  if (!text) return [new Paragraph('Paroles inexistantes')];

  return text.split(/\n[ \t]*\n+/).filter(stanza => stanza.trim()).map(stanza => {
    const runs = stanza.split('\n').map((line, index) => (
      index === 0 ? new TextRun(line) : new TextRun({ text: line, break: 1 })
    ));
    return new Paragraph({ children: runs, spacing: { after: 240 } });
  });
}

export async function writePreparationArchive(zipPath, row, partitions) {
  const paragraphs = [
    new Paragraph({ text: `Préparation de messe — ${row.title}`, heading: HeadingLevel.TITLE }),
    new Paragraph({ text: `Date : ${row.mass_date || 'Non renseignée'}` })
  ];
  partitions.forEach(({ song, source }, index) => {
    const authorLine = song.author ? ` — ${song.author}` : '';
    paragraphs.push(new Paragraph({ text: `${index + 1}. ${song.category_name} — ${song.title}${authorLine}`, heading: HeadingLevel.HEADING_2 }));
    const lyricsSource = song.lyrics_source_url?.trim() || source;
    if (!song.lyrics?.trim() && /^https?:\/\//i.test(lyricsSource || '') && URL.canParse(lyricsSource)) {
      paragraphs.push(new Paragraph({
        children: [new ExternalHyperlink({
          link: lyricsSource,
          children: [new TextRun({ text: 'Lire les paroles à la source', style: 'Hyperlink' })]
        })]
      }));
    } else {
      paragraphs.push(...lyricsToDocxParagraphs(song.lyrics));
    }
  });
  const docx = await Packer.toBuffer(new Document({ sections: [{ children: paragraphs }] }));
  const archive = new ZipArchive({ zlib: { level: 1 } });
  archive.on('warning', error => archive.destroy(error));
  partitions.forEach(({ song, local, remote, source }, index) => {
    const title = song.title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').trim();
    const name = `${String(index + 1).padStart(2, '0')} - ${title}`;
    if (local) archive.file(local, { name: `${name}.pdf` });
    else if (source) archive.append(`[InternetShortcut]\r\nURL=${source}\r\n`, { name: `${name} - SOS Messe.url` });
    else archive.append(remote, { name: `${name}.pdf` });
  });
  archive.append(docx, { name: 'Paroles.docx' });
  await Promise.all([pipeline(archive, fs.createWriteStream(zipPath)), archive.finalize()]);
}
