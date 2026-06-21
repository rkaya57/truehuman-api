import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';
import {
  completeSessionRecord,
  countDeviceMatches,
  createSessionRecord,
  getActiveWebhooks,
  getDeviceHistory,
  getSessionByVerificationId,
  getSessionRecord,
  markSessionExpired
} from '../db/database.js';
import { clientFingerprint, isExpired } from '../utils/request.js';
import { buildVerificationResult } from '../utils/score.js';
import { createRandomTaskSet } from '../utils/tasks.js';

export const sessionRouter = Router();

const startLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.sessionStartLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});

sessionRouter.post('/start', startLimiter, (req, res) => {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.sessionTtlSeconds * 1000);
  const sessionId = randomUUID();
  const tasks = createRandomTaskSet();
  const fingerprint = clientFingerprint(req);

  createSessionRecord({
    session_id: sessionId,
    tasks,
    created_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
    ...fingerprint
  });

  res.status(201).json({
    session_id: sessionId,
    expires_at: expiresAt.toISOString(),
    ttl_seconds: config.sessionTtlSeconds,
    tasks,
    privacy: 'Camera frames stay in the browser. Only task analysis signals are sent to the API.'
  });
});

sessionRouter.post('/complete', (req, res) => {
  const sessionId = String(req.body?.session_id || '');
  const checks = req.body?.checks;

  if (!sessionId || !checks) {
    return res.status(400).json({ error: 'session_id and checks are required' });
  }

  const session = getSessionRecord(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'session not found' });
  }

  if (session.status === 'completed') {
    return res.status(409).json({ error: 'session already completed' });
  }

  if (isExpired(session.expires_at)) {
    markSessionExpired(session.session_id);
    return res.status(410).json({ error: 'session expired', session_id: session.session_id });
  }

  const deviceHash = String(checks?.device?.hash || '');
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const deviceMatches = deviceHash ? countDeviceMatches(deviceHash, since7d) : 0;
  const network = detectNetwork(req);

  const { result, signals } = buildVerificationResult(session, checks, { deviceMatches, network });
  completeSessionRecord(session.session_id, result, signals, deviceHash);

  dispatchWebhooks(result);

  res.json(result);
});

sessionRouter.post('/history', (req, res) => {
  const deviceHash = String(req.body?.device?.hash || req.body?.device_hash || '');
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  res.json(getDeviceHistory(deviceHash, since30d));
});

sessionRouter.get('/verify/:vid', (req, res) => {
  const vid = String(req.params.vid || '').toUpperCase();
  const session = getSessionByVerificationId(vid);
  if (!session || session.status !== 'completed') {
    return res.status(404).json({ error: 'verification not found', verification_id: vid });
  }

  res.json({
    verification_id: session.verification_id,
    session_id: session.session_id,
    verified: session.verified,
    human_score: session.human_score,
    confidence: session.confidence,
    liveness: session.liveness,
    hand_check: session.hand_check,
    eye_check: session.eye_check,
    bot_risk: session.bot_risk,
    trust_level: session.trust_level,
    eye_tracking_accuracy: session.eye_tracking_accuracy,
    device_trust: session.device_trust,
    multi_account_risk: session.multi_account_risk,
    risk: {
      deepfake_risk: session.deepfake_risk,
      replay_attack_risk: session.replay_attack_risk,
      synthetic_face_probability: session.synthetic_face_probability,
      multi_account_risk: session.multi_account_risk,
      device_trust: session.device_trust
    },
    timestamp: session.completed_at
  });
});

sessionRouter.get('/:id', (req, res) => {
  const session = getSessionRecord(req.params.id);
  if (!session) {
    return res.status(404).json({ error: 'session not found' });
  }

  if (session.status === 'pending' && isExpired(session.expires_at)) {
    markSessionExpired(session.session_id);
    return res.json({ ...session, status: 'expired' });
  }

  res.json(session);
});

function detectNetwork(req) {
  // Hafif, dürüst bir bağlam: proxy başlıkları varsa işaretlenir. Gerçek VPN/datacenter
  // tespiti için harici IP istihbarat servisi entegre edilebilir.
  const via = req.get('via');
  const forwarded = req.get('x-forwarded-for') || '';
  const hops = forwarded ? forwarded.split(',').length : 0;
  return {
    vpn: Boolean(via),
    datacenter: hops > 2
  };
}

function webhookEvent(result) {
  if (result.verified) return 'verification.completed';
  if (result.bot_risk === 'high') return 'verification.high_risk';
  if (result.trust_level === 'FAIR') return 'verification.review_required';
  return 'verification.failed';
}

function dispatchWebhooks(result) {
  let hooks;
  try {
    hooks = getActiveWebhooks();
  } catch {
    return;
  }
  if (!hooks.length) return;
  const event = webhookEvent(result);
  const payload = {
    event,
    verification_id: result.verification_id,
    human_score: result.human_score,
    trust_level: result.trust_level,
    bot_risk: result.bot_risk,
    timestamp: result.timestamp
  };
  for (const hook of hooks) {
    if (hook.events.length && !hook.events.includes(event)) continue;
    // Ateşle-unut: yanıtı beklemeyiz, hatayı yutarız.
    Promise.resolve()
      .then(() =>
        fetch(hook.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-TrueHuman-Event': event },
          body: JSON.stringify(payload)
        })
      )
      .catch(() => {});
  }
}
