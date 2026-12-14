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

function stripHtml(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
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
      lyrics: Array.isArray(item.lyrics)
        ? item.lyrics.map(line => stripHtml(line.text)).join('\n\n')
        : '',
      url: `https://github.com/clementh44/scrolleur-chanteur`,
      provider: 'Scrolleur Chanteur'
    }));
    return this.scrolleurIndex;
  }

  async loadChantsDeMesse() {
    if (this.dmIndex) return this.dmIndex;
    const index = [];
    for (let page = 1; page <= 95; page++) {
      const html = await fetchText(`https://chantsdemesse.fr/chants?page=${page}`, 15000);
      const matches = [...html.matchAll(/<a href="(\/chants\/[^"]+)">([^<]+)<\/a>\s*—\s*([^—]+)?\s*—\s*«([^»]+)»/g)];
      for (const match of matches) {
        index.push({
          slug: match[1],
          title: stripHtml(match[2]),
          author: stripHtml(match[3] || ''),
          excerpt: stripHtml(match[4]),
          url: `https://chantsdemesse.fr${match[1]}`,
          provider: 'Chants de Messe'
        });
      }
      if (page % 10 === 0) await new Promise(resolve => setTimeout(resolve, 300));
    }
    this.dmIndex = index;
    return index;
  }

  async searchReference(title) {
    const key = normalize(title);
    const matches = [];
    try {
      const scrolleur = await this.loadScrolleur();
      for (const item of scrolleur.filter(candidate => normalize(candidate.title) === key)) {
        matches.push({
          title: item.title,
          author: item.author || '',
          lyrics: item.lyrics || '',
          source: 'Scrolleur Chanteur',
          sourceUrl: item.url,
          confidence: item.author ? 95 : 90
        });
      }
    } catch {}
    try {
      const dm = await this.loadChantsDeMesse();
      for (const item of dm.filter(candidate => normalize(candidate.title) === key).slice(0, 3)) {
        const html = await fetchText(item.url, 12000);
        const heading = html.match(/<h1[^>]*>(.*?)<\/h1>/s);
        const paragraphs = [...html.matchAll(/<h1[^>]*>.*?<\/h1>(.*?)(?:<h2|<section)/gs)]
          .map(match => stripHtml(match[1])).filter(Boolean);
        matches.push({
          title: heading ? stripHtml(heading[1]) : item.title,
          author: item.author || '',
          lyrics: paragraphs.join('\n\n') || '',
          source: 'Chants de Messe',
          sourceUrl: item.url,
          confidence: item.author ? 96 : 92
        });
      }
    } catch {}
    const unique = new Map();
    for (const match of matches) {
      const matchKey = `${normalize(match.title)}|${normalize(match.author)}|${normalize(match.lyrics)}`;
      if (!unique.has(matchKey)) unique.set(matchKey, match);
    }
    return [...unique.values()].sort((a, b) => b.confidence - a.confidence);
  }

  score(song, candidate) {
    const titleKey = normalize(song.title);
    let score = 0;
    if (normalize(candidate.title) === titleKey) score += 70;
    if (candidate.authorKey && normalize(song.author) && normalize(candidate.author) === normalize(song.author)) score += 20;
    if (normalize(candidate.author) && normalize(song.author) &&
        normalize(candidate.author).includes(normalize(song.author))) score += 10;
    if (score === 70 && !song.author) score += 5;
    return score;
  }

  async resolveCandidates(song) {
    const candidates = [];
    try {
      const scrolleur = await this.loadScrolleur();
      for (const item of scrolleur.filter(candidate => normalize(candidate.title) === normalize(song.title))) {
        candidates.push({ ...item, score: this.score(song, item) });
      }
    } catch (error) {
      this.recordAttempt(song.id, 'temporary-error', 'Scrolleur Chanteur', error.message);
    }
    try {
      const dm = await this.loadChantsDeMesse();
      for (const item of dm.filter(candidate => normalize(candidate.title) === normalize(song.title))) {
        const html = await fetchText(item.url, 12000);
        const heading = html.match(/<h1[^>]*>(.*?)<\/h1>/s);
        const paragraphs = [...html.matchAll(/<p>(.*?)<\/p>/gs)].map(match => stripHtml(match[1])).filter(Boolean);
        if (heading) item.title = stripHtml(heading[1]);
        const lyrics = paragraphs.join('\n\n');
        candidates.push({ ...item, lyrics, score: this.score(song, item) });
      }
    } catch (error) {
      this.recordAttempt(song.id, 'temporary-error', 'Chants de Messe', error.message);
    }
    return candidates.filter(candidate => candidate.lyrics && candidate.score >= 75);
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
        SELECT t.*, s.title, s.author, s.lyrics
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
      const candidates = await this.resolveCandidates(task);
      if (!candidates.length) {
        db.prepare("UPDATE lyrics_lookup_tasks SET state='done', result_status='not-found', attempts=attempts+1, detail=?, updated_at=? WHERE id=?")
          .run('Aucune correspondance fiable.', new Date().toISOString(), task.id);
        this.recordAttempt(task.song_id, 'not-found', 'all', 'Aucune correspondance fiable.');
        return;
      }
      const highest = Math.max(...candidates.map(candidate => candidate.score));
      const winners = candidates.filter(candidate => candidate.score === highest);
      if (winners.length !== 1) {
        db.prepare("UPDATE lyrics_lookup_tasks SET state='done', result_status='ambiguous', candidate_json=?, attempts=attempts+1, detail=?, updated_at=? WHERE id=?")
          .run(JSON.stringify(winners.map(({ provider, title, url, score }) => ({ provider, title, url, score }))).slice(0, 50000),
            'Plusieurs correspondances concurrentes.', new Date().toISOString(), task.id);
        this.recordAttempt(task.song_id, 'ambiguous', 'all', 'Plusieurs correspondances concurrentes.');
        return;
      }
      const winner = winners[0];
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
        .run(JSON.stringify({ provider: winner.provider, title: winner.title, url: winner.url, score: winner.score }),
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
}
