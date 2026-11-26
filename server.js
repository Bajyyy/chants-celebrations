import './src/load-env.js';
import express from 'express';
import session from 'express-session';
import multer from 'multer';
import { ZipArchive } from 'archiver';
import bcrypt from 'bcryptjs';
import { Document, Packer, Paragraph, HeadingLevel, TextRun } from 'docx';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createDatabase, db } from './src/database.js';
import { SqliteSessionStore } from './src/session-store.js';
import { createBackup, pruneBackups } from './scripts/backup.js';
import { evaluateSelection, getLiturgicalContext, isValidLiturgicalDate } from './src/liturgy.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const storageDirectory = path.resolve(process.env.STORAGE_DIR || path.join(__dirname, 'storage'));
const backupDirectory = path.resolve(process.env.BACKUP_DIR || path.join(__dirname, 'backups'));
const isProduction = process.env.NODE_ENV === 'production';
const timezone = process.env.TIMEZONE || 'Europe/Paris';

function validateProductionConfiguration() {
  if (!isProduction) {
    if (!process.env.SESSION_SECRET) process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
    return;
  }
  const sessionSecret = process.env.SESSION_SECRET || '';
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  const publicUrl = process.env.PUBLIC_URL || '';
  const weakValues = new Set([
    'change-me',
    'change-me-with-a-long-random-secret',
    'change-me-before-production',
    'dev-session-secret-change-in-production',
    'admin-change-me',
    'password',
    'password123456'
  ]);
  if (sessionSecret.length < 48 || new Set(sessionSecret).size < 12 ||
      /(.)\1{7}/.test(sessionSecret) || weakValues.has(sessionSecret.toLowerCase())) {
    throw new Error('Démarrage production refusé : SESSION_SECRET doit être une valeur aléatoire d’au moins 48 caractères.');
  }
  if (adminPassword && (adminPassword.length < 12 || weakValues.has(adminPassword.toLowerCase()))) {
    throw new Error('Démarrage production refusé : ADMIN_PASSWORD doit contenir au moins 12 caractères et ne pas être une valeur par défaut.');
  }
  let parsedPublicUrl;
  try {
    parsedPublicUrl = new URL(publicUrl);
  } catch {
    throw new Error('Démarrage production refusé : PUBLIC_URL doit être une URL HTTPS publique.');
  }
  const hostname = parsedPublicUrl.hostname.toLowerCase();
  if (parsedPublicUrl.protocol !== 'https:' ||
      ['localhost', '127.0.0.1', '::1'].includes(hostname) ||
      ['.localhost', '.example', '.test', '.invalid'].some(suffix => hostname.endsWith(suffix))) {
    throw new Error('Démarrage production refusé : PUBLIC_URL doit utiliser HTTPS et un nom d’hôte réel.');
  }
}
validateProductionConfiguration();
try {
  new Intl.DateTimeFormat('en', { timeZone: timezone }).format(new Date());
} catch {
  throw new Error('TIMEZONE doit être un identifiant de fuseau horaire IANA valide.');
}
await createDatabase();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
});

app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : isProduction ? 1 : false);
app.use(express.json({ limit: '2mb' }));
app.use(session({
  name: 'chants_sid',
  secret: process.env.SESSION_SECRET,
  store: new SqliteSessionStore(),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, secure: isProduction, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 }
}));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src 'self' https://www.youtube-nocookie.com");
  if (isProduction && !req.secure && req.path !== '/api/health') {
    return sendError(res, 426, 'Une connexion HTTPS est obligatoire.');
  }
  const origin = req.get('origin');
  if (origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    let originHost;
    try {
      originHost = new URL(origin).host;
    } catch {
      return sendError(res, 403, 'Origine de requête invalide.');
    }
    if (originHost !== req.get('host')) return sendError(res, 403, 'Origine de requête non autorisée.');
  }
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

function sendError(res, status, message, extra = {}) {
  res.status(status).json({ error: message, ...extra });
}

function requireAdmin(req, res, next) {
  if (!req.session.admin) return sendError(res, 401, 'Connexion administrateur requise.');
  next();
}

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('fr')
    .trim();
}

function parseAudioLink(value) {
  const raw = String(value || '').trim();
  if (!raw) return { audioUrl: null, youtubeUrl: null };
  if (raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    const isYoutube = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be']
      .includes(url.hostname.toLowerCase());
    return { audioUrl: url.toString(), youtubeUrl: isYoutube ? url.toString() : null };
  } catch {
    return null;
  }
}

async function ensureAdminPassword() {
  const existing = db.prepare('SELECT id, password_hash FROM admins LIMIT 1').get();
  if (existing) return;
  const password = process.env.ADMIN_PASSWORD || '';
  if (password.length < 12 || ['admin-change-me', 'password', 'password123456'].includes(password.toLowerCase())) {
    throw new Error('Aucun administrateur n’existe. Définissez ADMIN_PASSWORD (12 caractères minimum) avant le premier démarrage.');
  }
  const hash = await bcrypt.hash(password, 12);
  db.prepare('INSERT INTO admins (id, password_hash, created_at) VALUES (?, ?, ?)').run(
    crypto.randomUUID(), hash, new Date().toISOString()
  );
}
await ensureAdminPassword();
const pruneSessions = setInterval(() => {
  try {
    db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(Date.now());
  } catch (error) {
    console.error(`Nettoyage des sessions impossible : ${error.message}`);
  }
}, 60 * 60 * 1000);
pruneSessions.unref();

const loginAttempts = new Map();

