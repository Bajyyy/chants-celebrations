import crypto from 'node:crypto';
import { db } from './database.js';

function normalize(value) {
  return String(value || '')
    .replace(/œ/gi, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function normalizeReference(value) {
  return normalize(value).replace(/\s/g, '');
}

function titleVariants(value) {
  const variants = new Set([normalize(value)]);
  variants.add(normalize(String(value || '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')));
  variants.add(normalize(String(value || '').split(/\s+[—–]\s+/, 1)[0]));
  return [...variants].filter(Boolean);
}

function titleSimilarity(left, right) {
  const leftVariants = titleVariants(left);
  const rightVariants = new Set(titleVariants(right));
  if (leftVariants.some(variant => rightVariants.has(variant))) return 80;

  const stopWords = new Set(['a', 'au', 'aux', 'de', 'des', 'du', 'la', 'le', 'les', 'l', 'un', 'une']);
  const leftTokens = new Set(normalize(left).split(' ').filter(token => token.length > 1 && !stopWords.has(token)));
  const rightTokens = new Set(normalize(right).split(' ').filter(token => token.length > 1 && !stopWords.has(token)));
  if (!leftTokens.size || !rightTokens.size) return 0;
  const common = [...leftTokens].filter(token => rightTokens.has(token)).length;
  return Math.round((2 * common / (leftTokens.size + rightTokens.size)) * 70);
}

export function scoreLyricsMatch(song, candidate) {
  const songSecli = normalizeReference(song.secli_reference || song.secli || '');
  const candidateSecli = normalizeReference(
    candidate.secli_reference || candidate.secliReference || candidate.secli || candidate.reference || ''
  );
  const secliExact = Boolean(songSecli && candidateSecli && songSecli === candidateSecli);
  const titleScore = titleSimilarity(song.title, candidate.title);
  const exactTitle = titleVariants(song.title).some(variant => titleVariants(candidate.title).includes(variant));
  const songAuthor = normalize(song.author);
  const candidateAuthor = normalize(candidate.author);
  const authorExact = Boolean(songAuthor && candidateAuthor && songAuthor === candidateAuthor);
  const authorCompatible = Boolean(songAuthor && candidateAuthor &&
    (songAuthor.includes(candidateAuthor) || candidateAuthor.includes(songAuthor)));
  const authorConflict = Boolean(songAuthor && candidateAuthor && !authorCompatible);

  let score = secliExact ? 100 : titleScore;
  const reasons = [];
  if (secliExact) reasons.push('Référence SECLI exacte');
  if (exactTitle) reasons.push('Titre exact après normalisation ou retrait d’une variante');
  else if (titleScore >= 45) reasons.push('Titres proches');
  if (authorExact) {
    score = Math.min(100, score + 20);
    reasons.push('Auteur exact');
  } else if (authorCompatible) {
    score = Math.min(100, score + 10);
    reasons.push('Auteur compatible');
  } else if (authorConflict) {
    score = Math.max(0, score - 10);
    reasons.push('Auteur différent');
  } else if (songAuthor || candidateAuthor) {
    reasons.push('Auteur incomplet');
  }

  return {
    score,
    exactTitle,
    secliExact,
    authorExact,
    authorConflict,
    highConfidence: !authorConflict && (secliExact || (exactTitle && authorExact)),
    reason: reasons.join(' · ') || 'Correspondance de titre insuffisante'
  };
}

function stripHtml(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:div|p|li|blockquote|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&laquo;/gi, '«')
    .replace(/&raquo;/gi, '»')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractDivByAttr(html, attrRegex) {
  const startMatch = html.match(attrRegex);
  if (!startMatch) return '';
  const startIndex = startMatch.index + startMatch[0].length;
  let depth = 1;
  const tagRegex = /<\/?div\b[^>]*>/gi;
  tagRegex.lastIndex = startIndex;
  let match;
  while ((match = tagRegex.exec(html)) !== null) {
    if (match[0].startsWith('</')) depth -= 1;
    else depth += 1;
    if (depth === 0) return html.slice(startIndex, match.index);
  }
  return '';
}

function parseChantsDeMesseDetail(html, fallbackItem = {}) {
  const heading = html.match(/<h1[^>]*>(.*?)<\/h1>/s);
  const authorsMatch = html.match(/<p[^>]*class="[^"]*chant-authors[^"]*"[^>]*>(.*?)<\/p>/s);
  const lyricsBlock = extractDivByAttr(html, /<div[^>]*data-lyrics[^>]*>/i)
    || extractDivByAttr(html, /<div[^>]*class="[^"]*chant-content[^"]*"[^>]*>/i);
  const paragraphs = lyricsBlock
    ? lyricsBlock
      .split(/<\/div>\s*<div[^>]*>/i)
      .map(block => stripHtml(block))
      .filter(Boolean)
    : [...html.matchAll(/<p>(.*?)<\/p>/gs)].map(match => stripHtml(match[1])).filter(Boolean);
  const title = heading ? stripHtml(heading[1]) : (fallbackItem.title || '');
  const author = authorsMatch ? stripHtml(authorsMatch[1]) : (fallbackItem.author || '');
  const secliReference = fallbackItem.secliReference || extractSecliReference(html);
  const youtubeMatch = html.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube-nocookie\.com\/embed\/)[A-Za-z0-9_-]{11}/i);
  return {
    title,
    author,
    secliReference,
    lyrics: paragraphs.join('\n\n'),
    youtubeUrl: youtubeMatch ? youtubeMatch[0] : ''
  };
}

