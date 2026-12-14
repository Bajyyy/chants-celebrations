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

function sameSongTitle(left, right) {
  return Boolean(normalize(left) && normalize(left) === normalize(right));
}

function videoLink(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol)) return '';
    const short = ['youtu.be', 'www.youtu.be'].includes(url.hostname);
    if (!short && !['www.youtube.com', 'm.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'youtube-nocookie.com'].includes(url.hostname)) return '';
    const id = short ? url.pathname.slice(1).split('/')[0]
      : url.pathname === '/watch' ? url.searchParams.get('v')
        : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? 'https://www.youtube.com/watch?v=' + id : '';
  } catch {
    return '';
  }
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
    : [];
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
    const titleSpan = body.match(/<span\b[^>]*class="[^"]*\bfont-serif\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1];
    if (!titleSpan) continue;
    const authorSpan = body.match(/<span\b[^>]*class="[^"]*\btext-muted\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '';
    const excerptSpan = body.match(/<span\b[^>]*class="[^"]*\bchant-excerpt\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '';
    items.push({
      slug,
      title: stripHtml(titleSpan).replace(/\s+/g, ' '),
      author: stripHtml(authorSpan).replace(/\s+/g, ' '),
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
    redirect: 'error',
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

const publisherOrigin = 'https://www.chantonseneglise.fr';
const publisherName = 'Chantons en Église';

function publisherRows(html) {
  return [...html.matchAll(/<div class="flex-grow-1 pe-2 nocolor">([\s\S]*?)data-bs-target="#detail-(\d+)"/g)]
    .map(([, row, id]) => ({
      id,
      title: stripHtml(row.match(/<div>\s*([^<]+?)(?:<div class="small d-inline"|<\/div>)/)?.[1]).replace(/\s+/g, ' '),
      secliReference: stripHtml(row.match(/<strong>([^<]+)<\/strong>/)?.[1])
    }));
}

async function publisherSearchPage(query) {
  const url = publisherOrigin + '/catalogue/recherche';
  const signal = AbortSignal.timeout(8000);
  const page = await fetch(url, { signal, redirect: 'error' });
  if (!page.ok) throw new Error('Formulaire du catalogue indisponible.');
  const html = await page.text();
  const token = html.match(/name="_token"\s+type="hidden"\s+value="([^"]+)"/)?.[1];
  if (!token) throw new Error('Formulaire du catalogue non reconnu.');
  const cookies = page.headers.getSetCookie().map(cookie => cookie.split(';', 1)[0]).join('; ');
  const response = await fetch(url, {
    method: 'POST', signal, redirect: 'error',
    headers: { Cookie: cookies, Origin: publisherOrigin, Referer: url },
    body: new URLSearchParams({ 'catalogue_search[titre]': query, _token: token })
  });
  if (!response.ok) throw new Error('Recherche du catalogue indisponible.');
  return await response.text();
}

export class LyricsSystem {
  constructor({ intervalMs = 60_000 } = {}) {
    this.intervalMs = intervalMs;
    this.timer = null;
    this.running = false;
    this.scrolleurIndex = null;
    this.publisherCache = new Map();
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
    if (this.scrolleurIndex?.expires > Date.now()) return this.scrolleurIndex.items;
    const raw = await fetchText('https://raw.githubusercontent.com/clementh44/scrolleur-chanteur/master/src/chants.json', 15000);
    const songs = JSON.parse(raw);
    const items = songs.map(item => ({
      title: item.title,
      titleKey: normalize(item.title),
      author: item.writer || '',
      authorKey: normalize(item.writer || ''),
      secliReference: item.secliReference || item.secli || item.secli_code || item.reference || '',
      lyrics: Array.isArray(item.lyrics)
        ? item.lyrics.map(line => stripHtml(line.text)).join('\n\n')
        : '',
      url: `https://github.com/clementh44/scrolleur-chanteur`,
      provider: 'Scrolleur Chanteur'
    }));
    this.scrolleurIndex = { items, expires: Date.now() + 24 * 60 * 60 * 1000 };
    return items;
  }

  async loadChantsDeMesse(query) {
    const html = await fetchText('https://chantsdemesse.fr/chants?q=' + encodeURIComponent(query), 12000);
    const items = parseChantsDeMesseList(html);
    if (!items.length && !/aucun (?:chant|résultat)|0 chants? trouvé/i.test(html)) {
      throw new Error('Format du catalogue non reconnu.');
    }
    return items;
  }

  async searchYouTube(title, author) {
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) return null;
    const params = new URLSearchParams({
      key, part: 'snippet', type: 'video', order: 'relevance', maxResults: '1',
      q: [title, author].filter(Boolean).join(' ')
    });
    try {
      const data = JSON.parse(await fetchText('https://www.googleapis.com/youtube/v3/search?' + params, 7000));
      if (!Array.isArray(data.items)) throw new Error('Résultats absents');
      const first = data.items[0];
      if (!first) return null;
      const id = first.id?.videoId;
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error('Identifiant de vidéo invalide');
      return {
        title: stripHtml(first.snippet?.title),
        channel: stripHtml(first.snippet?.channelTitle),
        url: 'https://www.youtube.com/watch?v=' + id,
        source: 'youtube-search'
      };
    } catch {
      throw new Error('La recherche YouTube est temporairement indisponible.');
    }
  }

  libraryReferences(song) {
    return db.prepare(
      'SELECT id, title, author, secli_reference, lyrics, lyrics_source_url, youtube_url, audio_url FROM songs WHERE active=1 OR id=?'
    ).all(song.id).filter(item => item.id === song.id || sameSongTitle(item.title, song.title) ||
      scoreLyricsMatch(song, item).secliExact).map(item => ({
      ...item,
      url: item.lyrics_source_url || '',
      provider: 'Bibliothèque de chants',
      youtubeUrl: videoLink(item.youtube_url) || videoLink(item.audio_url)
    }));
  }

  async searchReference(title, author = '', secliReference = '', songId = '') {
    const song = { id: songId, title, author, secli_reference: secliReference };
    const local = this.libraryReferences(song);
    const [external, publisher] = await Promise.allSettled([
      this.resolveCandidates(song, { metadata: true }),
      this.searchPublisher(song)
    ]);
    const providerErrors = external.status === 'fulfilled' ? [...external.value.providerErrors]
      : [{ provider: 'Catalogues de paroles', message: 'Recherche momentanément indisponible.' }];
    if (publisher.status === 'rejected') {
      providerErrors.push({ provider: publisherName, message: 'Catalogue momentanément indisponible.' });
    }
    const published = publisher.status === 'fulfilled' ? publisher.value : [];
    const remote = external.status === 'fulfilled' ? external.value.candidates : [];
    const verified = [...published, ...local, ...remote].filter(item => {
      const match = scoreLyricsMatch(song, item);
      return (sameSongTitle(item.title, title) || match.secliExact) && !match.authorConflict;
    });

    const current = verified.find(item => item.id === songId);
    const authors = verified.filter(item => item.author?.trim());
    const authorCandidate = current?.author ? current : authors[0];
    const proposedAuthor = authorCandidate?.author?.trim() || '';
    const matchingVersion = verified.filter(item => {
      const identified = { ...song, author: author || proposedAuthor };
      return item === current || !scoreLyricsMatch(identified, item).authorConflict;
    });
    const text = current?.lyrics?.trim() ? current : matchingVersion.find(item => item.lyrics?.trim());
    const textSource = text?.url || '';
    const versionConflict = authors.some(item => scoreLyricsMatch({ ...song, author: proposedAuthor }, item).authorConflict);
    const videoQuery = [title, author || proposedAuthor].filter(Boolean).join(' ');
    const youtubeSearchUrl = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(videoQuery);

    let video;
    try {
      video = await this.searchYouTube(title, author || proposedAuthor);
    } catch (error) {
      providerErrors.push({ provider: 'YouTube', message: error.message });
    }
    if (!video) {
      const fallback = matchingVersion.find(item => videoLink(item.youtubeUrl));
      if (fallback) {
        video = {
          url: videoLink(fallback.youtubeUrl),
          title: fallback.title,
          source: fallback.id ? 'library' : 'catalog'
        };
      }
    }

    return {
      proposal: {
        author: proposedAuthor || author,
        authorSource: authorCandidate?.provider || '',
        authorSourceUrl: authorCandidate?.metadataUrl || authorCandidate?.url || '',
        lyrics: text?.lyrics || '',
        lyricsSource: text?.provider || '',
        lyricsSourceUrl: textSource,
        video: video || null
      },
      versionConflict,
      youtubeSearchUrl,
      youtubeConfigured: Boolean(process.env.YOUTUBE_API_KEY),
      lyricsProvidersConfigured: this.providerStatus().some(provider => provider.status === 'configured'),
      providerErrors
    };
  }

  async searchPublisher(song) {
    const source = this.providerStatus().find(provider => provider.name === publisherName);
    if (!source) return [];
    const key = JSON.stringify([normalize(song.title), normalizeReference(song.secli_reference), source.status]);
    const cached = this.publisherCache.get(key);
    if (cached?.expires > Date.now()) return cached.items;

    const html = await publisherSearchPage(song.title);
    const rows = publisherRows(html);
    if (!rows.length && !/aucun chant|aucun résultat|0 chants? pour/iu.test(html)) {
      throw new Error('Format des résultats du catalogue non reconnu.');
    }
    const matches = rows.filter(row => sameSongTitle(row.title, song.title) || scoreLyricsMatch(song, row).secliExact);
    const items = await Promise.all(matches.slice(0, 4).map(async row => {
      const metadataUrl = publisherOrigin + '/chant/' + row.id;
      const detail = await fetchText(metadataUrl, 6000);
      if (!/<h1\b/i.test(detail)) throw new Error('Fiche d’édition non reconnue.');
      const author = stripHtml(detail.match(/<div[^>]*>\s*Auteur\s*:\s*([\s\S]*?)<\/div>/i)?.[1]).replace(/\s+/g, ' ');
      const lyricsUrl = source.status === 'configured' ? publisherOrigin + '/voir-texte/' + row.id : '';
      let lyrics = '';
      if (lyricsUrl && detail.includes('/voir-texte/' + row.id)) {
        const lyricsPage = await fetchText(lyricsUrl, 6000);
        const modal = extractDivByAttr(lyricsPage, /<div[^>]*class="[^"]*\bmodal-body\b[^"]*"[^>]*>/i);
        lyrics = stripHtml(modal.match(/<p[^>]*class="[^"]*\bpy-4\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i)?.[1]);
      }
      return { title: row.title, author, secliReference: row.secliReference, lyrics,
        provider: publisherName, metadataUrl, url: lyrics ? lyricsUrl : '' };
    }));
    if (this.publisherCache.size >= 100) this.publisherCache.delete(this.publisherCache.keys().next().value);
    this.publisherCache.set(key, { items, expires: Date.now() + 60 * 60 * 1000 });
    return items;
  }

  providerStatus() {
    const authorized = new Set((process.env.AUTHORIZED_LYRICS_PROVIDERS || '').split(',').map(value => value.trim()));
    return [
      { name: publisherName, status: authorized.has('chantons-en-eglise') ? 'configured' : 'metadata-only' },
      { name: 'Chants de Messe', status: authorized.has('chants-de-messe') ? 'configured' : 'metadata-only' },
      { name: 'Scrolleur Chanteur', status: authorized.has('scrolleur-chanteur') ? 'configured' : 'unconfigured' }
    ];
  }

  async resolveCandidates(song, { metadata = false } = {}) {
    const providers = this.providerStatus();
    const enabled = name => providers.some(provider => provider.name === name && provider.status === 'configured');
    const keyParts = [song.title, song.author, song.secli_reference].map(value => String(value || '').trim().toLowerCase());
    const key = 'reference-v4:' + JSON.stringify([keyParts, providers, metadata]);
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const cached = db.prepare('SELECT payload FROM lyrics_lookup_cache WHERE key=? AND fetched_at>=?').get(key, cutoff);
    if (cached) {
      try { return JSON.parse(cached.payload); } catch { /* Refresh an unreadable entry. */ }
    }

    const providerErrors = [];
    const collect = async (provider, lookup) => {
      try {
        return await lookup();
      } catch (error) {
        providerErrors.push({ provider, message: error.message });
        return [];
      }
    };
    const [scrolleur, catalog] = await Promise.all([
      enabled('Scrolleur Chanteur') ? collect('Scrolleur Chanteur', () => this.loadScrolleur()) : [],
      (metadata || enabled('Chants de Messe'))
        ? collect('Chants de Messe', async () => {
          const queries = [...new Set([song.title, song.secli_reference].filter(Boolean))];
          const listings = (await Promise.all(queries.map(query => this.loadChantsDeMesse(query)))).flat();
          const unique = [...new Map(listings.map(item => [item.url, item])).values()];
          const possible = unique
            .map(item => ({ item, match: scoreLyricsMatch(song, item) }))
            .filter(({ match }) => match.score >= 45 || Boolean(song.secli_reference))
            .sort((left, right) => right.match.score - left.match.score)
            .slice(0, 5);
          return Promise.all(possible.map(async ({ item }) => {
            if (!enabled('Chants de Messe')) return item;
            const [detail] = await collect('Chants de Messe', async () => [
              parseChantsDeMesseDetail(await fetchText(item.url, 12000), item)
            ]);
            return detail ? { ...item, ...detail } : item;
          }));
        }) : []
    ]);
    const ranked = [...scrolleur, ...catalog]
      .map(item => ({ ...item, ...scoreLyricsMatch(song, item) }))
      .filter(item => item.score >= 45 && (metadata || item.lyrics))
      .sort((left, right) => right.score - left.score || Number(Boolean(right.lyrics)) - Number(Boolean(left.lyrics)));
    const seen = new Set();
    const candidates = ranked.filter(item => {
      const identity = JSON.stringify([normalize(item.title), normalize(item.author), normalize(item.lyrics)]);
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    }).slice(0, 10).map(item => ({
      ...this.serializeCandidate(item), secliExact: item.secliExact, youtubeUrl: item.youtubeUrl || ''
    }));

    const result = { candidates, providerErrors, providers };
    if (!providerErrors.length) {
      const now = new Date().toISOString();
      db.prepare('DELETE FROM lyrics_lookup_cache WHERE fetched_at < ?').run(cutoff);
      db.prepare('INSERT OR REPLACE INTO lyrics_lookup_cache (key, payload, fetched_at) VALUES (?, ?, ?)')
        .run(key, JSON.stringify(result), now);
    }
    return result;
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
        (!rankedCandidates[1] || bestScore - rankedCandidates[1].score >= 10);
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