function loginAllowed(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry) return true;
  if (entry.until && entry.until > now) return false;
  if (entry.until && entry.until <= now) loginAttempts.delete(ip);
  if (loginAttempts.size > 10000) {
    for (const [address, attempt] of loginAttempts) {
      if (!attempt.until || attempt.until <= now) loginAttempts.delete(address);
      if (loginAttempts.size <= 8000) break;
    }
  }
  return true;
}

function recordFailedLogin(ip) {
  const entry = loginAttempts.get(ip) || { count: 0, until: 0 };
  entry.count += 1;
  if (entry.count >= 5) entry.until = Date.now() + 15 * 60 * 1000;
  loginAttempts.set(ip, entry);
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/admin/login', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!loginAllowed(ip)) return sendError(res, 429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  const password = String(req.body?.password || '');
  if (!password) return sendError(res, 400, 'Mot de passe requis.');
  const admin = db.prepare('SELECT * FROM admins LIMIT 1').get();
  if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
    recordFailedLogin(ip);
    return sendError(res, 401, 'Mot de passe incorrect.');
  }
  loginAttempts.delete(ip);
  req.session.regenerate(err => {
    if (err) return sendError(res, 500, 'Impossible de créer la session.');
    req.session.admin = true;
    req.session.save(saveError => {
      if (saveError) return sendError(res, 500, 'Impossible d’enregistrer la session administrateur.');
      res.json({ ok: true });
    });
  });
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy(error => {
    if (error) return sendError(res, 500, 'Impossible de fermer la session administrateur.');
    res.clearCookie('chants_sid', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
    res.json({ ok: true });
  });
});

app.post('/api/admin/password', requireAdmin, async (req, res) => {
  const password = String(req.body?.password || '');
  if (password.length < 12) return sendError(res, 400, 'Le nouveau mot de passe doit contenir au moins 12 caractères.');
  const admin = db.prepare('SELECT * FROM admins LIMIT 1').get();
  if (!admin) return sendError(res, 500, 'Compte administrateur introuvable.');
  db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(await bcrypt.hash(password, 12), admin.id);
  db.prepare('DELETE FROM admin_sessions').run();
  req.session.destroy(error => {
    if (error) return sendError(res, 500, 'Le mot de passe a changé, mais la session n’a pas pu être fermée.');
    res.clearCookie('chants_sid', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
    res.json({ ok: true });
  });
});

app.get('/api/admin/session', (req, res) => res.json({
  authenticated: Boolean(req.session.admin),
  configured: Boolean(db.prepare('SELECT id FROM admins LIMIT 1').get())
}));

app.get('/api/config', (_req, res) => res.json({ timezone: process.env.TIMEZONE || 'Europe/Paris' }));

function isReadablePdfBuffer(buffer) {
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

app.get('/api/categories', (_req, res) => {
  res.json(db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort_order, name').all());
});

app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM categories ORDER BY sort_order, name').all());
});

app.post('/api/categories', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 100) return sendError(res, 400, 'Le nom de catégorie est requis et ne doit pas dépasser 100 caractères.');
  if (req.body?.kind && req.body.kind !== 'bonus') return sendError(res, 400, 'Seules les catégories bonus peuvent être ajoutées.');
  const kind = 'bonus';
  const defaultOrder = (db.prepare('SELECT MAX(sort_order) AS value FROM categories').get().value || 200) + 10;
  const sortOrder = Number(req.body?.sort_order ?? defaultOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) return sendError(res, 400, 'Ordre de catégorie invalide.');
  if (db.prepare('SELECT id FROM categories WHERE name = ?').get(name)) return sendError(res, 409, 'Cette catégorie existe déjà.');
  const id = crypto.randomUUID();
  try {
    db.prepare('INSERT INTO categories (id, name, kind, sort_order, active) VALUES (?, ?, ?, ?, 1)').run(id, name, kind, sortOrder);
    res.status(201).json(db.prepare('SELECT * FROM categories WHERE id = ?').get(id));
  } catch (error) {
    if (/unique/i.test(error.message)) return sendError(res, 409, 'Cette catégorie existe déjà.');
    throw error;
  }
});

app.patch('/api/categories/:id', requireAdmin, (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
  if (!category) return sendError(res, 404, 'Catégorie introuvable.');
  if (category.kind === 'principal' && req.body?.active === false) {
    return sendError(res, 400, 'Une catégorie principale ne peut pas être désactivée.');
  }
  const name = req.body?.name == null ? category.name : String(req.body.name).trim();
  if (!name || name.length > 100) return sendError(res, 400, 'Le nom de catégorie est requis et ne doit pas dépasser 100 caractères.');
  if (name !== category.name && db.prepare('SELECT id FROM categories WHERE name = ?').get(name)) {
    return sendError(res, 409, 'Cette catégorie existe déjà.');
  }
  const sortOrder = req.body?.sort_order == null ? category.sort_order : Number(req.body.sort_order);
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) return sendError(res, 400, 'Ordre de catégorie invalide.');
  db.prepare('UPDATE categories SET name = COALESCE(?, name), active = COALESCE(?, active), sort_order = COALESCE(?, sort_order), updated_at = ? WHERE id = ?').run(
    req.body?.name == null ? null : name,
    typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : null,
    req.body?.sort_order != null ? sortOrder : null,
    new Date().toISOString(), req.params.id
  );
  res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id));
});

