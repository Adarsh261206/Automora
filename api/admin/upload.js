const { json, readBody, requireAuth, githubRequest, repoConfig } = require('../../lib/admin');
const crypto = require('node:crypto');

const mimeExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

module.exports = async function handler(req, res) {
  if (!requireAuth(req, res)) return;
  if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const body = await readBody(req, 4_200_000);
    const ext = mimeExtensions[body.mime];
    if (!ext || typeof body.data !== 'string') return json(res, 400, { error: 'Use a JPG, PNG, WebP, or AVIF image.' });
    const bytes = Buffer.from(body.data, 'base64');
    if (!bytes.length || bytes.length > 3_000_000) return json(res, 413, { error: 'Images must be 4 MB or smaller.' });
    const { branch } = repoConfig();
    const path = `images/uploads/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    await githubRequest(path, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'chore(content): add admin media', content: bytes.toString('base64'), branch }) });
    return json(res, 201, { path: `/${path}` });
  } catch (error) { return json(res, error.status || 500, { error: error.message || 'Image upload failed.' }); }
};
