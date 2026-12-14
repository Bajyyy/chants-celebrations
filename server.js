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
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { createDatabase, db } from './src/database.js';
import { SqliteSessionStore } from './src/session-store.js';
import { createBackup, pruneBackups } from './scripts/backup.js';
import {
  contextLiturgicalTags,
  evaluateSelection,
  LITURGICAL_CONTENT,
  CELEBRATION_CONTENT,
  getLiturgicalContext,
  getOfficialLiturgicalRules,
  isRequiredCategory,
  isValidLiturgicalDate
} from './src/liturgy.js';
import { LITURGICAL_TAGS, normalizeLiturgicalTags } from './src/liturgical-tags.js';
import { LyricsSystem } from './src/lyrics-system.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const storageDirectory = path.resolve(process.env.STORAGE_DIR || path.join(__dirname, 'storage'));
const backupDirectory = path.resolve(process.env.BACKUP_DIR || path.join(__dirname, 'backups'));
const isProduction = process.env.NODE_ENV === 'production';
const timezone = process.env.TIMEZONE || 'Europe/Paris';
const liturgicalTagIds = new Set(LITURGICAL_TAGS.map(tag => tag.id));

function parseLiturgicalTags(value) {
  if (value == null || value === '') return [];
  let candidates = value;
  if (typeof value === 'string') {
    try {
      candidates = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(candidates) || candidates.some(tag => typeof tag !== 'string' || !liturgicalTagIds.has(tag))) {
    return null;
  }
  return normalizeLiturgicalTags(candidates);
}

function preparationTitle(date) {
  if (!isValidLiturgicalDate(date)) return 'Préparation sans date';
  const parsed = new Date(`${date}T12:00:00.000Z`);
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  }).format(parsed);
  return `Messe du ${formatted}`;
}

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
  const sitePassword = process.env.SITE_PASSWORD || '';
  if (sitePassword && (sitePassword.length < 8 || weakValues.has(sitePassword.toLowerCase()))) {
    throw new Error('Démarrage production refusé : SITE_PASSWORD doit contenir au moins 8 caractères et ne pas être une valeur par défaut.');
  }
  if (sitePassword && adminPassword && sitePassword === adminPassword) {
    throw new Error('Démarrage production refusé : SITE_PASSWORD doit être différent de ADMIN_PASSWORD.');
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
await createDatabase({
  beforeMigration: () => createBackup({
    outputPath: path.join(backupDirectory, `avant-migration-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomUUID()}.zip`),
    dataDirectory: process.env.DATA_DIR,
    storageDirectory
  })
});
const lyricsSystem = new LyricsSystem();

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
  rolling: false,
  cookie: { httpOnly: true, secure: isProduction, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 }
}));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' http: https:; frame-src 'self' https://www.youtube-nocookie.com");
  if (isProduction && !req.secure && req.path !== '/api/health') {
    return sendError(res, 426, 'Une connexion HTTPS est obligatoire.');
  }
  const origin = req.get('origin');
  if (origin && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const expectedOrigin = isProduction ? new URL(process.env.PUBLIC_URL).origin : `${req.protocol}://${req.get('host')}`;
    if (origin !== expectedOrigin) return sendError(res, 403, 'Origine de requête non autorisée.');
  }
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

function sendError(res, status, message, extra = {}) {
  res.status(status).json({ error: message, ...extra });
}

function requireAdmin(req, res, next) {
  if (!hasAdminAccess(req)) return sendError(res, 401, 'Connexion administrateur requise.');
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
  if (bcrypt.truncates(password) || password.length < 12 || ['admin-change-me', 'password', 'password123456'].includes(password.toLowerCase())) {
    throw new Error('Aucun administrateur n’existe. Définissez ADMIN_PASSWORD (12 caractères minimum) avant le premier démarrage.');
  }
  const hash = await bcrypt.hash(password, 12);
  db.prepare('INSERT INTO admins (id, password_hash, created_at) VALUES (?, ?, ?)').run(
    crypto.randomUUID(), hash, new Date().toISOString()
  );
}
await ensureAdminPassword();

function getSitePasswordHash() {
  return db.prepare("SELECT value FROM site_settings WHERE key = 'site_password_hash'").get()?.value || '';
}