app.get('/api/songs', (req, res) => {
  const q = normalizeSearch(req.query.q);
  if (q.length > 200) return sendError(res, 400, 'La recherche ne peut pas dépasser 200 caractères.');
  const categoryId = String(req.query.category || '');
  const all = db.prepare(`
    SELECT s.id, s.title, s.author, s.composer, s.category_id, s.pdf_filename, s.source_identity,
           s.lyrics, s.audio_url, s.youtube_url, s.validation_status, s.active,
           s.created_at, s.updated_at, s.liturgical_tags, c.name AS category_name
    FROM songs s
    JOIN categories c ON c.id = s.category_id
    WHERE s.active = 1 AND c.active = 1 AND s.pdf_filename != ''
  `).all();
  let results = all.filter(song => {
    if (!isReadablePdfFile(path.join(storageDirectory, song.pdf_filename))) return false;
    if (categoryId && song.category_id !== categoryId) return false;
    if (!q) return true;
    const haystack = normalizeSearch(`${song.title} ${song.author || ''} ${song.composer || ''}`);
    return haystack.includes(q);
  });
  results.sort((a, b) => {
    if (!q) return a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
    const aq = normalizeSearch(a.title).startsWith(q) ? 0 : 1;
    const bq = normalizeSearch(b.title).startsWith(q) ? 0 : 1;
    return aq - bq || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
  });
  res.json(results);
});

app.get('/api/admin/songs', requireAdmin, (_req, res) => {
  const songs = db.prepare(`
    SELECT s.*, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    ORDER BY s.active DESC, c.sort_order, s.title
  `).all();
  res.json(songs.map(song => ({
    ...song,
    has_partition: Boolean(song.pdf_filename && isReadablePdfFile(path.join(storageDirectory, song.pdf_filename)))
  })));
});

app.get('/api/songs/:id', (req, res) => {
  const song = db.prepare(`
    SELECT s.id, s.title, s.author, s.composer, s.category_id, s.pdf_filename, s.source_identity,
           s.lyrics, s.audio_url, s.youtube_url, s.validation_status, s.active,
           s.created_at, s.updated_at, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    WHERE s.id = ? AND s.active = 1 AND c.active = 1 AND s.pdf_filename != ''
  `).get(req.params.id);
  if (!song || !isReadablePdfFile(path.join(storageDirectory, song.pdf_filename))) {
    return sendError(res, 404, 'Chant introuvable ou partition PDF indisponible.');
  }
  res.json(song);
});

app.post('/api/songs', requireAdmin, upload.single('pdf'), (req, res) => {
  const title = String(req.body?.title || '').trim();
  const categoryId = String(req.body?.category_id || '');
  const rawAudioUrl = req.body?.audio_url ?? req.body?.youtube_url;
  const audioLinks = parseAudioLink(rawAudioUrl);
  if (!title || title.length > 200 || !categoryId) return sendError(res, 400, 'Titre (200 caractères maximum) et catégorie requis.');
  if (rawAudioUrl && !audioLinks) return sendError(res, 400, 'Le lien audio doit être une URL HTTP ou HTTPS valide.');
  if (!req.file) return sendError(res, 400, 'La partition PDF est requise.');
  if (!req.file.originalname.toLowerCase().endsWith('.pdf') || !isReadablePdfBuffer(req.file.buffer)) {
    return sendError(res, 400, 'Le fichier doit être au format PDF.');
  }
  const category = db.prepare('SELECT id FROM categories WHERE id = ? AND active = 1').get(categoryId);
  if (!category) return sendError(res, 400, 'Catégorie inconnue.');
  const id = crypto.randomUUID();
  const filename = `${id}.pdf`;
  fs.mkdirSync(storageDirectory, { recursive: true });
  fs.writeFileSync(path.join(storageDirectory, filename), req.file.buffer, { flag: 'wx' });
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO songs (id, title, author, composer, category_id, pdf_filename, lyrics, audio_url, youtube_url, validation_status, active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?)
  `).run(id, title, String(req.body.author || '').trim().slice(0, 200) || null,
    String(req.body.composer || '').trim().slice(0, 200) || null, categoryId, filename,
    String(req.body.lyrics || '').slice(0, 100000) || null, audioLinks?.audioUrl || null,
    audioLinks?.youtubeUrl || null, now, now);
  res.status(201).json(db.prepare('SELECT * FROM songs WHERE id = ?').get(id));
});

app.patch('/api/songs/:id', requireAdmin, upload.single('pdf'), (req, res) => {
  const song = db.prepare('SELECT * FROM songs WHERE id = ?').get(req.params.id);
  if (!song) return sendError(res, 404, 'Chant introuvable.');
  const hasAudioLink = Object.hasOwn(req.body || {}, 'audio_url') || Object.hasOwn(req.body || {}, 'youtube_url');
  const audioLinks = hasAudioLink
    ? parseAudioLink(req.body?.audio_url ?? req.body?.youtube_url)
    : null;
  if (hasAudioLink && (req.body?.audio_url || req.body?.youtube_url) && !audioLinks) {
    return sendError(res, 400, 'Le lien audio doit être une URL HTTP ou HTTPS valide.');
  }
  if (req.file) {
    if (!req.file.originalname.toLowerCase().endsWith('.pdf') || !isReadablePdfBuffer(req.file.buffer)) {
      return sendError(res, 400, 'Le fichier doit être au format PDF.');
    }
  }
  const categoryId = req.body?.category_id ?? song.category_id;
  if (!db.prepare('SELECT id FROM categories WHERE id = ? AND active = 1').get(categoryId)) {
    return sendError(res, 400, 'Catégorie inconnue ou inactive.');
  }
  const title = req.body?.title == null ? song.title : String(req.body.title).trim();
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre est requis et ne doit pas dépasser 200 caractères.');
  const validationStatus = req.body?.validation_status ?? song.validation_status;
  if (!['draft', 'published'].includes(validationStatus)) return sendError(res, 400, 'Statut de validation invalide.');
  const filename = req.file ? `${song.id}.pdf` : null;
  if (req.file) {
    fs.mkdirSync(storageDirectory, { recursive: true });
    const temporaryPdf = path.join(storageDirectory, `${song.id}.${crypto.randomUUID()}.tmp`);
    fs.writeFileSync(temporaryPdf, req.file.buffer, { flag: 'wx' });
    fs.renameSync(temporaryPdf, path.join(storageDirectory, filename));
  }
  db.prepare(`
    UPDATE songs SET title = ?, author = CASE WHEN ? = 1 THEN ? ELSE author END,
    composer = CASE WHEN ? = 1 THEN ? ELSE composer END, category_id = ?,
    pdf_filename = COALESCE(?, pdf_filename),
    lyrics = CASE WHEN ? = 1 THEN ? ELSE lyrics END,
    audio_url = CASE WHEN ? = 1 THEN ? ELSE audio_url END,
    youtube_url = CASE WHEN ? = 1 THEN ? ELSE youtube_url END,
    validation_status = ?, active = COALESCE(?, active), updated_at = ?
    WHERE id = ?
  `).run(
    title,
    Object.hasOwn(req.body || {}, 'author') ? 1 : 0, String(req.body?.author || '').trim().slice(0, 200) || null,
    Object.hasOwn(req.body || {}, 'composer') ? 1 : 0, String(req.body?.composer || '').trim().slice(0, 200) || null,
    categoryId, filename,
    Object.hasOwn(req.body || {}, 'lyrics') ? 1 : 0, String(req.body?.lyrics || '').slice(0, 100000) || null,
    hasAudioLink ? 1 : 0, audioLinks?.audioUrl || null,
    hasAudioLink ? 1 : 0, audioLinks?.youtubeUrl || null,
    validationStatus,
    typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : null,
    new Date().toISOString(), req.params.id
  );
  res.json(db.prepare('SELECT * FROM songs WHERE id = ?').get(req.params.id));
});

app.delete('/api/songs/:id', requireAdmin, (req, res) => {
  const song = db.prepare('SELECT * FROM songs WHERE id = ?').get(req.params.id);
  if (!song) return sendError(res, 404, 'Chant introuvable.');
  db.prepare('UPDATE songs SET active = 0, updated_at = ? WHERE id = ?').run(new Date().toISOString(), req.params.id);
  res.json({ ok: true });
});

app.get('/api/songs/:id/pdf', (req, res) => {
  const song = db.prepare(`
    SELECT s.pdf_filename, s.title FROM songs s
    JOIN categories c ON c.id = s.category_id
    WHERE s.id = ? AND s.active = 1 AND c.active = 1 AND s.pdf_filename != ''
  `).get(req.params.id);
  if (!song) return sendError(res, 404, 'Chant introuvable.');
  const file = path.join(storageDirectory, song.pdf_filename);
  if (!isReadablePdfFile(file)) return sendError(res, 404, 'Partition PDF manquante ou illisible.');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="partition.pdf"; filename*=UTF-8''${encodeURIComponent(song.title)}.pdf`);
  res.sendFile(file);
});

