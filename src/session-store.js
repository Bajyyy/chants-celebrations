import session from 'express-session';
import { db } from './database.js';

export class SqliteSessionStore extends session.Store {
  get(sessionId, callback) {
    try {
      const row = db.prepare('SELECT session_json, expires_at FROM admin_sessions WHERE session_id = ?').get(sessionId);
      if (!row) return callback(null, null);
      if (row.expires_at <= Date.now()) {
        this.destroy(sessionId, error => callback(error, null));
        return;
      }
      callback(null, JSON.parse(row.session_json));
    } catch (error) {
      callback(error);
    }
  }

  set(sessionId, sessionData, callback = () => {}) {
    try {
      const expiration = sessionData.cookie?.expires
        ? new Date(sessionData.cookie.expires).getTime()
        : Date.now() + Number(sessionData.cookie?.maxAge || 8 * 60 * 60 * 1000);
      db.prepare(`
        INSERT INTO admin_sessions (session_id, session_json, expires_at)
        VALUES (?, ?, ?)
        ON CONFLICT(session_id) DO UPDATE SET
          session_json = excluded.session_json,
          expires_at = excluded.expires_at
      `).run(sessionId, JSON.stringify(sessionData), expiration);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  destroy(sessionId, callback = () => {}) {
    try {
      db.prepare('DELETE FROM admin_sessions WHERE session_id = ?').run(sessionId);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  // Sessions have a fixed lifetime. Reading a session never extends its expiry.
  touch(_sessionId, _sessionData, callback = () => {}) {
    callback(null);
  }

  pruneExpired() {
    db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(Date.now());
  }
}