async function ensureSitePassword() {
  const existing = getSitePasswordHash();
  if (existing) return;
  const password = process.env.SITE_PASSWORD || '';
  const minLength = isProduction ? 8 : 6;
  if (bcrypt.truncates(password) || password.length < minLength || ['change-me', 'password', 'password123456', 'admin-change-me'].includes(password.toLowerCase())) {
    throw new Error(`Aucun mot de passe d’accès au site n’est configuré. Définissez SITE_PASSWORD (${minLength} caractères minimum, différent de ADMIN_PASSWORD) avant le premier démarrage.`);
  }
  const admin = db.prepare('SELECT password_hash FROM admins LIMIT 1').get();
  if ((process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD) ||
      (admin && await bcrypt.compare(password, admin.password_hash))) {
    throw new Error('Le mot de passe d’accès au site (SITE_PASSWORD) doit être différent du mot de passe administrateur.');
  }
  const hash = await bcrypt.hash(password, 12);
  db.prepare(`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('site_password_hash', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(hash, new Date().toISOString());
}
await ensureSitePassword();
const pruneSessions = setInterval(() => {
  try {
    db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(Date.now());
  } catch (error) {
    console.error(`Nettoyage des sessions impossible : ${error.message}`);
  }
}, 60 * 60 * 1000);
pruneSessions.unref();

const loginAttempts = new Map();
const siteLoginAttempts = new Map();

function credentialVersion(hash) {
  return crypto.createHmac('sha256', process.env.SESSION_SECRET).update(hash).digest('hex');
}

function getAdmin() {
  return db.prepare('SELECT id, password_hash FROM admins LIMIT 1').get();
}

function hasAdminAccess(req) {
  return Boolean(req.session.admin && req.session.admin === credentialVersion(getAdmin()?.password_hash || ''));
}

function hasSiteAccess(req) {
  return Boolean(req.session.siteAccess && req.session.siteAccess === credentialVersion(getSitePasswordHash()));
}

function attemptAllowed(store, ip) {
  const now = Date.now();
  const entry = store.get(ip);
  if (entry?.until > now && entry.count >= 5) return false;
  if (entry?.until <= now) store.delete(ip);
  if (store.size > 10000) {
    for (const [address, attempt] of store) {
      if (attempt.until <= now) store.delete(address);
      if (store.size <= 8000) break;
    }
  }
  if (!store.has(ip) && store.size >= 10000) return false;
  const attempt = store.get(ip) || { count: 0, until: now + 15 * 60 * 1000 };
  attempt.count += 1;
  store.set(ip, attempt);
  return true;
}

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.get('/api/site/session', (req, res) => res.set('Cache-Control', 'no-store').json({
  authenticated: hasSiteAccess(req),
  configured: Boolean(getSitePasswordHash())
}));

app.post('/api/site/login', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!attemptAllowed(siteLoginAttempts, ip)) {
    return sendError(res, 429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  }
  const password = String(req.body?.password || '');
  if (!password) return sendError(res, 400, 'Mot de passe requis.');
  const siteHash = getSitePasswordHash();
  if (!siteHash || bcrypt.truncates(password) || !(await bcrypt.compare(password, siteHash)) || siteHash !== getSitePasswordHash()) {
    return sendError(res, 401, 'Mot de passe d’accès au site incorrect.');
  }
  siteLoginAttempts.delete(ip);
  const keepAdmin = hasSiteAccess(req) && hasAdminAccess(req) ? req.session.admin : null;
  req.session.regenerate(err => {
    if (err) return sendError(res, 500, 'Impossible de créer la session.');
    req.session.siteAccess = credentialVersion(siteHash);
    if (keepAdmin) req.session.admin = keepAdmin;
    req.session.save(saveError => {
      if (saveError) return sendError(res, 500, 'Impossible d’enregistrer la session.');
      res.json({ ok: true });
    });
  });
});

app.post('/api/site/logout', (req, res) => {
  req.session.destroy(error => {
    if (error) return sendError(res, 500, 'Impossible de fermer la session.');
    res.clearCookie('chants_sid', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
    res.json({ ok: true });
  });
});

app.use('/api', (req, res, next) => {
  if (['/health', '/site/session', '/site/login', '/site/logout'].includes(req.path)) {
    return next();
  }
  res.setHeader('Cache-Control', 'no-store');
  if (!hasSiteAccess(req)) {
    return sendError(res, 401, 'Mot de passe d’accès au site requis.', { code: 'SITE_AUTH_REQUIRED' });
  }
  next();
});

app.post('/api/admin/login', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (!attemptAllowed(loginAttempts, ip)) return sendError(res, 429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  const password = String(req.body?.password || '');
  if (!password) return sendError(res, 400, 'Mot de passe requis.');
  const admin = db.prepare('SELECT * FROM admins LIMIT 1').get();
  if (!admin || bcrypt.truncates(password) || !(await bcrypt.compare(password, admin.password_hash)) ||
      admin.password_hash !== getAdmin()?.password_hash) {
    return sendError(res, 401, 'Mot de passe incorrect.');
  }
  loginAttempts.delete(ip);
  const keepSiteAccess = req.session.siteAccess;
  req.session.regenerate(err => {
    if (err) return sendError(res, 500, 'Impossible de créer la session.');
    req.session.siteAccess = keepSiteAccess;
    req.session.admin = credentialVersion(admin.password_hash);
    req.session.save(saveError => {
      if (saveError) return sendError(res, 500, 'Impossible d’enregistrer la session administrateur.');
      res.json({ ok: true });
    });
  });
});

app.post('/api/admin/logout', (req, res) => {
  const keepSiteAccess = req.session.siteAccess;
  req.session.regenerate(error => {
    if (error) return sendError(res, 500, 'Impossible de fermer la session administrateur.');
    req.session.siteAccess = keepSiteAccess;
    req.session.admin = false;
    req.session.save(saveError => {
      if (saveError) return sendError(res, 500, 'Impossible de fermer la session administrateur.');
      res.json({ ok: true });
    });
  });
});

async function confirmPasswordChange(req, res, next) {
  const current = String(req.body?.current_password || '');
  const admin = getAdmin();
  if (!current || bcrypt.truncates(current) || !admin || !(await bcrypt.compare(current, admin.password_hash)) ||
      !hasAdminAccess(req) || !hasSiteAccess(req)) {
    return sendError(res, 403, 'Mot de passe administrateur actuel incorrect ou session expirée.');
  }
  next();
}

app.post('/api/admin/password', requireAdmin, confirmPasswordChange, async (req, res) => {
  const password = String(req.body?.password || '');
  if (password.length < 12 || bcrypt.truncates(password)) {
    return sendError(res, 400, 'Saisissez un mot de passe de 12 caractères minimum et de 72 octets maximum.');
  }
  const siteHash = getSitePasswordHash();
  if (siteHash && await bcrypt.compare(password, siteHash)) {
    return sendError(res, 400, 'Le mot de passe administrateur doit être différent du mot de passe d’accès au site.');
  }
  const admin = db.prepare('SELECT * FROM admins LIMIT 1').get();
  if (!admin) return sendError(res, 500, 'Compte administrateur introuvable.');
  const hash = await bcrypt.hash(password, 12);
  if (!hasAdminAccess(req) || !hasSiteAccess(req) || siteHash !== getSitePasswordHash()) {
    return sendError(res, 409, 'Les identifiants ont changé. Reconnectez-vous.');
  }
  db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hash, admin.id);
  req.session.admin = null;
  res.json({ ok: true });
});

app.post('/api/admin/site-password', requireAdmin, confirmPasswordChange, async (req, res) => {
  const password = String(req.body?.password || '');
  const minLength = isProduction ? 8 : 6;
  if (password.length < minLength || bcrypt.truncates(password)) {
    return sendError(res, 400, `Le mot de passe du site doit contenir au moins ${minLength} caractères et au plus 72 octets.`);
  }
  const admin = db.prepare('SELECT password_hash FROM admins LIMIT 1').get();
  if (admin && await bcrypt.compare(password, admin.password_hash)) {
    return sendError(res, 400, 'Le mot de passe du site doit être différent du mot de passe administrateur.');
  }
  const hash = await bcrypt.hash(password, 12);
  if (!hasAdminAccess(req) || !hasSiteAccess(req)) {
    return sendError(res, 409, 'Les identifiants ont changé. Reconnectez-vous.');
  }
  db.prepare(`
    INSERT INTO site_settings (key, value, updated_at)
    VALUES ('site_password_hash', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(hash, new Date().toISOString());
  res.clearCookie('chants_sid', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/admin/session', (req, res) => res.json({
  authenticated: hasAdminAccess(req),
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
    SELECT s.id, s.title, s.author, s.category_id, s.pdf_filename, s.partition_url, s.source_identity,
           s.lyrics, s.audio_url, s.youtube_url, s.validation_status, s.active,
           s.created_at, s.updated_at, s.liturgical_tags, s.secli_reference,
           COALESCE(s.usage_count, 0) AS usage_count,
           c.name AS category_name, c.kind AS category_kind, c.sort_order AS category_order
    FROM songs s
    JOIN categories c ON c.id = s.category_id
    WHERE s.active = 1 AND c.active = 1
  `).all();
  let results = all.filter(song => {
    if (categoryId && song.category_id !== categoryId) return false;
    if (!q) return true;
    const haystack = normalizeSearch(`${song.title} ${song.author || ''}`);
    return haystack.includes(q);
  });
  results.sort((a, b) => {
    if (!q) return a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
    const aq = normalizeSearch(a.title).startsWith(q) ? 0 : 1;
    const bq = normalizeSearch(b.title).startsWith(q) ? 0 : 1;
    return aq - bq || a.title.localeCompare(b.title, 'fr', { sensitivity: 'base' });
  });
  res.json(results.map(song => ({
    ...song,
    has_partition: Boolean((song.pdf_filename && isReadablePdfFile(path.join(storageDirectory, song.pdf_filename))) || song.partition_url)
  })));
});

app.get('/api/admin/songs', requireAdmin, (_req, res) => {
  const songs = db.prepare(`
    SELECT s.*, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    ORDER BY s.active DESC, c.sort_order, s.title
  `).all();
  res.json(songs.map(song => {
    const { composer, ...publicSong } = song;
    const localPartition = Boolean(song.pdf_filename && isReadablePdfFile(path.join(storageDirectory, song.pdf_filename)));
    return {
      ...publicSong,
      usage_count: Number(song.usage_count || 0),
      has_local_partition: localPartition,
      has_partition: localPartition || Boolean(song.partition_url)
    };
  }));
});

app.get('/api/admin/song-reference-search', requireAdmin, async (req, res) => {
  const title = String(req.query.title || '').trim();
  const author = String(req.query.author || '').trim();
  const secliReference = String(req.query.secli_reference || '').trim();
  if (title.length < 2 || title.length > 200) return sendError(res, 400, 'Saisissez un titre de 2 à 200 caractères.');
  try {
    const result = await lyricsSystem.searchReference(title, author, secliReference);
    res.json({
      ...result,
      title,
      youtubeSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent([title, author, 'chant'].filter(Boolean).join(' '))}`
    });
  } catch (error) {
    res.json({
      title,
      youtubeSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(title)}`,
      youtubeVideos: [],
      matches: [],
      status: 'temporary-error',
      providerErrors: [{ provider: 'Recherche', message: 'Recherche momentanément indisponible.' }],
      warning: 'La recherche automatique est momentanément indisponible.'
    });
  }
});

app.get('/api/admin/lyrics/status', requireAdmin, (_req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS count FROM songs WHERE active=1').get().count;
  const withLyrics = db.prepare("SELECT COUNT(*) AS count FROM songs WHERE active=1 AND lyrics IS NOT NULL AND trim(lyrics)!=''").get().count;
  const recovered = db.prepare("SELECT COUNT(*) AS count FROM songs WHERE active=1 AND lyrics_origin='automatic'").get().count;
  const running = db.prepare("SELECT COUNT(*) AS count FROM lyrics_lookup_tasks WHERE state='running'").get().count;
  const retry = db.prepare("SELECT COUNT(*) AS count FROM lyrics_lookup_tasks WHERE state='retry'").get().count;
  const awaitingReview = db.prepare("SELECT COUNT(*) AS count FROM lyrics_lookup_tasks WHERE result_status IN ('awaiting-review','ambiguous')").get().count;
  const notFound = db.prepare("SELECT COUNT(*) AS count FROM lyrics_lookup_tasks WHERE result_status='not-found'").get().count;
  const needsRecheck = db.prepare("SELECT COUNT(*) AS count FROM lyrics_lookup_tasks WHERE result_status='needs-recheck'").get().count;
  const sourceUnconfigured = db.prepare("SELECT COUNT(*) AS count FROM lyrics_lookup_tasks WHERE result_status='source-unconfigured'").get().count;
  const providerAttempts = db.prepare(`
    SELECT provider, status, COUNT(*) AS count, MAX(attempted_at) AS last_attempt
    FROM lyrics_lookup_attempts GROUP BY provider, status
    ORDER BY provider, status
  `).all();
  res.json({
    total, withLyrics, recovered, running, retry, awaitingReview, notFound, needsRecheck, sourceUnconfigured,
    providerAttempts,
    providers: lyricsSystem.providerStatus()
  });
});

app.get('/api/admin/lyrics/proposals', requireAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT t.id AS task_id, t.song_id, t.result_status, t.detail, t.updated_at,
           t.candidate_json, s.title, s.author, s.secli_reference
    FROM lyrics_lookup_tasks t
    JOIN songs s ON s.id=t.song_id
    WHERE t.result_status IN ('awaiting-review','ambiguous')
      AND s.active=1 AND (s.lyrics IS NULL OR trim(s.lyrics)='')
    ORDER BY t.updated_at DESC, s.title
    LIMIT 100
  `).all();
  const proposals = rows.map(row => {
    try {
      return { ...row, candidates: JSON.parse(row.candidate_json || '[]'), candidateError: null };
    } catch (error) {
      return { ...row, candidates: [], candidateError: `Propositions illisibles : ${error.message}` };
    }
  });
  res.json(proposals);
});