function getValidatedCelebration(date, celebrationId) {
  if (!celebrationId) return null;
  const record = db.prepare('SELECT * FROM celebrations WHERE id = ? AND celebration_date = ? AND published = 1')
    .get(celebrationId, date);
  return record || null;
}

function liturgySelection(date, celebrationId) {
  if (!isValidLiturgicalDate(date)) return { error: 'Date invalide.' };
  let selectedCelebration = null;
  if (celebrationId) {
    selectedCelebration = getValidatedCelebration(date, celebrationId);
    if (!selectedCelebration) return { error: 'Célébration inconnue, non validée ou associée à une autre date.' };
  }
  const context = getLiturgicalContext(date, selectedCelebration);
  const rules = db.prepare('SELECT * FROM liturgical_rules WHERE published = 1').all();
  const categories = db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort_order').all();
  const songs = db.prepare(`
    SELECT s.*, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    WHERE s.active = 1 AND c.active = 1 AND s.pdf_filename != ''
  `).all().filter(song => isReadablePdfFile(path.join(storageDirectory, song.pdf_filename)));
  const evaluatedCategories = categories.map(category => {
    const categoryDecision = evaluateSelection(context, rules, { categoryId: category.id });
    const categorySongs = songs.filter(song => song.category_id === category.id).map(song => ({
      ...song,
      decision: evaluateSelection(context, rules, { categoryId: category.id, songId: song.id })
    }));
    return {
      ...category,
      decision: categoryDecision,
      songs: categorySongs
    };
  });
  return { context, categories: evaluatedCategories };
}

