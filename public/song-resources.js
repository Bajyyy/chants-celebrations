import { escapeHtml, icon } from './ui.js';

export function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : '';
  } catch {
    return '';
  }
}

export function youtubeEmbed(url) {
  try {
    const parsed = new URL(safeHttpUrl(url));
    const host = parsed.hostname.toLowerCase();
    if (!['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(host)) return '';
    let videoId = parsed.searchParams.get('v');
    if (!videoId && ['youtu.be', 'www.youtu.be'].includes(host)) videoId = parsed.pathname.slice(1);
    if (!videoId) videoId = parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] || '';
    return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` : '';
  } catch { return ''; }
}

export function resourceLinksMarkup(song, compact = false) {
  const audio = resourceActionMarkup(song, 'audio');
  const pdf = resourceActionMarkup(song, 'pdf');
  const lyrics = resourceActionMarkup(song, 'lyrics');
  return `<div class="resource-links ${compact ? 'compact' : ''}">${audio}${pdf}${lyrics}</div>`;
}

const resourceTypes = {
  audio: { icon: 'audio', label: 'Audio', available: song => Boolean(safeHttpUrl(song.audio_url || song.youtube_url)) },
  pdf: { icon: 'pdf', label: 'Partition PDF', available: song => Boolean(song.pdf_filename || song.partition_url) && song.has_partition !== false },
  lyrics: { icon: 'lyrics', label: 'Paroles', available: song => Boolean(song.lyrics?.trim() || safeHttpUrl(song.lyrics_source_url)) }
};

export function resourceActionMarkup(song, type) {
  const resource = resourceTypes[type];
  if (!resource) return '';
  if (!resource.available(song)) {
    const unavailable = type === 'lyrics' ? 'Paroles absentes' : type === 'pdf' ? 'Partition PDF absente' : 'Audio non renseigné';
    return `<span class="resource-unavailable" aria-label="${escapeHtml(resource.label)} indisponible" title="${unavailable}">${icon(resource.icon)}<span>${type === 'audio' ? 'Audio absent' : type === 'pdf' ? 'PDF absent' : 'Paroles absentes'}</span></span>`;
  }
  return `<button type="button" class="resource-link" data-open-resource="${type}" data-song-id="${escapeHtml(song.id)}" aria-label="${escapeHtml(resource.label)} : ${escapeHtml(song.title)}" title="Ouvrir ${escapeHtml(resource.label)}">${icon(resource.icon)}<span>${escapeHtml(resource.label)}</span></button>`;
}

export function songLyricsMarkup(song) {
  const source = safeHttpUrl(song.lyrics_source_url);
  if (!song.lyrics?.trim()) return source
    ? `<a class="button secondary" href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">Lire les paroles à la source</a>`
    : '<p class="empty">Paroles absentes pour ce chant.</p>';
  return `<div class="lyrics-content">${escapeHtml(song.lyrics)}</div>
    ${source ? `<p class="resource-source"><a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">Source des paroles</a></p>` : ''}`;
}