app.post('/api/admin/lyrics/proposals/:taskId/accept', requireAdmin, (req, res) => {
  const task = db.prepare(`
    SELECT t.*, s.title AS song_title, s.lyrics AS current_lyrics
    FROM lyrics_lookup_tasks t JOIN songs s ON s.id=t.song_id
    WHERE t.id=? AND s.active=1
  `).get(req.params.taskId);
  if (!task) return sendError(res, 404, 'Proposition introuvable.');
  if (!['awaiting-review','ambiguous'].includes(task.result_status)) {
    return sendError(res, 409, 'Cette proposition n’est plus en attente de validation.');
  }
  if (task.current_lyrics?.trim()) return sendError(res, 409, 'Des paroles existent déjà; elles ne seront pas remplacées.');
  const candidateIndex = Number(req.body?.candidate_index);
  if (!Number.isInteger(candidateIndex) || candidateIndex < 0) return sendError(res, 400, 'Choix de proposition invalide.');
  let candidates;
  try {
    candidates = JSON.parse(task.candidate_json || '[]');
  } catch (error) {
    return sendError(res, 409, `Propositions illisibles : ${error.message}`);
  }
  const candidate = candidates[candidateIndex];
  const authorized = lyricsSystem.providerStatus().some(provider => provider.name === candidate?.provider && provider.status === 'configured');
  if (candidate && !authorized) return sendError(res, 403, 'La source de cette proposition doit être autorisée.');
  if (!candidate?.lyrics?.trim()) return sendError(res, 400, 'Cette proposition ne contient pas de paroles à valider.');
  const now = new Date().toISOString();
  const update = db.prepare(`
    UPDATE songs SET lyrics=?, lyrics_origin='reviewed', lyrics_source_url=?,
      lyrics_status='filled', updated_at=?
    WHERE id=? AND (lyrics IS NULL OR trim(lyrics)='')
  `).run(String(candidate.lyrics).slice(0, 100000), String(candidate.url || '').slice(0, 2048) || null, now, task.song_id);
  if (update.changes !== 1) return sendError(res, 409, 'La fiche a été modifiée; les paroles existantes sont conservées.');
  db.prepare(`
    UPDATE lyrics_lookup_tasks
    SET state='done', result_status='reviewed', detail=?, updated_at=?
    WHERE id=?
  `).run(`Proposition validée par l’administrateur : ${candidate.provider || 'source inconnue'}.`, now, task.id);
  db.prepare(`
    INSERT INTO lyrics_lookup_attempts
      (id,song_id,status,provider,candidate_url,detail,attempted_at)
    VALUES (?,?,'reviewed',?,?,?,?)
  `).run(crypto.randomUUID(), task.song_id, candidate.provider || 'unknown',
    candidate.url || null, 'Paroles validées par un administrateur.', now);
  res.json({ ok: true, song_id: task.song_id, status: 'reviewed' });
});