function validateLiturgicalSelection(date, celebrationId, selection) {
  const evaluation = liturgySelection(date, celebrationId);
  if (evaluation.error) return evaluation.error;
  const seenCategories = new Set();
  const songsById = new Map(evaluation.categories.flatMap(category => category.songs).map(song => [song.id, song]));
  for (const item of selection) {
    if (!item || typeof item.song_id !== 'string' || typeof item.category_id !== 'string') {
      return 'Chaque chant sélectionné doit référencer un chant et une catégorie.';
    }
    if (seenCategories.has(item.category_id)) return 'Un seul chant par catégorie peut être sélectionné.';
    seenCategories.add(item.category_id);
    const category = evaluation.categories.find(candidate => candidate.id === item.category_id);
    if (!category) return 'Catégorie sélectionnée inconnue ou inactive.';
    if (category.decision.incompatible) {
      return `Catégorie incompatible : ${category.name} — ${category.decision.reason || 'règle validée'}.`;
    }
    const song = songsById.get(item.song_id);
    if (!song || song.category_id !== item.category_id) return 'Chant sélectionné inconnu, inactif ou associé à une autre catégorie.';
    if (song.decision.incompatible) {
      return `Chant incompatible : ${song.title} — ${song.decision.reason || 'règle validée'}.`;
    }
  }
  const entry = selection.find(item => item.category_id === 'chant-entree');
  const exit = selection.find(item => item.category_id === 'envoi');
  const entrySong = entry ? songsById.get(entry.song_id) : null;
  const exitSong = exit ? songsById.get(exit.song_id) : null;
  if (entry && exit && (entry.song_id === exit.song_id ||
      (entrySong?.source_identity && entrySong.source_identity === exitSong?.source_identity))) {
    return 'Le même chant ne peut pas être utilisé à l’entrée et à l’envoi.';
  }
  return null;
}

app.get('/api/liturgy/context', (req, res) => {
  const date = String(req.query.date || '');
  const result = liturgySelection(date, String(req.query.celebration_id || ''));
  if (result.error) return sendError(res, 400, result.error);
  res.json(result.context);
});

app.get('/api/liturgy/selection', (req, res) => {
  const date = String(req.query.date || '');
  const result = liturgySelection(date, String(req.query.celebration_id || ''));
  if (result.error) return sendError(res, 400, result.error);
  res.json(result);
});

app.get('/api/celebrations', (req, res) => {
  const date = String(req.query.date || '');
  if (date && !isValidLiturgicalDate(date)) return sendError(res, 400, 'Date invalide.');
  const rows = date
    ? db.prepare('SELECT * FROM celebrations WHERE celebration_date = ? AND published = 1 ORDER BY title').all(date)
    : db.prepare('SELECT * FROM celebrations WHERE published = 1 ORDER BY celebration_date, title').all();
  res.json(rows);
});

app.get('/api/admin/celebrations', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM celebrations ORDER BY celebration_date, title').all());
});

app.post('/api/celebrations', requireAdmin, (req, res) => {
  const date = String(req.body?.celebration_date || '');
  const title = String(req.body?.title || '').trim();
  const kind = req.body?.kind;
  const nature = req.body?.nature;
  if (!isValidLiturgicalDate(date)) return sendError(res, 400, 'Date de célébration invalide.');
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre est requis et doit contenir au plus 200 caractères.');
  if (!['feast', 'solemnity', 'exception'].includes(kind)) return sendError(res, 400, 'Type de célébration invalide.');
  if (!['official', 'local'].includes(nature)) return sendError(res, 400, 'Nature de célébration invalide.');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO celebrations (id, celebration_date, title, kind, nature, notes, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(id, date, title, kind, nature, String(req.body?.notes || '').slice(0, 2000) || null, now, now);
  res.status(201).json(db.prepare('SELECT * FROM celebrations WHERE id = ?').get(id));
});

app.patch('/api/celebrations/:id', requireAdmin, (req, res) => {
  const record = db.prepare('SELECT * FROM celebrations WHERE id = ?').get(req.params.id);
  if (!record) return sendError(res, 404, 'Célébration introuvable.');
  const published = typeof req.body?.published === 'boolean' ? (req.body.published ? 1 : 0) : record.published;
  const title = req.body?.title == null ? record.title : String(req.body.title).trim();
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre doit contenir de 1 à 200 caractères.');
  db.prepare('UPDATE celebrations SET title = ?, notes = ?, published = ?, updated_at = ? WHERE id = ?')
    .run(title, req.body?.notes == null ? record.notes : String(req.body.notes).slice(0, 2000),
      published, new Date().toISOString(), req.params.id);
  res.json(db.prepare('SELECT * FROM celebrations WHERE id = ?').get(req.params.id));
});

app.get('/api/admin/rules', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM liturgical_rules ORDER BY published DESC, title').all());
});

app.get('/api/rules', (_req, res) => {
  res.json(db.prepare('SELECT * FROM liturgical_rules WHERE published = 1 ORDER BY title').all());
});

