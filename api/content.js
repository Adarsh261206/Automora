const { json, loadContent } = require('../lib/admin');

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return json(res, 405, { error: 'Method not allowed.' });
  try {
    const content = await loadContent();
    return json(res, 200, {
      projects: (content.projects || []).filter(item => item.status !== 'draft'),
      articles: (content.articles || []).filter(item => item.status !== 'draft'),
      services: content.services || [],
      workMeta: content.workMeta || {}
    });
  } catch (error) { return json(res, error.status || 500, { error: 'Published content is temporarily unavailable.' }); }
};
