import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from '../config.js';

const databasePath = path.resolve(process.cwd(), config.databasePath);
mkdirSync(path.dirname(databasePath), { recursive: true });

export const db = new DatabaseSync(databasePath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS sessions (
    session_id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'pending',
    tasks_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    completed_at TEXT,
    verified INTEGER,
    human_score INTEGER,
    liveness INTEGER,
    hand_check TEXT,
    eye_check TEXT,
    bot_risk TEXT,
    signals_json TEXT,
    ip_hash TEXT,
    user_agent TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_created_at ON sessions(created_at);
  CREATE INDEX IF NOT EXISTS idx_sessions_status ON sessions(status);
`);

// Şema migrasyonu: mevcut veritabanlarına yeni kolonları güvenle ekler.
function addColumnIfMissing(column, definition) {
  const exists = db
    .prepare("SELECT 1 FROM pragma_table_info('sessions') WHERE name = ?")
    .get(column);
  if (!exists) {
    db.exec(`ALTER TABLE sessions ADD COLUMN ${column} ${definition}`);
  }
}

addColumnIfMissing('verification_id', 'TEXT');
addColumnIfMissing('confidence', 'INTEGER');
addColumnIfMissing('deepfake_risk', 'REAL');
addColumnIfMissing('replay_attack_risk', 'REAL');
addColumnIfMissing('synthetic_face_probability', 'REAL');
addColumnIfMissing('eye_tracking_accuracy', 'INTEGER');
addColumnIfMissing('device_trust', 'INTEGER');
addColumnIfMissing('multi_account_risk', 'REAL');
addColumnIfMissing('device_hash', 'TEXT');
addColumnIfMissing('trust_level', 'TEXT');

db.exec('CREATE INDEX IF NOT EXISTS idx_sessions_verification_id ON sessions(verification_id);');
db.exec('CREATE INDEX IF NOT EXISTS idx_sessions_completed_at ON sessions(completed_at);');
db.exec('CREATE INDEX IF NOT EXISTS idx_sessions_device_hash ON sessions(device_hash);');

// API anahtarları ve webhook kayıtları (kurumsal entegrasyon).
db.exec(`
  CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL,
    label TEXT,
    created_at TEXT NOT NULL,
    last_used_at TEXT,
    usage_count INTEGER NOT NULL DEFAULT 0,
    revoked INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS webhooks (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    events TEXT NOT NULL,
    secret TEXT,
    created_at TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1
  );
`);

export function createSessionRecord(record) {
  db.prepare(`
    INSERT INTO sessions (
      session_id, status, tasks_json, created_at, expires_at, ip_hash, user_agent
    )
    VALUES (?, 'pending', ?, ?, ?, ?, ?)
  `).run(
    record.session_id,
    JSON.stringify(record.tasks),
    record.created_at,
    record.expires_at,
    record.ip_hash,
    record.user_agent
  );
}

export function getSessionRecord(sessionId) {
  const row = db.prepare('SELECT * FROM sessions WHERE session_id = ?').get(sessionId);
  return row ? hydrateSession(row) : null;
}

export function markSessionExpired(sessionId) {
  db.prepare(`
    UPDATE sessions
    SET status = 'expired'
    WHERE session_id = ? AND status = 'pending'
  `).run(sessionId);
}

export function completeSessionRecord(sessionId, result, signals, deviceHash) {
  db.prepare(`
    UPDATE sessions
    SET
      status = 'completed',
      completed_at = ?,
      verification_id = ?,
      verified = ?,
      human_score = ?,
      confidence = ?,
      liveness = ?,
      hand_check = ?,
      eye_check = ?,
      bot_risk = ?,
      deepfake_risk = ?,
      replay_attack_risk = ?,
      synthetic_face_probability = ?,
      eye_tracking_accuracy = ?,
      device_trust = ?,
      multi_account_risk = ?,
      device_hash = ?,
      trust_level = ?,
      signals_json = ?
    WHERE session_id = ?
  `).run(
    result.timestamp,
    result.verification_id,
    result.verified ? 1 : 0,
    result.human_score,
    result.confidence,
    result.liveness ? 1 : 0,
    result.hand_check,
    result.eye_check,
    result.bot_risk,
    result.risk.deepfake_risk,
    result.risk.replay_attack_risk,
    result.risk.synthetic_face_probability,
    result.eye_tracking_accuracy,
    result.device_trust ?? null,
    result.multi_account_risk ?? null,
    deviceHash || null,
    result.trust_level ?? null,
    JSON.stringify(signals),
    sessionId
  );
}

export function getDeviceHistory(deviceHash, sinceISO) {
  if (!deviceHash) {
    return { successful_verifications: 0, average_human_score: 0, average_trust_level: '—', suspicious_events: 0, total: 0, trend: [] };
  }
  const rows = db
    .prepare(
      `SELECT completed_at, verified, human_score, trust_level, bot_risk, deepfake_risk, replay_attack_risk
       FROM sessions
       WHERE device_hash = ? AND status = 'completed' AND completed_at >= ?
       ORDER BY completed_at ASC`
    )
    .all(deviceHash, sinceISO);

  const successful = rows.filter((r) => r.verified).length;
  const avgScore = rows.length ? Math.round(rows.reduce((s, r) => s + (r.human_score || 0), 0) / rows.length) : 0;
  const suspicious = rows.filter((r) => r.bot_risk === 'high' || (r.deepfake_risk || 0) > 20 || (r.replay_attack_risk || 0) > 20).length;
  const levelRank = { LOW: 1, FAIR: 2, GOOD: 3, EXCELLENT: 4 };
  const levelName = ['—', 'Low', 'Fair', 'Good', 'Excellent'];
  const avgRank = rows.length
    ? Math.round(rows.reduce((s, r) => s + (levelRank[r.trust_level] || 2), 0) / rows.length)
    : 0;

  return {
    total: rows.length,
    successful_verifications: successful,
    average_human_score: avgScore,
    average_trust_level: levelName[avgRank] || '—',
    suspicious_events: suspicious,
    history: rows.map((r) => ({
      timestamp: r.completed_at,
      verified: Boolean(r.verified),
      human_score: r.human_score,
      trust_level: r.trust_level
    }))
  };
}

export function countDeviceMatches(deviceHash, sinceISO) {
  if (!deviceHash) return 0;
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM sessions
       WHERE device_hash = ? AND status = 'completed' AND completed_at >= ?`
    )
    .get(deviceHash, sinceISO);
  return Number(row?.count || 0);
}

