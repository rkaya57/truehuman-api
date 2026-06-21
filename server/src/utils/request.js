import { createHash } from 'node:crypto';

export function clientFingerprint(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const userAgent = req.get('user-agent') || 'unknown';
  return {
    ip_hash: createHash('sha256').update(ip).digest('hex'),
    user_agent: userAgent.slice(0, 180)
  };
}

export function isExpired(isoDate) {
  return Date.now() > new Date(isoDate).getTime();
}
