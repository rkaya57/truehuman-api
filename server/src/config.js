import dotenv from 'dotenv';

dotenv.config({ quiet: true });

export const config = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  databasePath: process.env.DATABASE_PATH || './server/data/truehuman.sqlite',
  sessionTtlSeconds: Number(process.env.SESSION_TTL_SECONDS || 180),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX || 120),
  sessionStartLimitMax: Number(process.env.SESSION_START_LIMIT_MAX || 20),
  // API anahtarı zorunluluğu (üretim). Demo/tarayıcı akışı için varsayılan kapalı.
  requireApiKey: String(process.env.REQUIRE_API_KEY || 'false').toLowerCase() === 'true',
  appName: process.env.APP_NAME || 'TrueHuman',
  tagline: process.env.APP_TAGLINE || 'Proof of Humanity for the AI Era'
};