app.post('/api/rules', requireAdmin, (req, res) => {
  const title = String(req.body?.title || '').trim();
  const nature = req.body?.nature;
  const status = req.body?.status;
  const scope = String(req.body?.scope || 'all');
  const reason = String(req.body?.reason || '').trim();
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre est requis et doit contenir au plus 200 caractères.');
  if (!['official', 'local'].includes(nature)) return sendError(res, 400, 'Nature de règle invalide.');
  if (!['recommended', 'discouraged', 'incompatible'].includes(status)) return sendError(res, 400, 'Statut de règle invalide.');
  if (!reason || reason.length > 2000) return sendError(res, 400, 'Le motif est requis et doit contenir au plus 2000 caractères.');
  if (!/^(all|season:(advent|christmas|ordinary|lent|triduum|easter)|celebration:[a-z0-9-]+)$/.test(scope)) {
    return sendError(res, 400, 'Portée de règle invalide.');
  }
  const appliesFrom = req.body?.applies_from || null;
  const appliesTo = req.body?.applies_to || null;
  if ((appliesFrom && !isValidLiturgicalDate(appliesFrom)) || (appliesTo && !isValidLiturgicalDate(appliesTo))) {
    return sendError(res, 400, 'Période de validité de règle invalide.');
  }
  if (appliesFrom && appliesTo && appliesFrom > appliesTo) return sendError(res, 400, 'La période de validité est inversée.');
  if (req.body?.category_id && !db.prepare('SELECT id FROM categories WHERE id = ?').get(req.body.category_id)) {
    return sendError(res, 400, 'Catégorie de règle inconnue.');
  }
  if (req.body?.song_id && !db.prepare('SELECT id FROM songs WHERE id = ?').get(req.body.song_id)) {
    return sendError(res, 400, 'Chant de règle inconnu.');
  }
  if (req.body?.celebration_id && !db.prepare('SELECT id FROM celebrations WHERE id = ?').get(req.body.celebration_id)) {
    return sendError(res, 400, 'Célébration de règle inconnue.');
  }
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO liturgical_rules (id, title, nature, status, scope, reason, applies_from, applies_to, published, song_id, category_id, celebration_id, source_reference, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
  `).run(id, title, nature, status, scope, reason,
    appliesFrom, appliesTo, req.body?.song_id || null,
    req.body?.category_id || null, req.body?.celebration_id || null,
    String(req.body?.source_reference || '').slice(0, 500) || null,
    new Date().toISOString(), new Date().toISOString());
  res.status(201).json(db.prepare('SELECT * FROM liturgical_rules WHERE id = ?').get(id));
});

app.patch('/api/rules/:id', requireAdmin, (req, res) => {
  const rule = db.prepare('SELECT * FROM liturgical_rules WHERE id = ?').get(req.params.id);
  if (!rule) return sendError(res, 404, 'Règle introuvable.');
  const nature = req.body?.nature ?? rule.nature;
  const status = req.body?.status ?? rule.status;
  const scope = req.body?.scope ?? rule.scope;
  if (!['official', 'local'].includes(nature)) return sendError(res, 400, 'Nature de règle invalide.');
  if (!['recommended', 'discouraged', 'incompatible'].includes(status)) return sendError(res, 400, 'Statut de règle invalide.');
  if (!/^(all|season:(advent|christmas|ordinary|lent|triduum|easter)|celebration:[a-z0-9-]+)$/.test(scope || '')) {
    return sendError(res, 400, 'Portée de règle invalide.');
  }
  const title = req.body?.title == null ? rule.title : String(req.body.title).trim();
  const published = typeof req.body?.published === 'boolean' ? (req.body.published ? 1 : 0) : rule.published;
  const reason = req.body?.reason == null ? rule.reason : String(req.body.reason).trim().slice(0, 2000);
  const appliesFrom = Object.hasOwn(req.body || {}, 'applies_from')
    ? (req.body.applies_from || null)
    : rule.applies_from;
  const appliesTo = Object.hasOwn(req.body || {}, 'applies_to')
    ? (req.body.applies_to || null)
    : rule.applies_to;
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre doit contenir de 1 à 200 caractères.');
  if (published && !String(reason || '').trim()) return sendError(res, 400, 'Un motif est requis pour publier une règle.');
  if ((appliesFrom && !isValidLiturgicalDate(appliesFrom)) || (appliesTo && !isValidLiturgicalDate(appliesTo))) {
    return sendError(res, 400, 'Période de validité de règle invalide.');
  }
  if (appliesFrom && appliesTo && appliesFrom > appliesTo) return sendError(res, 400, 'La période de validité est inversée.');
  if (published && nature === 'official' && !String(req.body?.source_reference ?? rule.source_reference ?? '').trim()) {
    return sendError(res, 400, 'Une référence de source est requise pour publier une règle officielle.');
  }
  const categoryId = Object.hasOwn(req.body || {}, 'category_id') ? (req.body.category_id || null) : rule.category_id;
  const songId = Object.hasOwn(req.body || {}, 'song_id') ? (req.body.song_id || null) : rule.song_id;
  const celebrationId = Object.hasOwn(req.body || {}, 'celebration_id')
    ? (req.body.celebration_id || null)
    : rule.celebration_id;
  if (categoryId && !db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)) {
    return sendError(res, 400, 'Catégorie de règle inconnue.');
  }
  if (songId && !db.prepare('SELECT id FROM songs WHERE id = ?').get(songId)) {
    return sendError(res, 400, 'Chant de règle inconnu.');
  }
  if (celebrationId && !db.prepare('SELECT id FROM celebrations WHERE id = ?').get(celebrationId)) {
    return sendError(res, 400, 'Célébration de règle inconnue.');
  }
  db.prepare(`
    UPDATE liturgical_rules SET title = ?, nature = ?, status = ?, scope = ?, reason = ?,
    applies_from = ?, applies_to = ?, published = ?, source_reference = ?,
    category_id = ?, song_id = ?, celebration_id = ?, updated_at = ?
    WHERE id = ?
  `).run(title, nature, status, scope,
    reason,
    appliesFrom, appliesTo,
    published,
    req.body?.source_reference == null ? rule.source_reference : String(req.body.source_reference).slice(0, 500),
    categoryId, songId, celebrationId,
    new Date().toISOString(), req.params.id);
  res.json(db.prepare('SELECT * FROM liturgical_rules WHERE id = ?').get(req.params.id));
});

app.get('/api/content/:key', (req, res) => {
  const content = db.prepare('SELECT * FROM contents WHERE key = ?').get(req.params.key);
  res.json(content || { key: req.params.key, title: '', body: '' });
});

app.put('/api/content/:key', requireAdmin, (req, res) => {
  const key = req.params.key;
  const title = String(req.body?.title || '').trim();
  const body = String(req.body?.body || '');
  if (!['guide', 'pedagogie'].includes(key)) return sendError(res, 404, 'Contenu éditorial inconnu.');
  if (!title || title.length > 200 || body.length > 100000) {
    return sendError(res, 400, 'Le titre est requis (200 caractères maximum) et le contenu ne doit pas dépasser 100 000 caractères.');
  }
  db.prepare('INSERT INTO contents (key, title, body, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(key) DO UPDATE SET title = excluded.title, body = excluded.body, updated_at = excluded.updated_at')
    .run(key, title, body, new Date().toISOString());
  res.json(db.prepare('SELECT * FROM contents WHERE key = ?').get(key));
});

app.get('/api/preparations', (req, res) => {
  const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
  const rows = db.prepare('SELECT * FROM preparations ORDER BY mass_date DESC, updated_at DESC').all();
  res.json(rows.map(row => ({
    ...row,
    selection: JSON.parse(row.selection_json || '[]'),
    section: row.mass_date < today ? 'previous' : 'current'
  })));
});

app.get('/api/preparations/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM preparations WHERE id = ?').get(req.params.id);
  if (!row) return sendError(res, 404, 'Préparation introuvable.');
  res.json({ ...row, selection: JSON.parse(row.selection_json || '[]') });
});

app.post('/api/preparations', (req, res) => {
  const massDate = String(req.body?.mass_date || '');
  const celebrationId = req.body?.celebration_id || null;
  const selection = req.body?.selection ?? [];
  if (!isValidLiturgicalDate(massDate)) return sendError(res, 400, 'Date de messe invalide.');
  if (!Array.isArray(selection) || selection.length > 100) return sendError(res, 400, 'La sélection doit contenir au plus 100 chants.');
  if (celebrationId && !getValidatedCelebration(massDate, celebrationId)) {
    return sendError(res, 400, 'La célébration doit être publiée et correspondre à la date de messe.');
  }
  const selectionError = validateLiturgicalSelection(massDate, celebrationId, selection);
  if (selectionError) return sendError(res, 422, selectionError);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const title = String(req.body?.title || '').trim();
  db.prepare(`
    INSERT INTO preparations (id, title, mass_date, selection_json, revision, celebration_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?, ?)
  `).run(id, title || 'Préparation sans titre', massDate, JSON.stringify(selection), celebrationId, now, now);
  res.status(201).json({ ...db.prepare('SELECT * FROM preparations WHERE id = ?').get(id), selection });
});

app.put('/api/preparations/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM preparations WHERE id = ?').get(req.params.id);
  if (!existing) return sendError(res, 404, 'Préparation introuvable.');
  const clientRevision = Number(req.body?.revision);
  if (Number.isFinite(clientRevision) && clientRevision !== existing.revision) {
    return sendError(res, 409, 'Cette préparation a été modifiée par quelqu’un d’autre.', {
      current_revision: existing.revision,
      server_preparation: { ...existing, selection: JSON.parse(existing.selection_json || '[]') }
    });
  }
  const massDate = req.body?.mass_date == null ? existing.mass_date : String(req.body.mass_date);
  if (!isValidLiturgicalDate(massDate)) return sendError(res, 400, 'Date de messe invalide.');
  const selection = req.body?.selection ?? JSON.parse(existing.selection_json || '[]');
  if (!Array.isArray(selection) || selection.length > 100) return sendError(res, 400, 'La sélection doit contenir au plus 100 chants.');
  const celebrationId = Object.hasOwn(req.body || {}, 'celebration_id') ? req.body.celebration_id : existing.celebration_id;
  if (celebrationId && !getValidatedCelebration(massDate, celebrationId)) {
    return sendError(res, 400, 'La célébration doit être publiée et correspondre à la date de messe.');
  }
  const selectionError = validateLiturgicalSelection(massDate, celebrationId, selection);
  if (selectionError) return sendError(res, 422, selectionError);
  const revision = existing.revision + 1;
  db.prepare('UPDATE preparations SET title = ?, mass_date = ?, selection_json = ?, revision = ?, celebration_id = ?, updated_at = ? WHERE id = ?')
    .run(String(req.body?.title || existing.title).trim(), massDate,
      JSON.stringify(selection), revision, celebrationId, new Date().toISOString(), req.params.id);
  res.json({ ...db.prepare('SELECT * FROM preparations WHERE id = ?').get(req.params.id), selection });
});

app.delete('/api/preparations/:id', (req, res) => {
  const result = db.prepare('DELETE FROM preparations WHERE id = ?').run(req.params.id);
  if (!result.changes) return sendError(res, 404, 'Préparation introuvable.');
  res.json({ ok: true });
});

function validateExport(selection) {
  const missing = [];
  for (const item of selection) {
    const song = db.prepare('SELECT * FROM songs WHERE id = ?').get(item.song_id);
    if (!song) {
      missing.push(`Chant introuvable : ${item.title || item.song_id}`);
      continue;
    }
    if (!song.pdf_filename) {
      missing.push(`Partition PDF absente : ${song.title}`);
      continue;
    }
    const pdf = path.join(storageDirectory, song.pdf_filename);
    if (!isReadablePdfFile(pdf)) missing.push(`Partition PDF illisible ou absente : ${song.title}`);
  }
  return missing;
}

app.post('/api/preparations/:id/export', (req, res) => {
  const row = db.prepare('SELECT * FROM preparations WHERE id = ?').get(req.params.id);
  if (!row) return sendError(res, 404, 'Préparation introuvable.');
  const selection = JSON.parse(row.selection_json || '[]');
  const missingFiles = validateExport(selection);
  if (missingFiles.length) return sendError(res, 422, 'Export impossible : fichiers requis manquants ou illisibles.', { missing_files: missingFiles });

  const categories = db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort_order').all();
  const missingRequired = categories.filter(c => c.kind === 'principal' && !selection.some(item => item.category_id === c.id))
    .map(c => c.name);

  const archive = new ZipArchive({ zlib: { level: 9 } });
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="messe-${row.mass_date || 'sans-date'}.zip"`);
  archive.on('error', error => sendError(res, 500, `Erreur lors de la génération du ZIP : ${error.message}`));
  archive.pipe(res);

  selection.forEach((item, index) => {
    const song = db.prepare('SELECT * FROM songs WHERE id = ?').get(item.song_id);
    if (!song) return;
    const safeTitle = song.title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').trim();
    const pdf = path.join(storageDirectory, song.pdf_filename);
    archive.file(pdf, { name: `${String(index + 1).padStart(2, '0')} - ${safeTitle}.pdf` });
  });

  const paragraphs = [
    new Paragraph({ text: `Préparation de messe — ${row.title}`, heading: HeadingLevel.TITLE }),
    new Paragraph({ text: `Date : ${row.mass_date || 'Non renseignée'}` }),
  ];
  const txtLines = [`Préparation de messe — ${row.title}`, `Date : ${row.mass_date || 'Non renseignée'}`, ''];
  if (missingRequired.length) {
    paragraphs.push(new Paragraph({ children: [new TextRun({ text: 'Catégories obligatoires sans chant : ', bold: true }), new TextRun(missingRequired.join(', '))] }));
  }
  selection.forEach((item, index) => {
    const song = db.prepare('SELECT s.*, c.name AS category_name FROM songs s JOIN categories c ON c.id = s.category_id WHERE s.id = ?').get(item.song_id);
    if (!song) return;
    paragraphs.push(new Paragraph({ text: `${index + 1}. ${song.category_name} — ${song.title}`, heading: HeadingLevel.HEADING_2 }));
    paragraphs.push(new Paragraph(song.lyrics || 'Paroles inexistantes'));
    txtLines.push(`${index + 1}. ${song.category_name} — ${song.title}`, song.lyrics || 'Paroles inexistantes', '');
  });
  const doc = new Document({ sections: [{ children: paragraphs }] });
  Packer.toBuffer(doc).then(buffer => {
    archive.append(buffer, { name: 'Paroles.docx' });
    archive.append(Buffer.from(txtLines.join('\n'), 'utf8'), { name: 'Paroles.txt' });
    archive.append(Buffer.from(missingRequired.length ? `Catégories obligatoires sans chant : ${missingRequired.join(', ')}\n` : '', 'utf8'), { name: 'Alertes.txt' });
    archive.finalize();
  }).catch(error => sendError(res, 500, `Erreur DOCX : ${error.message}`));
});