function parseChantsDeMesseList(html) {
  const items = [];
  const seen = new Set();
  for (const match of html.matchAll(/<a href="(\/chants\/[^"?#]+)"[^>]*class="[^"]*chant-row[^"]*"[^>]*>([\s\S]*?)<\/a>/g)) {
    const slug = match[1];
    if (seen.has(slug)) continue;
    seen.add(slug);
    const body = match[2];
    const spans = [...body.matchAll(/<span[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/span>/g)];
    const titleSpan = spans.find(([, cls]) => cls.includes('font-serif'))?.[2] || body;
    const authorSpan = spans.find(([, cls]) => cls.includes('text-muted'))?.[2] || '';
    const excerptSpan = body.match(/<span[^>]*class="[^"]*chant-excerpt[^"]*"[^>]*>([\s\S]*?)<\/span>\s*<\/span>/s)?.[1] || '';
    items.push({
      slug,
      title: stripHtml(titleSpan),
      author: stripHtml(authorSpan),
      secliReference: extractSecliReference(excerptSpan),
      excerpt: stripHtml(excerptSpan),
      url: `https://chantsdemesse.fr${slug}`,
      provider: 'Chants de Messe'
    });
  }
  for (const match of html.matchAll(/<a href="(\/chants\/[^"]+)">([^<]+)<\/a>\s*—\s*([^—]+)?\s*—\s*«([^»]+)»/g)) {
    const slug = match[1];
    if (seen.has(slug)) continue;
    seen.add(slug);
    items.push({
      slug,
      title: stripHtml(match[2]),
      author: stripHtml(match[3] || ''),
      secliReference: extractSecliReference(match[4]),
      excerpt: stripHtml(match[4]),
      url: `https://chantsdemesse.fr${slug}`,
      provider: 'Chants de Messe'
    });
  }
  return items;
}

function extractSecliReference(value) {
  const match = String(value || '').match(/(?:réf(?:érence)?\s*secli|secli)\s*(?:n[°o]?\s*)?[:#-]?\s*([a-z]\s*\d{1,4}(?:\s*[-–]\s*\d{1,2})?)/i);
  return match ? match[1].replace(/\s+/g, '').replace(/[–]/g, '-').toUpperCase() : '';
}

async function fetchText(url, timeout = 10000) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Application-Chants-Messe/1.0 (lyrics recovery)' },
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

export class LyricsSystem {
  constructor({ intervalMs = 60_000 } = {}) {
    this.intervalMs = intervalMs;
    this.timer = null;
    this.running = false;
    this.scrolleurIndex = null;
    this.dmIndex = null;
  }

  start() {
    const missing = db.prepare("SELECT id FROM songs WHERE active=1 AND (lyrics IS NULL OR trim(lyrics)='')")
      .all();
    const now = new Date().toISOString();
    for (const song of missing) {
      db.prepare(`
        INSERT OR IGNORE INTO lyrics_lookup_tasks
        (id,song_id,state,attempts,next_run_at,result_status,created_at,updated_at)
        VALUES (?, ?, 'pending', 0, NULL, NULL, ?, ?)
      `).run(crypto.randomUUID(), song.id, now, now);
    }
    if (!this.timer) this.timer = setInterval(() => this.processNext(), this.intervalMs);
    setTimeout(() => this.processNext(), 1000);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async loadScrolleur() {
    if (this.scrolleurIndex) return this.scrolleurIndex;
    const raw = await fetchText('https://raw.githubusercontent.com/clementh44/scrolleur-chanteur/master/src/chants.json', 15000);
    const songs = JSON.parse(raw);
    this.scrolleurIndex = songs.map(item => ({
      title: item.title,
      titleKey: normalize(item.title),
      author: item.writer || item.publisher || '',
      authorKey: normalize(item.writer || item.publisher || ''),
      secliReference: item.secliReference || item.secli || item.secli_code || item.reference || '',
      lyrics: Array.isArray(item.lyrics)
        ? item.lyrics.map(line => stripHtml(line.text)).join('\n\n')
        : '',
      url: `https://github.com/clementh44/scrolleur-chanteur`,
      provider: 'Scrolleur Chanteur'
    }));
    return this.scrolleurIndex;
  }

  async loadChantsDeMesse(query = '') {
    if (query) {
      const html = await fetchText(`https://chantsdemesse.fr/chants?q=${encodeURIComponent(query)}`, 12000);
      return parseChantsDeMesseList(html);
    }
    if (this.dmIndex) return this.dmIndex;
    const index = [];
    for (let page = 1; page <= 95; page++) {
      const html = await fetchText(`https://chantsdemesse.fr/chants?page=${page}`, 15000);
      const pageItems = parseChantsDeMesseList(html);
      if (!pageItems.length) break;
      index.push(...pageItems);
      if (page % 10 === 0) await new Promise(resolve => setTimeout(resolve, 300));
    }
    this.dmIndex = index;
    return index;
  }

  async searchYouTube(title, author = '') {
    const query = [title, author, 'chant'].filter(Boolean).join(' ');
    const html = await fetchText(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, 10000);
    const videos = [];
    const seen = new Set();
    for (const match of html.matchAll(/"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"([^"]+)"/g)) {
      const id = match[1];
      if (seen.has(id)) continue;
      seen.add(id);
      videos.push({
        videoId: id,
        title: match[2].replace(/\\u0026/g, '&').replace(/\\"/g, '"'),
        url: `https://www.youtube.com/watch?v=${id}`
      });
      if (videos.length >= 5) break;
    }
    return videos;
  }

  async searchReference(title, author = '', secliReference = '') {
    const song = { title, author, secli_reference: secliReference };
    const matches = [];
    const providerErrors = [];
    let youtubeVideos = [];
    try {
      youtubeVideos = await this.searchYouTube(title, author);
    } catch (error) {
      providerErrors.push({ provider: 'YouTube', message: error.message });
    }
    const bestYoutube = youtubeVideos[0]?.url || '';
    try {
      const scrolleur = await this.loadScrolleur();
      for (const item of scrolleur) {
        const match = scoreLyricsMatch(song, item);
        if (match.score < 45 || !item.lyrics) continue;
        matches.push({
          title: item.title,
          author: item.author || '',
          secliReference: item.secliReference || '',
          lyrics: item.lyrics,
          youtubeUrl: bestYoutube,
          source: item.provider,
          sourceUrl: item.url,
          confidence: match.score,
          reason: match.reason,
          highConfidence: match.highConfidence
        });
      }
    } catch (error) {
      providerErrors.push({ provider: 'Scrolleur Chanteur', message: error.message });
    }
    try {
      const dm = await this.loadChantsDeMesse(title);
      const candidates = dm.map(item => ({ item, match: scoreLyricsMatch(song, item) }))
        .filter(({ match }) => match.score >= 45)
        .sort((left, right) => right.match.score - left.match.score)
        .slice(0, 5);
      for (const { item } of candidates) {
        const html = await fetchText(item.url, 12000);
        const detail = parseChantsDeMesseDetail(html, item);
        const match = scoreLyricsMatch(song, { ...item, ...detail });
        matches.push({
          title: detail.title || item.title,
          author: detail.author || item.author || '',
          secliReference: detail.secliReference,
          lyrics: detail.lyrics || '',
          youtubeUrl: detail.youtubeUrl || bestYoutube,
          source: 'Chants de Messe',
          sourceUrl: item.url,
          confidence: match.score,
          reason: match.reason,
          highConfidence: match.highConfidence
        });
      }
    } catch (error) {
      providerErrors.push({ provider: 'Chants de Messe', message: error.message });
    }
    const unique = new Map();
    for (const match of matches) {
      const matchKey = `${normalize(match.title)}|${normalize(match.author)}|${normalize(match.lyrics)}`;
      if (!unique.has(matchKey)) unique.set(matchKey, match);
    }
    return {
      matches: [...unique.values()].sort((a, b) => b.confidence - a.confidence),
      youtubeVideos,
      providerErrors,
      providers: this.providerStatus()
    };
  }

  providerStatus() {
    return [
      { name: 'Scrolleur Chanteur', automated: true, status: 'configured' },
      { name: 'Chants de Messe', automated: true, status: 'configured' },
      {
        name: 'BibleSlide',
        automated: false,
        status: 'unconfigured',
        reason: 'Le catalogue/API exact n’est pas identifié; aucune requête n’est envoyée.'
      }
    ];
  }

  async resolveCandidates(song) {
    const candidates = [];
    const providerErrors = [];
    try {
      const scrolleur = await this.loadScrolleur();
      for (const item of scrolleur) {
        const match = scoreLyricsMatch(song, item);
        if (!item.lyrics || match.score < 45) continue;
        candidates.push({ ...item, ...match });
      }
    } catch (error) {
      this.recordAttempt(song.id, 'temporary-error', 'Scrolleur Chanteur', error.message);
      providerErrors.push({ provider: 'Scrolleur Chanteur', message: error.message });
    }
    try {
      const dm = await this.loadChantsDeMesse();
      const possibleMatches = dm.map(item => ({ item, match: scoreLyricsMatch(song, item) }))
        .filter(({ match }) => match.score >= 45)
        .sort((left, right) => right.match.score - left.match.score)
        .slice(0, 5);
      for (const { item, match } of possibleMatches) {
        let html;
        try {
          html = await fetchText(item.url, 12000);
        } catch (error) {
          this.recordAttempt(song.id, 'temporary-error', 'Chants de Messe', error.message, item.url);
          providerErrors.push({ provider: 'Chants de Messe', message: error.message, url: item.url });
          continue;
        }
        const detail = parseChantsDeMesseDetail(html, item);
        const enrichedItem = { ...item, title: detail.title || item.title, author: detail.author || item.author, secliReference: detail.secliReference };
        if (detail.lyrics) candidates.push({ ...enrichedItem, lyrics: detail.lyrics, ...scoreLyricsMatch(song, enrichedItem) });
      }
    } catch (error) {
      this.recordAttempt(song.id, 'temporary-error', 'Chants de Messe', error.message);
      providerErrors.push({ provider: 'Chants de Messe', message: error.message });
    }
    return { candidates, providerErrors, providers: this.providerStatus() };
  }

  recordAttempt(songId, status, provider, detail, candidateUrl = null) {
    db.prepare(`
      INSERT INTO lyrics_lookup_attempts
      (id,song_id,status,provider,candidate_url,detail,attempted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(crypto.randomUUID(), songId, status, provider, candidateUrl, detail.slice(0, 2000), new Date().toISOString());
  }

  async processNext() {
    if (this.running) return;
    this.running = true;
    try {
      const tasks = db.prepare(`
        SELECT t.*, s.title, s.author, s.lyrics, s.secli_reference
        FROM lyrics_lookup_tasks t
        JOIN songs s ON s.id=t.song_id
        WHERE t.state IN ('pending','retry')
          AND s.active=1
          AND (t.next_run_at IS NULL OR t.next_run_at<=?)
          AND (s.lyrics IS NULL OR trim(s.lyrics)='')
        ORDER BY t.created_at
        LIMIT 3
      `).all(new Date().toISOString());
      for (const task of tasks) {
        await this.processTask(task);
      }
    } finally {
      this.running = false;
    }
  }

  async processTask(task) {
    db.prepare("UPDATE lyrics_lookup_tasks SET state='running', updated_at=? WHERE id=?")
      .run(new Date().toISOString(), task.id);
    try {
      const { candidates, providerErrors, providers } = await this.resolveCandidates(task);
      const unavailable = providers.filter(provider => provider.status !== 'configured');
      if (providerErrors.length) {
        const attempts = Number(task.attempts || 0) + 1;
        const delay = Math.min(60 * 60 * 1000, 60_000 * (2 ** Math.min(attempts, 6)));
        db.prepare(`
          UPDATE lyrics_lookup_tasks
          SET state='retry', attempts=?, next_run_at=?, result_status='temporary-error',
              candidate_json=?, detail=?, updated_at=?
          WHERE id=?
        `).run(attempts, new Date(Date.now() + delay).toISOString(),
          JSON.stringify(candidates.map(candidate => this.serializeCandidate(candidate)).slice(0, 10)),
          providerErrors.map(error => `${error.provider}: ${error.message}`).join('\n').slice(0, 2000),
          new Date().toISOString(), task.id);
        return;
      }
      if (!candidates.length) {
        const resultStatus = unavailable.length ? 'source-unconfigured' : 'not-found';
        const detail = unavailable.length
          ? `Recherche incomplète; source(s) non configurée(s): ${unavailable.map(source => source.name).join(', ')}.`
          : 'Toutes les sources configurées ont répondu sans correspondance.';
        db.prepare("UPDATE lyrics_lookup_tasks SET state='done', result_status=?, attempts=attempts+1, detail=?, updated_at=? WHERE id=?")
          .run(resultStatus, detail, new Date().toISOString(), task.id);
        this.recordAttempt(task.song_id, resultStatus, 'all', detail);
        return;
      }
      const rankedCandidates = candidates
        .map(candidate => this.serializeCandidate({ ...candidate, ...scoreLyricsMatch(task, candidate) }))
        .filter(candidate => candidate.score >= 45)
        .sort((left, right) => right.score - left.score)
        .slice(0, 10);
      const bestScore = rankedCandidates[0]?.score || 0;
      const bestCandidates = rankedCandidates.filter(candidate => candidate.score === bestScore);
      const canAutoImport = bestCandidates.length === 1 &&
        bestCandidates[0].highConfidence &&
        !unavailable.length;
      if (!canAutoImport) {
        const status = bestCandidates.length > 1 ? 'ambiguous' : 'awaiting-review';
        const detail = unavailable.length
          ? `Validation requise; source(s) non configurée(s): ${unavailable.map(source => source.name).join(', ')}.`
          : 'Validation humaine requise pour éviter une association incertaine.';
        db.prepare("UPDATE lyrics_lookup_tasks SET state='done', result_status=?, candidate_json=?, attempts=attempts+1, detail=?, updated_at=? WHERE id=?")
          .run(status, JSON.stringify(rankedCandidates),
            detail, new Date().toISOString(), task.id);
        this.recordAttempt(task.song_id, status, 'all', detail);
        return;
      }
      const winner = bestCandidates[0];
      const current = db.prepare('SELECT lyrics FROM songs WHERE id=?').get(task.song_id);
      if (current?.lyrics?.trim()) {
        db.prepare("UPDATE lyrics_lookup_tasks SET state='done', result_status='preserved', attempts=attempts+1, updated_at=? WHERE id=?")
          .run(new Date().toISOString(), task.id);
        return;
      }
      db.prepare(`
        UPDATE songs SET lyrics=?, lyrics_origin='automatic', lyrics_source_url=?,
        lyrics_status='filled', updated_at=? WHERE id=? AND (lyrics IS NULL OR trim(lyrics)='')
      `).run(winner.lyrics, winner.url, new Date().toISOString(), task.song_id);
      db.prepare("UPDATE lyrics_lookup_tasks SET state='done', result_status='recovered', candidate_json=?, attempts=attempts+1, detail=?, updated_at=? WHERE id=?")
        .run(JSON.stringify(winner),
          'Paroles enregistrées automatiquement.', new Date().toISOString(), task.id);
      this.recordAttempt(task.song_id, 'recovered', winner.provider, 'Paroles enregistrées automatiquement.', winner.url);
    } catch (error) {
      const attempts = Number(task.attempts || 0) + 1;
      const delay = Math.min(60 * 60 * 1000, 60_000 * (2 ** Math.min(attempts, 6)));
      db.prepare("UPDATE lyrics_lookup_tasks SET state='retry', attempts=?, next_run_at=?, result_status='temporary-error', detail=?, updated_at=? WHERE id=?")
        .run(attempts, new Date(Date.now() + delay).toISOString(), error.message.slice(0, 2000), new Date().toISOString(), task.id);
      this.recordAttempt(task.song_id, 'temporary-error', 'all', error.message);
    }
  }

  serializeCandidate(candidate) {
    return {
      provider: candidate.provider || '',
      title: candidate.title || '',
      author: candidate.author || '',
      secliReference: candidate.secliReference || candidate.secli || candidate.reference || '',
      url: candidate.url || '',
      lyrics: String(candidate.lyrics || '').slice(0, 100000),
      score: candidate.score || 0,
      reason: candidate.reason || '',
      highConfidence: Boolean(candidate.highConfidence)
    };
  }
}
