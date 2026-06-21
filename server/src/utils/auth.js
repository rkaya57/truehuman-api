import { config } from '../config.js';
import { verifyApiKey } from '../db/database.js';

// İsteğe bağlı API anahtarı doğrulama middleware'i.
// REQUIRE_API_KEY=true olduğunda Authorization: Bearer <key> zorunlu olur.
// Varsayılan (demo) modda anahtar varsa doğrulanır, yoksa geçişe izin verilir.
export function apiKeyAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

  if (!token) {
    if (config.requireApiKey) {
      return res.status(401).json({ error: 'missing api key' });
    }
    return next();
  }

  const key = verifyApiKey(token);
  if (!key) {
    return res.status(401).json({ error: 'invalid api key' });
  }
  req.apiKey = key;
  return next();
}
