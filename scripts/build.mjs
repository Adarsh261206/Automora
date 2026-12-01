import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
let contentSource = path.join(root, 'content/content-catalog.json');
try { await readFile(path.join(root, '.local-data/content-catalog.json')); contentSource = path.join(root, '.local-data/content-catalog.json'); }
catch { /* Production builds use the committed content catalog. */ }
const content = JSON.parse(await readFile(contentSource, 'utf8'));
const publicContent = {
  projects: (content.projects || []).filter(item => item.status !== 'draft'),
  articles: (content.articles || []).filter(item => item.status !== 'draft'),
  workMeta: content.workMeta || {}
};
const sourceHtml = await readFile(path.join(root, 'index.html'), 'utf8');
const baseUrl = 'https://www.automoratechsolutions.com';

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const excluded = new Set(['.git', '.vercel', '.local-data', 'node_modules', 'dist', 'content', 'api']);
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (excluded.has(entry.name) || entry.name === 'package.json' || entry.name === 'package-lock.json') continue;
  await cp(path.join(root, entry.name), path.join(output, entry.name), { recursive: true });
}
await writeFile(path.join(output, 'assets/js/content-catalog.js'), `window.AutomoraContentCatalog=${JSON.stringify(publicContent)};\n`);

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function setMeta(html, attribute, key, value) {
  if (value === undefined || value === null) return html;
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`<meta\\s+${attribute}=["']${escapedKey}["'][^>]*>`, 'i');
  const tag = `<meta ${attribute}="${esc(key)}" content="${esc(value)}">`;
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace('</head>', `  ${tag}\n</head>`);
}
function setCanonical(html, route, seo = {}) {
  const url = seo.canonicalPath ? new URL(seo.canonicalPath, baseUrl).href : `${baseUrl}${route}`;
  return html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${esc(url)}">`);
}
function setHead(html, title, description, route, seo = {}, kind = 'website', imageFallback = `${baseUrl}/images/Logo.png`) {
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(seo.metaTitle || title)}</title>`);
  html = setMeta(html, 'name', 'title', seo.metaTitle || title);
  html = setMeta(html, 'name', 'description', seo.metaDescription || description);
  html = setMeta(html, 'name', 'keywords', seo.metaTags || '');
  html = setMeta(html, 'name', 'robots', seo.metaRobots || 'index, follow');
  html = setCanonical(html, route, seo);
  html = setMeta(html, 'property', 'og:type', seo.ogType || kind);
  html = setMeta(html, 'property', 'og:url', seo.ogUrlPath ? new URL(seo.ogUrlPath, baseUrl).href : `${baseUrl}${route}`);
  html = setMeta(html, 'property', 'og:title', seo.ogTitle || seo.metaTitle || title);
  html = setMeta(html, 'property', 'og:description', seo.ogDescription || seo.metaDescription || description);
  html = setMeta(html, 'property', 'og:image', seo.ogImage || imageFallback);
  html = setMeta(html, 'property', 'og:image:alt', seo.ogImageAlt || title);
  html = setMeta(html, 'property', 'og:site_name', seo.ogSiteName || 'Automora Tech Solutions');
  html = setMeta(html, 'name', 'twitter:card', seo.twitterCard || 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:url', `${baseUrl}${route}`);
  html = setMeta(html, 'name', 'twitter:title', seo.twitterTitle || seo.metaTitle || title);
  html = setMeta(html, 'name', 'twitter:description', seo.twitterDescription || seo.metaDescription || description);
  html = setMeta(html, 'name', 'twitter:image', seo.twitterImage || seo.ogImage || imageFallback);
  html = setMeta(html, 'name', 'twitter:image:alt', seo.twitterImageAlt || seo.ogImageAlt || title);
  let schema = null;
  if (seo.schemaJson) {
    try { schema = JSON.parse(seo.schemaJson); }
    catch { /* Keep invalid optional JSON-LD out of rendered pages. */ }
  } else if (kind === 'article' || seo.schemaType || seo.schemaName || seo.schemaDescription) {
    schema = { '@context': 'https://schema.org', '@type': seo.schemaType || 'Article', headline: seo.schemaName || title, description: seo.schemaDescription || description, url: seo.canonicalPath ? new URL(seo.canonicalPath, baseUrl).href : `${baseUrl}${route}`, image: seo.schemaImage || seo.ogImage || imageFallback, author: { '@type': 'Person', name: seo.schemaAuthor || 'Automora Tech Solutions' }, publisher: { '@type': 'Organization', name: seo.schemaPublisher || 'Automora Tech Solutions' } };
  }
  if (schema) html = html.replace('</head>', `<script id="managedPageSchema" type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>\n</head>`);
  return html;
}
function activatePage(html, pageId) {
  html = html.replace(/(<div id="page-[^"]+" class="page) on("?)/g, '$1$2');
  html = html.replace(new RegExp(`(<div id="page-${pageId}" class="page)("?)`), '$1 on$2');
  return html;
}

const workMeta = content.workMeta || {};
const workSeo = workMeta.seo || {};
let workHtml = setHead(sourceHtml, workSeo.metaTitle || 'Our Work | Automora Tech Solutions', workSeo.metaDescription || 'Explore selected websites and digital projects designed and developed by Automora Tech Solutions.', '/work', workSeo);
const workItems = (content.projects || []).filter(project => project.status !== 'draft');
if (workItems.length) {
  const schema = { '@context': 'https://schema.org', '@type': 'ItemList', name: workSeo.metaTitle || 'Selected Work | Automora Tech Solutions', itemListElement: workItems.map((project, index) => ({ '@type': 'ListItem', position: index + 1, item: { '@type': 'CreativeWork', name: project.seo?.metaTitle || project.title, description: project.seo?.metaDescription || project.categoryLabel || project.title, url: project.url, image: project.seo?.ogImage || project.image, keywords: project.seo?.metaTags || undefined } })) };
  workHtml = workHtml.replace('</head>', `<script id="managedWorkProjectsSchema" type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>\n</head>`);
}
workHtml = activatePage(workHtml, 'work');
await mkdir(path.join(output, 'work'), { recursive: true });
await writeFile(path.join(output, 'work/index.html'), workHtml);

for (const article of (content.articles || []).filter(item => item.status !== 'draft')) {
  const route = `/blog/${article.slug}`;
  const title = article.seo?.metaTitle || article.seoTitle || `${article.title} | Automora Tech Solutions`;
  const description = article.seo?.metaDescription || article.seoDescription || article.excerpt;
  const articleSeo = { ...(article.seo || {}), schemaAuthor: article.seo?.schemaAuthor || article.author || 'Automora Tech Solutions' };
  let html = setHead(sourceHtml, title, description, route, articleSeo, 'article', article.image || `${baseUrl}/images/Logo.png`);
  html = activatePage(html, 'blog-article');
  const body = `<div class="blog-post-top"><a href="/blog">← All articles</a><span>INSIGHTS / AUTOMORA</span></div><header class="blog-post-header"><span class="blog-category">${esc(article.category || 'Insights')}</span><time class="blog-article-date">${esc(article.date || '')}</time><h1>${esc(article.title)}</h1><p>${esc(article.excerpt || '')}</p></header>${article.image ? `<img class="blog-post-cover" src="${esc(article.image)}" alt="${esc(article.seo?.ogImageAlt || article.title)}">` : ''}<div class="blog-post-copy">${article.body || ''}</div>`;
  html = html.replace(/(<article id="blogArticlePage" class="blog-article-page">)[\s\S]*?(<\/article>)/i, `$1${body}$2`);
  const destination = path.join(output, 'blog', article.slug);
  await mkdir(destination, { recursive: true });
  await writeFile(path.join(destination, 'index.html'), html);
}

const sitemapPath = path.join(output, 'sitemap.xml');
let sitemap = await readFile(sitemapPath, 'utf8');
const lastmod = new Date().toISOString().slice(0, 10);
const publicRoutes = ['/work', ...(content.articles || []).filter(item => item.status !== 'draft').map(item => `/blog/${item.slug}`)];
const sitemapEntries = publicRoutes.filter(route => !sitemap.includes(`<loc>${baseUrl}${route}</loc>`)).map(route => `  <url><loc>${baseUrl}${route}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${route === '/work' ? '0.8' : '0.7'}</priority></url>`).join('\n');
if (sitemapEntries) sitemap = sitemap.replace('</urlset>', `${sitemapEntries}\n</urlset>`);
await writeFile(sitemapPath, sitemap);

console.log(`Built static site with ${content.articles.filter(item => item.status !== 'draft').length} SEO-ready blog pages and the work page.`);
