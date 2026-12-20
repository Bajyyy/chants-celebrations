import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import unzipper from 'unzipper';
import { writePreparationArchive } from '../src/preparation-export.js';

test('Paroles.docx propose la source seulement si le texte manque', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chants-export-paroles-'));
  try {
    const zip = path.join(dir, 'messe.zip');
    const remote = Buffer.from('%PDF-1.4\n%%EOF\n');
    await writePreparationArchive(zip, { title: 'Préparation' }, [
      { song: { title: 'Chant avec texte', lyrics: 'Premier couplet', lyrics_source_url: 'https://example.org/masquee' }, remote },
      { song: { title: 'Psaume', lyrics: '  ' }, source: 'https://example.org/psaume' },
      { song: { title: 'Autre chant', lyrics_source_url: 'https://example.org/paroles' }, remote },
      { song: { title: 'Chant sans paroles' }, remote }
    ].map(({ song, ...partition }) => ({ ...partition, song: { category_name: 'Chants', ...song } })));

    const archive = await unzipper.Open.file(zip);
    const docx = await unzipper.Open.buffer(await archive.files.find(file => file.path === 'Paroles.docx').buffer());
    const read = async name => (await docx.files.find(file => file.path === name).buffer()).toString('utf8');
    const document = await read('word/document.xml');
    const links = await read('word/_rels/document.xml.rels');
    assert.match(document, /Premier couplet/);
    assert.match(document, /Paroles inexistantes/);
    assert.equal(document.match(/Lire les paroles à la source/g)?.length, 2);
    assert.doesNotMatch(document + links, /masquee|Source des paroles/);
    assert.match(links, /https:\/\/example\.org\/psaume/);
    assert.match(links, /https:\/\/example\.org\/paroles/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
