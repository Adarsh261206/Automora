const crypto = require('node:crypto');
const LOCAL_CONTENT = require('../content/content-catalog.json');

const COOKIE = 'automora_admin';
const CONTENT_PATH = 'content/content-catalog.json';

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function readBody(req, maxBytes = 1_000_000) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (Buffer.byteLength(raw) > maxBytes) {
        reject(Object.assign(new Error('Request is too large.'), { status: 413 }));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(Object.assign(new Error('Invalid JSON request.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function signature(payload) {
  return crypto.createHmac('sha256', process.env.ADMIN_SESSION_SECRET).update(payload).digest('base64url');
}

function createSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  return `${payload}.${signature(payload)}`;
}

function isAuthenticated(req) {
  if (!process.env.ADMIN_SESSION_SECRET) return false;
  const cookie = (req.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith(`${COOKIE}=`));
  if (!cookie) return false;
  const token = decodeURIComponent(cookie.slice(COOKIE.length + 1));
  const [payload, supplied] = token.split('.');
  if (!payload || !supplied) return false;
  const expected = signature(payload);
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); }
  catch { return false; }
}

function setSessionCookie(req, res) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(createSession())}; Path=/; HttpOnly; ${secure ? 'Secure; ' : ''}SameSite=Strict; Max-Age=28800`);
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

function requireAuth(req, res) {
  if (isAuthenticated(req)) return true;
  json(res, 401, { error: 'Please sign in again.' });
  return false;
}

function repoConfig() {
  const { GITHUB_TOKEN: token, GITHUB_OWNER: owner, GITHUB_REPO: repo, GITHUB_BRANCH: branch = 'main' } = process.env;
  if (!token || !owner || !repo) throw Object.assign(new Error('GitHub connection is not configured in Vercel.'), { status: 503 });
  return { token, owner, repo, branch };
}

async function githubRequest(path, options = {}) {
  const { token, owner, repo } = repoConfig();
  const response = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {})
    }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(result.message || 'GitHub could not update the content.'), { status: response.status === 404 ? 404 : 502 });
  return result;
}

async function loadContent() {
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_OWNER || !process.env.GITHUB_REPO) {
    return JSON.parse(JSON.stringify(LOCAL_CONTENT));
  }
  const { branch } = repoConfig();
  const file = await githubRequest(`${CONTENT_PATH}?ref=${encodeURIComponent(branch)}`);
  return JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
}

async function saveContent(content, message = 'chore(content): update managed content') {
  const { branch } = repoConfig();
  const path = CONTENT_PATH;
  const existing = await githubRequest(`${path}?ref=${encodeURIComponent(branch)}`);
  const encoded = Buffer.from(`${JSON.stringify(content, null, 2)}\n`, 'utf8').toString('base64');
  return githubRequest(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: encoded, sha: existing.sha, branch })
  });
}

module.exports = { json, readBody, createSession, setSessionCookie, clearSessionCookie, requireAuth, loadContent, saveContent, githubRequest, repoConfig };
