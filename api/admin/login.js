const { json, readBody, setSessionCookie, clearSessionCookie } = require('../../lib/admin');
const crypto = require('node:crypto');
const attempts = new Map();

module.exports = async function handler(req, res) {
  if (req.method === 'DELETE') {
    clearSessionCookie(res);
    return json(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_SESSION_SECRET) return json(res, 503, { error: 'Admin sign-in is not configured in Vercel yet.' });
  try {
    const address = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    const now = Date.now();
    const entry = attempts.get(address);
    if (entry && entry.until > now && entry.count >= 8) return json(res, 429, { error: 'Too many attempts. Wait 15 minutes and try again.' });
    const body = await readBody(req, 4096);
    const expected = Buffer.from(process.env.ADMIN_PASSWORD);
    const supplied = Buffer.from(String(body.password || ''));
    const matches = expected.length === supplied.length && crypto.timingSafeEqual(expected, supplied);
    if (!matches) {
      const count = entry && entry.until > now ? entry.count + 1 : 1;
      attempts.set(address, { count, until: now + 15 * 60 * 1000 });
      return json(res, 401, { error: 'The password is incorrect.' });
    }
    attempts.delete(address);
    setSessionCookie(req, res);
    return json(res, 200, { ok: true });
  } catch (error) { return json(res, error.status || 400, { error: error.message }); }
};
