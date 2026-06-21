import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import './db/database.js';
import { adminRouter } from './routes/admin.js';
import { developerRouter } from './routes/developer.js';
import { sessionRouter } from './routes/sessions.js';
import { apiKeyAuth } from './utils/auth.js';

const app = express();

app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: false
}));
app.use(cors({
  origin: config.clientOrigin,
  credentials: false
}));
app.use(express.json({ limit: '64kb' }));
app.use(rateLimit({
  windowMs: config.rateLimitWindowMs,
  limit: config.rateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false
}));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'truehuman-api',
    name: config.appName,
    tagline: config.tagline,
    require_api_key: config.requireApiKey,
    timestamp: new Date().toISOString()
  });
});

app.use('/api/session', apiKeyAuth, sessionRouter);
app.use('/api/admin', apiKeyAuth, adminRouter);
app.use('/api/dev', developerRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'not found', path: req.path });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'internal server error' });
});

app.listen(config.port, () => {
  console.log(`TrueHuman API listening on http://localhost:${config.port}`);
});
