const { json, readBody, requireAuth, loadContent, saveContent } = require('../../lib/admin');

module.exports = async function handler(req, res) {
  if (!requireAuth(req, res)) return;
  try {
    if (req.method === 'GET') return json(res, 200, await loadContent());
    if (req.method !== 'PUT') return json(res, 405, { error: 'Method not allowed.' });
    const content = await readBody(req, 2_000_000);
    if (!content || !Array.isArray(content.articles) || !Array.isArray(content.projects) || !Array.isArray(content.services)) return json(res, 400, { error: 'Content must include blog, work, and service records.' });
    for (const article of content.articles) {
      if (typeof article.body === 'string') {
        article.body = article.body
          .replace(/<!--[\s\S]*?-->/g, '')
          .replace(/<(script|style|iframe|object|embed|form)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
          .replace(/<(script|style|iframe|object|embed|form)\b[^>]*\/?\s*>/gi, '')
          .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
          .replace(/\s+(href|src)\s*=\s*(["'])\s*(javascript|data):[\s\S]*?\2/gi, '');
      }
    }
    await saveContent(content);
    return json(res, 200, { ok: true, content });
  } catch (error) { return json(res, error.status || 500, { error: error.message || 'Could not save content.' }); }
};