// ---- API Keys ----
function hashKey(key) {
  return createHash('sha256').update(key).digest('hex');
}

export function createApiKey(label) {
  const id = randomUUID();
  const secret = randomBytes(18).toString('hex');
  const key = `th_live_${secret}`;
  const prefix = key.slice(0, 12);
  db.prepare(
    `INSERT INTO api_keys (id, key_prefix, key_hash, label, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, prefix, hashKey(key), label || 'default', new Date().toISOString());
  return { id, key, key_prefix: prefix, label: label || 'default' };
}

export function listApiKeys() {
  return db
    .prepare(`SELECT id, key_prefix, label, created_at, last_used_at, usage_count, revoked FROM api_keys ORDER BY created_at DESC`)
    .all()
    .map((r) => ({ ...r, revoked: Boolean(r.revoked) }));
}

export function verifyApiKey(key) {
  if (!key) return null;
  const row = db.prepare(`SELECT * FROM api_keys WHERE key_hash = ? AND revoked = 0`).get(hashKey(key));
  if (!row) return null;
  db.prepare(`UPDATE api_keys SET usage_count = usage_count + 1, last_used_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    row.id
  );
  return { id: row.id, label: row.label };
}

// ---- Webhooks ----
export function saveWebhook({ url, events, secret }) {
  const id = randomUUID();
  db.prepare(`INSERT INTO webhooks (id, url, events, secret, created_at) VALUES (?, ?, ?, ?, ?)`).run(
    id,
    url,
    JSON.stringify(events || []),
    secret || null,
    new Date().toISOString()
  );
  return { id, url, events: events || [] };
}