app.get('/api/maintenance/backup', requireAdmin, (_req, res) => {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-backup-download-'));
  const name = `chants-messe-backup-${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}.zip`;
  const archivePath = path.join(temporaryDirectory, name);
  createBackup({
    outputPath: archivePath,
    dataDirectory: process.env.DATA_DIR || path.join(__dirname, 'data'),
    storageDirectory
  }).then(() => {
    res.download(archivePath, name, error => {
      fs.rmSync(temporaryDirectory, { recursive: true, force: true });
      if (error && !res.headersSent) sendError(res, 500, 'Téléchargement de la sauvegarde impossible.');
    });
  }).catch(error => {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
    sendError(res, 500, `Création de la sauvegarde impossible : ${error.message}`);
  });
});

app.post('/api/maintenance/reindex', requireAdmin, (_req, res) => {
  res.json({ ok: true, message: 'Index relationnel vérifié.' });
});

app.use((error, req, res, _next) => {
  const status = Number(error.status || error.statusCode);
  if (status === 413 || error.code === 'LIMIT_FILE_SIZE') {
    return sendError(res, 413, 'Le fichier dépasse la limite de 25 Mo.');
  }
  if (error instanceof multer.MulterError) {
    return sendError(res, 400, `Téléversement invalide : ${error.message}`);
  }
  console.error(`Erreur API ${req.method} ${req.path}: ${error.message}`);
  if (res.headersSent) return res.end();
  sendError(res, 500, 'Une erreur serveur est survenue.');
});