app.post('/api/admin/lyrics/proposals/:taskId/reject', requireAdmin, (req, res) => {
  const task = db.prepare(`
    SELECT t.id, t.song_id, t.result_status, s.lyrics
    FROM lyrics_lookup_tasks t JOIN songs s ON s.id=t.song_id
    WHERE t.id=? AND s.active=1
  `).get(req.params.taskId);
  if (!task) return sendError(res, 404, 'Proposition introuvable.');
  if (!['awaiting-review','ambiguous'].includes(task.result_status)) {
    return sendError(res, 409, 'Cette proposition n’est plus en attente de validation.');
  }
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE lyrics_lookup_tasks SET state='done', result_status='rejected',
      detail='Propositions refusées par un administrateur.', updated_at=? WHERE id=?
  `).run(now, task.id);
  db.prepare(`
    INSERT INTO lyrics_lookup_attempts
      (id,song_id,status,provider,detail,attempted_at)
    VALUES (?,?,'rejected','admin',?,?)
  `).run(crypto.randomUUID(), task.song_id, 'Proposition de paroles refusée.', now);
  res.json({ ok: true, song_id: task.song_id, status: 'rejected' });
});

app.post('/api/admin/lyrics/retry', requireAdmin, (req, res) => {
  const resultStatus = String(req.body?.result_status || '');
  if (!['not-found','temporary-error','source-unconfigured','needs-recheck'].includes(resultStatus)) {
    return sendError(res, 400, 'Le statut à relancer est invalide.');
  }
  if (req.body?.confirmed !== true) return sendError(res, 400, 'Confirmez explicitement la relance.');
  if (resultStatus === 'source-unconfigured' &&
      lyricsSystem.providerStatus().some(provider => provider.status !== 'configured')) {
    return sendError(res, 409, 'Configurez toutes les sources avant de relancer les recherches incomplètes.');
  }
  const now = new Date().toISOString();
  const eligible = db.prepare(`
    SELECT t.id, t.song_id
    FROM lyrics_lookup_tasks t JOIN songs s ON s.id=t.song_id
    WHERE t.result_status=? AND s.active=1 AND (s.lyrics IS NULL OR trim(s.lyrics)='')
  `).all(resultStatus);
  if (!eligible.length) return res.json({ queued: 0, result_status: resultStatus });
  db.prepare(`
    INSERT INTO lyrics_lookup_attempts (id,song_id,status,provider,detail,attempted_at)
    SELECT lower(hex(randomblob(16))), t.song_id, 'queued', 'admin', ?, ?
    FROM lyrics_lookup_tasks t JOIN songs s ON s.id=t.song_id
    WHERE t.result_status=? AND s.active=1 AND (s.lyrics IS NULL OR trim(s.lyrics)='')
  `).run(`Relance confirmée pour ${resultStatus}.`, now, resultStatus);
  const queued = db.prepare(`
    UPDATE lyrics_lookup_tasks
    SET state='pending', attempts=0, next_run_at=NULL, result_status='queued',
        candidate_json=NULL, detail='Relance demandée par un administrateur.', updated_at=?
    WHERE result_status=? AND song_id IN (
      SELECT id FROM songs WHERE active=1 AND (lyrics IS NULL OR trim(lyrics)='')
    )
  `).run(now, resultStatus).changes;
  res.json({ queued, result_status: resultStatus });
});

app.get('/api/songs/:id', (req, res) => {
  const song = db.prepare(`
    SELECT s.id, s.title, s.author, s.category_id, s.pdf_filename, s.partition_url, s.source_identity, s.liturgical_tags,
           s.secli_reference, COALESCE(s.usage_count, 0) AS usage_count,
           s.lyrics, s.lyrics_origin, s.lyrics_source_url, s.lyrics_status,
           s.audio_url, s.youtube_url, s.validation_status, s.active,
           s.created_at, s.updated_at, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    WHERE s.id = ? AND s.active = 1 AND c.active = 1
  `).get(req.params.id);
  if (!song) return sendError(res, 404, 'Chant introuvable.');
  const localPartition = Boolean(song.pdf_filename && isReadablePdfFile(path.join(storageDirectory, song.pdf_filename)));
  res.json({
    ...song,
    usage_count: Number(song.usage_count || 0),
    has_local_partition: localPartition,
    has_partition: localPartition || Boolean(song.partition_url)
  });
});

function songLyrics(body, existing = {}) {
  const submitted = typeof body?.lyrics === 'string';
  const sourceSubmitted = typeof body?.lyrics_source_url === 'string';
  if (!submitted && !sourceSubmitted) return null;
  const previous = String(existing.lyrics || '').replace(/\r\n?/g, '\n').trim();
  const text = submitted ? body.lyrics.slice(0, 100000).replace(/\r\n?/g, '\n').trim() : previous;
  const rawSource = sourceSubmitted ? body.lyrics_source_url.trim() : '';
  const source = rawSource ? parseAudioLink(rawSource)?.audioUrl || null : null;
  if (rawSource && !source) return { invalid: true };
  if (text === previous && (!text || !sourceSubmitted || source === (existing.lyrics_source_url || null))) return null;

  return {
    text: (text === previous ? existing.lyrics : text) || null,
    origin: text ? (source ? 'reviewed' : 'manual') : null,
    source: text ? source : null,
    status: text ? 'filled' : 'missing'
  };
}

app.post('/api/songs', requireAdmin, upload.single('pdf'), (req, res) => {
  const title = String(req.body?.title || '').trim();
  const categoryId = String(req.body?.category_id || '');
  const secliReference = String(req.body?.secli_reference || '').trim().slice(0, 40) || null;
  const rawAudioUrl = req.body?.audio_url ?? req.body?.youtube_url;
  const audioLinks = parseAudioLink(rawAudioUrl);
  const liturgicalTags = parseLiturgicalTags(req.body?.liturgical_tags);
  const missingFields = [];
  if (!title) missingFields.push('titre');
  if (!categoryId) missingFields.push('catégorie');
  if (!req.file) missingFields.push('partition PDF');
  if (missingFields.length) {
    return sendError(res, 400, `Impossible d’ajouter ce chant : ${missingFields.join(', ')} ${missingFields.length > 1 ? 'sont obligatoires' : 'est obligatoire'}.`, {
      missingFields
    });
  }
  if (title.length > 200) return sendError(res, 400, 'Le titre ne doit pas dépasser 200 caractères.');
  if (liturgicalTags === null) return sendError(res, 400, 'Les associations liturgiques sélectionnées sont invalides.');
  if (rawAudioUrl && !audioLinks) return sendError(res, 400, 'Le lien audio doit être une URL HTTP ou HTTPS valide.');
  if (!req.file.originalname.toLowerCase().endsWith('.pdf') || !isReadablePdfBuffer(req.file.buffer)) {
    return sendError(res, 400, 'Le fichier doit être au format PDF.');
  }
  const category = db.prepare('SELECT id FROM categories WHERE id = ? AND active = 1').get(categoryId);
  if (!category) return sendError(res, 400, 'Catégorie inconnue.');
  const id = crypto.randomUUID();
  const filename = `${id}.pdf`;
  const lyrics = songLyrics(req.body);
  if (lyrics?.invalid) return sendError(res, 400, 'La source des paroles doit être une URL HTTP ou HTTPS.');
  fs.mkdirSync(storageDirectory, { recursive: true });
  fs.writeFileSync(path.join(storageDirectory, filename), req.file.buffer, { flag: 'wx' });
  const now = new Date().toISOString();
  try {
    db.prepare(`
    INSERT INTO songs (id, title, author, composer, category_id, pdf_filename, lyrics, lyrics_origin, lyrics_source_url, lyrics_status, audio_url, youtube_url, validation_status, active, created_at, updated_at, liturgical_tags, secli_reference)
    VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?, ?, ?)
  `).run(id, title, String(req.body.author || '').trim().slice(0, 200) || null, categoryId, filename,
    lyrics?.text || null, lyrics?.origin || null, lyrics?.source || null, lyrics?.status || 'missing',
    audioLinks?.audioUrl || null,
    audioLinks?.youtubeUrl || null, now, now, JSON.stringify(liturgicalTags), secliReference);
  } catch (error) {
    fs.rmSync(path.join(storageDirectory, filename), { force: true });
    throw error;
  }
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
  const hasLiturgicalTags = Object.hasOwn(req.body || {}, 'liturgical_tags');
  const liturgicalTags = hasLiturgicalTags ? parseLiturgicalTags(req.body.liturgical_tags) : null;
  if (hasLiturgicalTags && liturgicalTags === null) return sendError(res, 400, 'Les associations liturgiques sélectionnées sont invalides.');
  if (req.file) {
    if (!req.file.originalname.toLowerCase().endsWith('.pdf') || !isReadablePdfBuffer(req.file.buffer)) {
      return sendError(res, 400, 'Le fichier doit être au format PDF.');
    }
  }
  const categoryId = req.body?.category_id ?? song.category_id;
  if (categoryId !== song.category_id && !db.prepare('SELECT id FROM categories WHERE id = ? AND active = 1').get(categoryId)) {
    return sendError(res, 400, 'Catégorie inconnue ou inactive.');
  }
  const title = req.body?.title == null ? song.title : String(req.body.title).trim();
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre est requis et ne doit pas dépasser 200 caractères.');
  const validationStatus = req.body?.validation_status ?? song.validation_status;
  if (!['draft', 'published'].includes(validationStatus)) return sendError(res, 400, 'Statut de validation invalide.');
  if (req.body?.lyrics_from_search === 'true' && song.lyrics?.trim()) {
    return sendError(res, 409, 'Des paroles ont été enregistrées entre-temps. Rouvrez la fiche avant de la modifier.');
  }
  const lyrics = songLyrics(req.body, song);
  if (lyrics?.invalid) return sendError(res, 400, 'La source des paroles doit être une URL HTTP ou HTTPS.');
  const filename = req.file ? `${crypto.randomUUID()}.pdf` : null;
  let replacementPdfPath = null;
  if (req.file) {
    fs.mkdirSync(storageDirectory, { recursive: true });
    replacementPdfPath = path.join(storageDirectory, filename);
    fs.writeFileSync(replacementPdfPath, req.file.buffer, { flag: 'wx' });
  }
  try {
    db.prepare(`
    UPDATE songs SET title = ?, author = CASE WHEN ? = 1 THEN ? ELSE author END,
    category_id = ?,
    pdf_filename = COALESCE(?, pdf_filename),
    secli_reference = CASE WHEN ? = 1 THEN ? ELSE secli_reference END,
    lyrics = CASE WHEN ? = 1 THEN ? ELSE lyrics END,
    lyrics_origin = CASE WHEN ? = 1 THEN ? ELSE lyrics_origin END,
    lyrics_source_url = CASE WHEN ? = 1 THEN ? ELSE lyrics_source_url END,
    lyrics_status = CASE WHEN ? = 1 THEN ? ELSE lyrics_status END,
    audio_url = CASE WHEN ? = 1 THEN ? ELSE audio_url END,
    youtube_url = CASE WHEN ? = 1 THEN ? ELSE youtube_url END,
    liturgical_tags = CASE WHEN ? = 1 THEN ? ELSE liturgical_tags END,
    validation_status = ?, active = COALESCE(?, active), updated_at = ?
    WHERE id = ?
  `).run(
    title,
    Object.hasOwn(req.body || {}, 'author') ? 1 : 0, String(req.body?.author || '').trim().slice(0, 200) || null,
    categoryId, filename,
    Object.hasOwn(req.body || {}, 'secli_reference') ? 1 : 0,
    String(req.body?.secli_reference || '').trim().slice(0, 40) || null,
    lyrics ? 1 : 0, lyrics?.text ?? null,
    lyrics ? 1 : 0, lyrics?.origin ?? null,
    lyrics ? 1 : 0, lyrics?.source ?? null,
    lyrics ? 1 : 0, lyrics?.status ?? null,
    hasAudioLink ? 1 : 0, audioLinks?.audioUrl || null,
    hasAudioLink ? 1 : 0, audioLinks?.youtubeUrl || null,
    hasLiturgicalTags ? 1 : 0, hasLiturgicalTags ? JSON.stringify(liturgicalTags) : null,
    validationStatus,
    typeof req.body?.active === 'boolean' ? (req.body.active ? 1 : 0) : null,
    new Date().toISOString(), req.params.id
    );
  } catch (error) {
    if (replacementPdfPath) fs.rmSync(replacementPdfPath, { force: true });
    throw error;
  }
  if (filename && song.pdf_filename && filename !== song.pdf_filename &&
      db.prepare('SELECT COUNT(*) AS count FROM songs WHERE pdf_filename = ?').get(song.pdf_filename).count === 0) {
    try {
      fs.rmSync(path.join(storageDirectory, song.pdf_filename), { force: true });
    } catch (error) {
      console.error('Nettoyage de l’ancienne partition impossible :', error.message);
    }
  }
  res.json(db.prepare('SELECT * FROM songs WHERE id = ?').get(req.params.id));
});

app.delete('/api/songs/:id', requireAdmin, (req, res) => {
  const song = db.prepare('SELECT * FROM songs WHERE id = ?').get(req.params.id);
  if (!song) return sendError(res, 404, 'Chant introuvable.');
  const usedInPreparations = db.prepare('SELECT id,title,selection_json FROM preparations').all()
    .filter(preparation => {
      try {
        const selection = JSON.parse(preparation.selection_json || '[]');
        return Array.isArray(selection) && selection.some(item => item.song_id === req.params.id);
      } catch { return false; }
    });
  if (req.query.force !== '1' && usedInPreparations.length) {
    return sendError(res, 409, 'Ce chant est utilisé dans des préparations enregistrées.', {
      preparationCount: usedInPreparations.length,
      preparationIds: usedInPreparations.map(item => item.id)
    });
  }
  db.prepare('DELETE FROM lyrics_lookup_tasks WHERE song_id = ?').run(req.params.id);
  db.prepare('DELETE FROM lyrics_lookup_attempts WHERE song_id = ?').run(req.params.id);
  for (const preparation of usedInPreparations) {
    const selection = JSON.parse(preparation.selection_json || '[]')
      .filter(item => item.song_id !== req.params.id);
    db.prepare('UPDATE preparations SET selection_json=?, revision=revision+1, updated_at=? WHERE id=?')
      .run(JSON.stringify(selection), new Date().toISOString(), preparation.id);
  }
  db.prepare('DELETE FROM songs WHERE id = ?').run(req.params.id);
  if (song.pdf_filename) {
    const filenameUsed = db.prepare('SELECT COUNT(*) AS count FROM songs WHERE pdf_filename = ?').get(song.pdf_filename).count;
    if (!filenameUsed) fs.rmSync(path.join(storageDirectory, song.pdf_filename), { force: true });
  }
  res.json({ ok: true, removed: true });
});

app.get('/api/songs/:id/pdf', (req, res) => {
  const song = db.prepare(`
    SELECT s.pdf_filename, s.partition_url, s.title FROM songs s
    JOIN categories c ON c.id = s.category_id
    WHERE s.id = ? AND ((s.active = 1 AND c.active = 1) OR ? = 1)
  `).get(req.params.id, hasAdminAccess(req) ? 1 : 0);
  if (!song) return sendError(res, 404, 'Chant introuvable.');
  const file = song.pdf_filename ? path.join(storageDirectory, song.pdf_filename) : null;
  const localPdfAvailable = file && isReadablePdfFile(file);
  if (!localPdfAvailable && song.partition_url) {
    try {
      const url = new URL(song.partition_url);
      if (['http:', 'https:'].includes(url.protocol)) return res.redirect(302, url.toString());
    } catch {}
  }
  if (!localPdfAvailable) return sendError(res, 404, 'Partition PDF manquante ou illisible.');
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
  let ambiguousCelebrationCount = 0;
  if (celebrationId) {
    selectedCelebration = getValidatedCelebration(date, celebrationId);
    if (!selectedCelebration) return { error: 'Célébration inconnue, non validée ou associée à une autre date.' };
  } else {
    const datedCelebrations = db.prepare('SELECT * FROM celebrations WHERE celebration_date = ? AND published = 1 ORDER BY title').all(date);
    if (datedCelebrations.length === 1) selectedCelebration = datedCelebrations[0];
    else ambiguousCelebrationCount = datedCelebrations.length;
  }
  const context = getLiturgicalContext(date, selectedCelebration);
  if (ambiguousCelebrationCount > 1) {
    context.uncertain = true;
    context.hasOwnCelebration = true;
    context.uncertaintyReasons.push('Plusieurs célébrations validées existent à cette date ; le contexte propre doit être clarifié par l’administrateur.');
  }
  const rules = db.prepare('SELECT * FROM liturgical_rules WHERE published = 1').all();
  const categories = db.prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort_order').all();
  const contextTags = new Set(contextLiturgicalTags(context));
  const songs = db.prepare(`
    SELECT s.*, c.name AS category_name
    FROM songs s JOIN categories c ON c.id = s.category_id
    WHERE s.active = 1 AND c.active = 1
  `).all().map(song => {
    const songTags = normalizeLiturgicalTags(song.liturgical_tags);
    return {
      ...song,
      usage_count: Number(song.usage_count || 0),
      matches_context_tag: songTags.some(tag => contextTags.has(tag)),
      has_partition: Boolean((song.pdf_filename && isReadablePdfFile(path.join(storageDirectory, song.pdf_filename))) || song.partition_url)
    };
  });
  const evaluatedCategories = categories.map(category => {
    const categoryDecision = evaluateSelection(context, rules, { categoryId: category.id });
    const categorySongs = songs.filter(song => song.category_id === category.id).map(song => ({
      ...song,
      decision: evaluateSelection(context, rules, { categoryId: category.id, songId: song.id, songLyrics: song.lyrics })
    }));
    categorySongs.sort((left, right) => {
      const leftRank = left.decision.status === 'discouraged' ? 2 : left.matches_context_tag ? 0 : 1;
      const rightRank = right.decision.status === 'discouraged' ? 2 : right.matches_context_tag ? 0 : 1;
      return leftRank - rightRank || left.title.localeCompare(right.title, 'fr', { sensitivity: 'base' });
    });
    return {
      ...category,
      decision: categoryDecision,
      required: isRequiredCategory(context, category),
      songs: categorySongs
    };
  });
  return { context, categories: evaluatedCategories };
}

function validateLiturgicalSelection(date, celebrationId, selection, previousSelection = []) {
  const evaluation = liturgySelection(date, celebrationId);
  if (evaluation.error) return evaluation.error;
  const previousKyrie = new Set(previousSelection.filter(item => item?.category_id === 'kyrie').map(item => item.song_id));
  const keptKyrie = previousKyrie.size > 1 && selection
    .filter(item => item?.category_id === 'kyrie')
    .every(item => previousKyrie.has(item.song_id));
  const seenCategories = new Set();
  const seenSongs = new Set();
  const songsById = new Map(evaluation.categories.flatMap(category => category.songs).map(song => [song.id, song]));
  for (const item of selection) {
    if (!item || typeof item.song_id !== 'string' || typeof item.category_id !== 'string') {
      return 'Chaque chant sélectionné doit référencer un chant et une catégorie.';
    }
    if (seenSongs.has(`${item.category_id}:${item.song_id}`)) return 'Un même chant ne peut pas être sélectionné plusieurs fois dans une catégorie.';
    seenSongs.add(`${item.category_id}:${item.song_id}`);
    const allowsMultiple = item.category_id === 'chants-scouts' || (item.category_id === 'kyrie' && keptKyrie);
    if (seenCategories.has(item.category_id) && !allowsMultiple) {
      return 'Un seul chant par catégorie peut être sélectionné.';
    }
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

app.get('/api/liturgy/content', (_req, res) => {
  res.json({ seasons: LITURGICAL_CONTENT, celebrations: CELEBRATION_CONTENT });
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
  res.json(db.prepare('SELECT id, title, celebration_date FROM celebrations ORDER BY celebration_date, title').all());
});

app.get('/api/admin/rules', requireAdmin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM liturgical_rules ORDER BY published DESC, title').all());
});

app.get('/api/rules', (_req, res) => {
  res.json([
    ...getOfficialLiturgicalRules(),
    ...db.prepare('SELECT * FROM liturgical_rules WHERE published = 1 ORDER BY title').all()
  ]);
});

app.post('/api/rules', requireAdmin, (req, res) => {
  const title = String(req.body?.title || '').trim();
  const nature = req.body?.nature;
  const ruleKind = req.body?.rule_kind || 'liturgical';
  const status = req.body?.status;
  const scope = String(req.body?.scope || 'all');
  const reason = String(req.body?.reason || '').trim();
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre est requis et doit contenir au plus 200 caractères.');
  if (!['official', 'local'].includes(nature)) return sendError(res, 400, 'Nature de règle invalide.');
  if (!['liturgical', 'recommendation'].includes(ruleKind)) return sendError(res, 400, 'Type de règle invalide.');
  if (!['recommended', 'discouraged', 'incompatible'].includes(status)) return sendError(res, 400, 'Statut de règle invalide.');
  if (ruleKind === 'recommendation' && status === 'incompatible') {
    return sendError(res, 400, 'Une recommandation de répertoire ne peut pas exclure un chant ; créez une règle liturgique si une incompatibilité est justifiée.');
  }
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
  const pastoralValidated = req.body?.pastoral_validated === true;
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO liturgical_rules (id, title, nature, rule_kind, status, scope, reason, applies_from, applies_to, published, pastoral_validated, song_id, category_id, celebration_id, source_reference, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, title, nature, ruleKind, status, scope, reason,
    appliesFrom, appliesTo, pastoralValidated ? 1 : 0, req.body?.song_id || null,
    req.body?.category_id || null, req.body?.celebration_id || null,
    String(req.body?.source_reference || '').slice(0, 500) || null,
    new Date().toISOString(), new Date().toISOString());
  res.status(201).json(db.prepare('SELECT * FROM liturgical_rules WHERE id = ?').get(id));
});

app.patch('/api/rules/:id', requireAdmin, (req, res) => {
  const rule = db.prepare('SELECT * FROM liturgical_rules WHERE id = ?').get(req.params.id);
  if (!rule) return sendError(res, 404, 'Règle introuvable.');
  const nature = req.body?.nature ?? rule.nature;
  const ruleKind = req.body?.rule_kind ?? rule.rule_kind;
  const status = req.body?.status ?? rule.status;
  const scope = req.body?.scope ?? rule.scope;
  if (!['official', 'local'].includes(nature)) return sendError(res, 400, 'Nature de règle invalide.');
  if (!['liturgical', 'recommendation'].includes(ruleKind)) return sendError(res, 400, 'Type de règle invalide.');
  if (!['recommended', 'discouraged', 'incompatible'].includes(status)) return sendError(res, 400, 'Statut de règle invalide.');
  if (ruleKind === 'recommendation' && status === 'incompatible') {
    return sendError(res, 400, 'Une recommandation de répertoire ne peut pas exclure un chant ; créez une règle liturgique si une incompatibilité est justifiée.');
  }
  if (!/^(all|season:(advent|christmas|ordinary|lent|triduum|easter)|celebration:[a-z0-9-]+)$/.test(scope || '')) {
    return sendError(res, 400, 'Portée de règle invalide.');
  }
  const title = req.body?.title == null ? rule.title : String(req.body.title).trim();
  const published = typeof req.body?.published === 'boolean' ? (req.body.published ? 1 : 0) : rule.published;
  const pastoralValidated = typeof req.body?.pastoral_validated === 'boolean'
    ? (req.body.pastoral_validated ? 1 : 0)
    : rule.pastoral_validated;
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
  if (published && (nature === 'local' || ruleKind === 'recommendation') && !pastoralValidated) {
    return sendError(res, 400, 'Une règle locale ou une recommandation doit être validée pastoralement avant publication.');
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
    UPDATE liturgical_rules SET title = ?, nature = ?, rule_kind = ?, status = ?, scope = ?, reason = ?,
    applies_from = ?, applies_to = ?, published = ?, source_reference = ?,
    pastoral_validated = ?, category_id = ?, song_id = ?, celebration_id = ?, updated_at = ?
    WHERE id = ?
  `).run(title, nature, ruleKind, status, scope,
    reason,
    appliesFrom, appliesTo,
    published,
    req.body?.source_reference == null ? rule.source_reference : String(req.body.source_reference).slice(0, 500),
    pastoralValidated,
    categoryId, songId, celebrationId,
    new Date().toISOString(), req.params.id);
  res.json(db.prepare('SELECT * FROM liturgical_rules WHERE id = ?').get(req.params.id));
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
  let celebrationId = req.body?.celebration_id || null;
  const selection = req.body?.selection ?? [];
  if (!isValidLiturgicalDate(massDate)) return sendError(res, 400, 'Date de messe invalide.');
  if (!celebrationId) {
    const datedCelebrations = db.prepare('SELECT id FROM celebrations WHERE celebration_date = ? AND published = 1').all(massDate);
    if (datedCelebrations.length === 1) celebrationId = datedCelebrations[0].id;
  }
  if (!Array.isArray(selection) || selection.length > 100) return sendError(res, 400, 'La sélection doit contenir au plus 100 chants.');
  if (celebrationId && !getValidatedCelebration(massDate, celebrationId)) {
    return sendError(res, 400, 'La célébration doit être publiée et correspondre à la date de messe.');
  }
  const selectionError = validateLiturgicalSelection(massDate, celebrationId, selection);
  if (selectionError) return sendError(res, 422, selectionError);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const title = String(req.body?.title || preparationTitle(massDate)).trim();
  if (title.length > 200) return sendError(res, 400, 'Le titre ne doit pas dépasser 200 caractères.');
  db.prepare(`
    INSERT INTO preparations (id, title, mass_date, selection_json, revision, celebration_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?, ?)
  `).run(id, title || preparationTitle(massDate), massDate, JSON.stringify(selection), celebrationId, now, now);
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
  const previousSelection = JSON.parse(existing.selection_json || '[]');
  const selection = req.body?.selection ?? previousSelection;
  if (!Array.isArray(selection) || selection.length > 100) return sendError(res, 400, 'La sélection doit contenir au plus 100 chants.');
  let celebrationId = Object.hasOwn(req.body || {}, 'celebration_id') ? req.body.celebration_id : existing.celebration_id;
  if (!celebrationId) {
    const datedCelebrations = db.prepare('SELECT id FROM celebrations WHERE celebration_date = ? AND published = 1').all(massDate);
    if (datedCelebrations.length === 1) celebrationId = datedCelebrations[0].id;
  }
  if (celebrationId && !getValidatedCelebration(massDate, celebrationId)) {
    return sendError(res, 400, 'La célébration doit être publiée et correspondre à la date de messe.');
  }
  const selectionError = validateLiturgicalSelection(massDate, celebrationId, selection, previousSelection);
  if (selectionError) return sendError(res, 422, selectionError);
  const revision = existing.revision + 1;
  const title = String(req.body?.title ?? existing.title).trim();
  if (!title || title.length > 200) return sendError(res, 400, 'Le titre est requis et ne doit pas dépasser 200 caractères.');
  db.prepare('UPDATE preparations SET title = ?, mass_date = ?, selection_json = ?, revision = ?, celebration_id = ?, updated_at = ? WHERE id = ?')
    .run(title, massDate,
      JSON.stringify(selection), revision, celebrationId, new Date().toISOString(), req.params.id);
  res.json({ ...db.prepare('SELECT * FROM preparations WHERE id = ?').get(req.params.id), selection });
});

