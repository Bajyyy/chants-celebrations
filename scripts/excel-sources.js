import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function normalize(value) {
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

export function cellText(cell) {
  return String(cell?.text ?? '').replace(/\s+/g, ' ').trim();
}

export function cellHyperlink(cell) {
  const value = cell?.value;
  return cell?.hyperlink || (value && typeof value === 'object' ? value.hyperlink : null) || null;
}

export function columnNumber(letters) {
  let number = 0;
  for (const letter of letters) number = number * 26 + letter.charCodeAt(0) - 64;
  return number;
}

export function categoryBlocks(sheet) {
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

export function expectedSourceIdentity(workbookName, sheet, row, category) {
  return crypto.createHash('sha256')
    .update(JSON.stringify([workbookName, sheet, row, category]))
    .digest('hex');
}

export function hasLocalPdfHeader(filename, storageDir) {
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