export function listWebhooks() {
  return db
    .prepare(`SELECT id, url, events, created_at, active FROM webhooks ORDER BY created_at DESC`)
    .all()
    .map((r) => ({ id: r.id, url: r.url, events: JSON.parse(r.events || '[]'), created_at: r.created_at, active: Boolean(r.active) }));
}

export function getActiveWebhooks() {
  return db
    .prepare(`SELECT url, events, secret FROM webhooks WHERE active = 1`)
    .all()
    .map((r) => ({ url: r.url, events: JSON.parse(r.events || '[]'), secret: r.secret }));
}

export function getSessionByVerificationId(verificationId) {
  const row = db
    .prepare('SELECT * FROM sessions WHERE verification_id = ?')
    .get(verificationId);
  return row ? hydrateSession(row) : null;
}

export function getAdminStats() {
  const now = Date.now();
  const since24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const since7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

  const totals = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) AS successful,
      SUM(CASE WHEN verified = 0 THEN 1 ELSE 0 END) AS failed,
      AVG(human_score) AS average_score,
      AVG(deepfake_risk) AS average_deepfake,
      AVG(replay_attack_risk) AS average_replay,
      SUM(CASE WHEN bot_risk = 'high' THEN 1 ELSE 0 END) AS bots_detected
    FROM sessions
    WHERE status = 'completed'
  `).get();

  const recentDay = db.prepare(`
    SELECT COUNT(*) AS count
    FROM sessions
    WHERE status = 'completed' AND completed_at >= ?
  `).get(since24h);

  const recentWeek = db.prepare(`
    SELECT COUNT(*) AS count
    FROM sessions
    WHERE status = 'completed' AND completed_at >= ?
  `).get(since7d);

  // Son 7 gün için günlük trend (doğrulama sayısı + ortalama skor).
  const trendRows = db.prepare(`
    SELECT substr(completed_at, 1, 10) AS day,
           COUNT(*) AS count,
           AVG(human_score) AS avg_score,
           SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) AS verified
    FROM sessions
    WHERE status = 'completed' AND completed_at >= ?
    GROUP BY day
  `).all(since7d);
  const trendMap = new Map(trendRows.map((r) => [r.day, r]));
  const trend = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const r = trendMap.get(d);
    trend.push({
      day: d,
      count: r ? Number(r.count) : 0,
      verified: r ? Number(r.verified) : 0,
      average_score: r && r.avg_score != null ? Math.round(Number(r.avg_score)) : 0
    });
  }

  const recent = db.prepare(`
    SELECT
      session_id,
      verification_id,
      completed_at,
      verified,
      human_score,
      confidence,
      liveness,
      hand_check,
      eye_check,
      bot_risk,
      deepfake_risk,
      replay_attack_risk,
      eye_tracking_accuracy
    FROM sessions
    WHERE status = 'completed'
    ORDER BY completed_at DESC
    LIMIT 15
  `).all();

  return {
    total_verifications: Number(totals.total || 0),
    successful_verifications: Number(totals.successful || 0),
    failed_verifications: Number(totals.failed || 0),
    average_human_score: totals.average_score == null ? 0 : Math.round(Number(totals.average_score)),
    average_deepfake_risk: totals.average_deepfake == null ? 0 : Math.round(Number(totals.average_deepfake) * 10) / 10,
    average_replay_risk: totals.average_replay == null ? 0 : Math.round(Number(totals.average_replay) * 10) / 10,
    bots_detected: Number(totals.bots_detected || 0),
    verifications_last_24h: Number(recentDay.count || 0),
    verifications_last_7d: Number(recentWeek.count || 0),
    trend,
    recent: recent.map((row) => ({
      session_id: row.session_id,
      verification_id: row.verification_id,
      timestamp: row.completed_at,
      verified: Boolean(row.verified),
      human_score: row.human_score,
      confidence: row.confidence,
      liveness: Boolean(row.liveness),
      hand_check: row.hand_check,
      eye_check: row.eye_check,
      bot_risk: row.bot_risk,
      deepfake_risk: row.deepfake_risk,
      replay_attack_risk: row.replay_attack_risk,
      eye_tracking_accuracy: row.eye_tracking_accuracy
    }))
  };
}

export function getOrgStats() {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const since = startOfDay.toISOString();

  const today = db.prepare(`
    SELECT
      SUM(CASE WHEN verified = 1 THEN 1 ELSE 0 END) AS verified_users,
      SUM(CASE WHEN bot_risk = 'high' THEN 1 ELSE 0 END) AS bot_attempts,
      SUM(CASE WHEN verified = 0 THEN 1 ELSE 0 END) AS blocked_users,
      AVG(human_score) AS avg_score,
      SUM(CASE WHEN deepfake_risk > 20 THEN 1 ELSE 0 END) AS deepfake_alerts,
      SUM(CASE WHEN replay_attack_risk > 20 THEN 1 ELSE 0 END) AS replay_alerts,
      COUNT(*) AS total
    FROM sessions
    WHERE status = 'completed' AND completed_at >= ?
  `).get(since);

  // Son 14 gün saatlik/günlük trend (org grafikleri için).
  const since14d = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const rows = db.prepare(`
    SELECT substr(completed_at, 1, 10) AS day,
           COUNT(*) AS count,
           SUM(CASE WHEN bot_risk = 'high' THEN 1 ELSE 0 END) AS bots
    FROM sessions
    WHERE status = 'completed' AND completed_at >= ?
    GROUP BY day
  `).all(since14d);
  const map = new Map(rows.map((r) => [r.day, r]));
  const trend = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const r = map.get(d);
    trend.push({ day: d, count: r ? Number(r.count) : 0, bots: r ? Number(r.bots) : 0 });
  }

  return {
    verified_users: Number(today.verified_users || 0),
    bot_attempts: Number(today.bot_attempts || 0),
    blocked_users: Number(today.blocked_users || 0),
    average_trust_score: today.avg_score == null ? 0 : Math.round(Number(today.avg_score)),
    deepfake_alerts: Number(today.deepfake_alerts || 0),
    replay_alerts: Number(today.replay_alerts || 0),
    total_today: Number(today.total || 0),
    trend
  };
}

function hydrateSession(row) {
  return {
    session_id: row.session_id,
    verification_id: row.verification_id || null,
    status: row.status,
    tasks: JSON.parse(row.tasks_json),
    created_at: row.created_at,
    expires_at: row.expires_at,
    completed_at: row.completed_at,
    verified: row.verified == null ? null : Boolean(row.verified),
    human_score: row.human_score,
    confidence: row.confidence ?? null,
    liveness: row.liveness == null ? null : Boolean(row.liveness),
    hand_check: row.hand_check,
    eye_check: row.eye_check,
    bot_risk: row.bot_risk,
    deepfake_risk: row.deepfake_risk ?? null,
    replay_attack_risk: row.replay_attack_risk ?? null,
    synthetic_face_probability: row.synthetic_face_probability ?? null,
    eye_tracking_accuracy: row.eye_tracking_accuracy ?? null,
    device_trust: row.device_trust ?? null,
    multi_account_risk: row.multi_account_risk ?? null,
    trust_level: row.trust_level ?? null,
    signals: row.signals_json ? JSON.parse(row.signals_json) : null
  };
}