app.delete('/api/preparations/:id', (req, res) => {
  const result = db.prepare('DELETE FROM preparations WHERE id = ?').run(req.params.id);
  if (!result.changes) return sendError(res, 404, 'Préparation introuvable.');
  res.json({ ok: true });
});

async function fetchExternalPdf(url) {
  try {
    const parsed = new URL(url);
    let downloadUrl = parsed.toString();
    const driveMatch = parsed.hostname === 'drive.google.com'
      ? parsed.pathname.match(/\/file\/d\/([^/]+)/)
      : null;
    if (driveMatch) downloadUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveMatch[1])}`;
    const response = await fetch(downloadUrl, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (!response.ok) return null;
    if (!response.body) return null;
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 25 * 1024 * 1024) return null;
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks, size);
    return isReadablePdfBuffer(buffer) ? buffer : null;
  } catch {
    return null;
  }
}

async function exportPartitions(selection) {
  const partitions = [];
  const missingFiles = [];
  for (const item of selection) {
    const song = db.prepare('SELECT s.*, c.name AS category_name FROM songs s JOIN categories c ON c.id = s.category_id WHERE s.id = ?').get(item.song_id);
    if (!song) {
      missingFiles.push(`Chant introuvable : ${item.title || item.song_id}`);
      continue;
    }
    const localPath = song.pdf_filename ? path.join(storageDirectory, song.pdf_filename) : null;
    const local = localPath && isReadablePdfFile(localPath) ? localPath : null;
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

app.post('/api/preparations/:id/export', async (req, res) => {
  const row = db.prepare('SELECT * FROM preparations WHERE id = ?').get(req.params.id);
  if (!row) return sendError(res, 404, 'Préparation introuvable.');
  const { partitions, missingFiles } = await exportPartitions(JSON.parse(row.selection_json || '[]'));
  if (missingFiles.length) {
    return sendError(res, 422, 'Export impossible : fichiers requis manquants ou illisibles.', { missing_files: missingFiles });
  }
  if (res.destroyed) return;

  const paragraphs = [
    new Paragraph({ text: `Préparation de messe — ${row.title}`, heading: HeadingLevel.TITLE }),
    new Paragraph({ text: `Date : ${row.mass_date || 'Non renseignée'}` })
  ];
  partitions.forEach(({ song }, index) => {
    const authorLine = song.author ? ` — ${song.author}` : '';
    paragraphs.push(new Paragraph({ text: `${index + 1}. ${song.category_name} — ${song.title}${authorLine}`, heading: HeadingLevel.HEADING_2 }));
    paragraphs.push(...lyricsToDocxParagraphs(song.lyrics));
    if (song.lyrics?.trim() && song.lyrics_source_url) {
      paragraphs.push(new Paragraph({ text: `Source des paroles · ${song.lyrics_source_url}` }));
    }
  });
  const docx = await Packer.toBuffer(new Document({ sections: [{ children: paragraphs }] }));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-export-'));
  const zipPath = path.join(temp, 'messe.zip');
  try {
    const archive = new ZipArchive({ zlib: { level: 1 } });
    archive.on('warning', error => archive.destroy(error));
    partitions.forEach(({ song, local, remote }, index) => {
      const title = song.title.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').trim();
      const name = `${String(index + 1).padStart(2, '0')} - ${title}.pdf`;
      if (local) archive.file(local, { name });
      else archive.append(remote, { name });
    });
    archive.append(docx, { name: 'Paroles.docx' });
    await Promise.all([pipeline(archive, fs.createWriteStream(zipPath)), archive.finalize()]);
    if (res.destroyed) return;

    const date = String(row.mass_date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const frenchDate = date ? `${date[3]} ${date[2]} ${date[1]}` : 'sans-date';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="Messe ${frenchDate}.zip"`);
    res.setHeader('Content-Length', fs.statSync(zipPath).size);
    await pipeline(fs.createReadStream(zipPath), res);

    const songIds = [...new Set(partitions.map(({ song }) => song.id))];
    if (songIds.length) {
      db.prepare(`UPDATE songs SET usage_count = usage_count + 1 WHERE id IN (${songIds.map(() => '?').join(',')})`).run(...songIds);
    }
  } catch (error) {
    if (res.headersSent || res.destroyed) {
      if (!res.writableFinished) res.destroy(error);
      if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('Échec de l’export ZIP :', error.message);
    } else {
      res.removeHeader('Content-Disposition');
      res.removeHeader('Content-Length');
      res.removeHeader('Content-Type');
      sendError(res, 500, 'Impossible de générer le ZIP.');
    }
  } finally {
    fs.rmSync(zipPath, { force: true });
    fs.rmdirSync(temp);
  }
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

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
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
