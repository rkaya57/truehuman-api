import { Router } from 'express';
import { createApiKey, listApiKeys, listWebhooks, saveWebhook } from '../db/database.js';

export const developerRouter = Router();

// API anahtarları
developerRouter.get('/keys', (_req, res) => {
  res.json({ keys: listApiKeys() });
});

developerRouter.post('/keys', (req, res) => {
  const label = String(req.body?.label || 'default').slice(0, 60);
  const created = createApiKey(label);
  // key yalnızca oluşturma anında bir kez döndürülür.
  res.status(201).json(created);
});

// Webhooks
developerRouter.get('/webhooks', (_req, res) => {
  res.json({ webhooks: listWebhooks() });
});

developerRouter.post('/webhooks', (req, res) => {
  const url = String(req.body?.url || '').trim();
  const events = Array.isArray(req.body?.events) ? req.body.events.slice(0, 10) : [];
  if (!/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: 'valid url required' });
  }
  res.status(201).json(saveWebhook({ url, events, secret: req.body?.secret }));
});

developerRouter.post('/webhooks/test', async (req, res) => {
  const url = String(req.body?.url || '').trim();
  const event = String(req.body?.event || 'verification.completed');
  if (!/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: 'valid url required' });
  }

  const payload = {
    event,
    verification_id: 'TH-TEST-DEMO',
    human_score: 94,
    trust_level: 'EXCELLENT',
    bot_risk: 'low',
    timestamp: new Date().toISOString(),
    test: true
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-TrueHuman-Event': event },
      body: JSON.stringify(payload)
    });
    res.json({ delivered: true, status: response.status, payload });
  } catch (err) {
    res.status(502).json({ delivered: false, error: String(err?.message || err), payload });
  }
});
