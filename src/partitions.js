import fs from 'node:fs';
import path from 'node:path';

export const MAX_PDF_BYTES = 25 * 1024 * 1024;

export function isReadablePdfBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 10) return false;
  const header = buffer.subarray(0, Math.min(buffer.length, 1024)).toString('ascii');
  const trailer = buffer.subarray(Math.max(0, buffer.length - 2048)).toString('ascii');
  return header.includes('%PDF-') && trailer.includes('%%EOF');
}

function isReadablePdfFile(filePath) {
  try {
    const descriptor = fs.openSync(filePath, 'r');
    try {
      const stat = fs.fstatSync(descriptor);
      if (!stat.isFile() || stat.size < 10) return false;
      const head = Buffer.alloc(Math.min(stat.size, 1024));
      fs.readSync(descriptor, head, 0, head.length, 0);
      const tail = Buffer.alloc(Math.min(stat.size, 2048));
      fs.readSync(descriptor, tail, 0, tail.length, Math.max(0, stat.size - tail.length));
      return head.toString('ascii').includes('%PDF-') && tail.toString('ascii').includes('%%EOF');
    } finally {
      fs.closeSync(descriptor);
    }
  } catch {
    return false;
  }
}

export function localPartitionPath(filename, directory) {
  if (!filename) return null;
  const file = path.join(directory, filename);
  return isReadablePdfFile(file) ? file : null;
}

export function createPartitionLookup(directory) {
  const localAvailability = new Map();
  return song => {
    const { pdf_filename: filename } = song;
    if (!localAvailability.has(filename)) {
      localAvailability.set(filename, Boolean(localPartitionPath(filename, directory)));
    }
    const local = localAvailability.get(filename);
    return { has_local_partition: local, has_partition: local || Boolean(song.partition_url) };
  };
}

export function driveDownloadUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  const fileId = parsed.hostname === 'drive.google.com'
    ? parsed.pathname.match(/\/file\/d\/([^/]+)/)?.[1]
    : null;
  return fileId
    ? `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`
    : parsed.toString();
}

export async function fetchExternalPdf(url) {
  try {
    const downloadUrl = driveDownloadUrl(url);
    const response = await fetch(downloadUrl, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (!response.ok) return null;
    if (!response.body) return null;
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > MAX_PDF_BYTES) return null;
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks, size);
    return isReadablePdfBuffer(buffer) ? buffer : null;
  } catch {
    return null;
  }
}