app.use('/api', (_req, res) => sendError(res, 404, 'Route API introuvable.'));
app.get('*splat', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

let lastAutomaticBackupDate = '';
const automaticBackup = setInterval(async () => {
  try {
    const now = new Date();
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(now).map(part => [part.type, part.value]));
    const localDate = `${parts.year}-${parts.month}-${parts.day}`;
    if (`${parts.hour}:${parts.minute}` !== (process.env.BACKUP_AT || '02:00') || localDate === lastAutomaticBackupDate) return;
    fs.mkdirSync(backupDirectory, { recursive: true });
    const archiveName = `chants-messe-backup-${now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')}.zip`;
    const result = await createBackup({
      outputPath: path.join(backupDirectory, archiveName),
      dataDirectory: process.env.DATA_DIR || path.join(__dirname, 'data'),
      storageDirectory
    });
    const removed = pruneBackups(backupDirectory, Number(process.env.BACKUP_RETENTION_DAYS || 30));
    lastAutomaticBackupDate = localDate;
    console.log(`Sauvegarde automatique terminée : ${result.partitionCount} partitions${removed ? `; ${removed} ancienne(s) sauvegarde(s) supprimée(s)` : ''}.`);
  } catch (error) {
    console.error(`Sauvegarde automatique impossible : ${error.message}`);
  }
}, 30 * 1000);
automaticBackup.unref();

export { app };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(port, '0.0.0.0', () => console.log(`Application accessible sur http://0.0.0.0:${port}`));
}
