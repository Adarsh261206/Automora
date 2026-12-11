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
  services: content.services || [],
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
await writeFile(path.join(output, 'assets/js/service-catalog.js'), `window.AutomoraServiceCatalog=${JSON.stringify(publicContent.services)};\n`);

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

const orgId = `${baseUrl}/#organization`, siteId = `${baseUrl}/#website`;
const pageSeo = {
  '/': ['AI Automation & Integration Services in Mumbai | Automora Tech Solutions', 'Automora Tech Solutions delivers AI automation and integration services in Mumbai, helping businesses streamline workflows and improve operational efficiency.'],
  '/services': ['E-Commerce Website Development Company in Mumbai, Thane | Automora Tech Solutions', 'Get custom e-commerce website development in Mumbai and Thane with responsive designs, secure online stores, seamless shopping experiences and scalable solutions.'],
  '/blog': ['Best ERP/ CRM Integration Services in Mumbai | Automora Tech Solutions.', 'Automora Tech Solutions provides ERP and CRM integration services in Mumbai, helping businesses connect software systems, simplify operations and manage customer data efficiently.'],
  '/work': ['Client Portfolio, Web Development & Digital Solutions | Automora Tech Solutions.', 'Automora Tech Solutions brings together SEO, digital marketing, Google Ads, social media advertising and brand campaigns to expand audience reach and generate business opportunities.'],
  '/about': ['About Automora Tech Solution | Best Cyber Security Companies in Mumbai, Thane', 'Automora Tech Solutions offers advanced technology and cyber security solutions in Mumbai and Thane, helping businesses secure their systems and manage digital operations.'],
  '/contact': ['Best Custom Software Development Company in Thane | Automora Tech Solution', 'Automora Tech Solutions specialises in tailored software development in Thane, helping businesses optimise workflows through scalable applications and customised digital solutions.']
};
function routeSchema(route) {
  const [name, description] = pageSeo[route];
  const graph = [
    { '@type': 'Organization', '@id': orgId, name: 'Automora Tech Solutions LLP', url: `${baseUrl}/`, description: 'Automora Tech Solutions LLP provides website development, software development, digital marketing, AI chatbot development and business automation solutions.', email: 'automoratechsolutionsllp@gmail.com', telephone: '+91 98198 10460', address: { '@type': 'PostalAddress', addressLocality: 'Mumbai', addressRegion: 'Maharashtra', addressCountry: 'IN' }, founder: [{ '@type': 'Person', name: 'Adarsh Sharma' }, { '@type': 'Person', name: 'Saurav Singh' }] },
    { '@type': 'WebSite', '@id': siteId, url: `${baseUrl}/`, name: 'Automora Tech Solutions', publisher: { '@id': orgId }, inLanguage: 'en-IN' }
  ];
  const breadcrumb = id => ({ '@type': 'BreadcrumbList', '@id': `${baseUrl}${route}#breadcrumb`, itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` }, { '@type': 'ListItem', position: 2, name: route === '/about' ? 'About Us' : route.slice(1)[0].toUpperCase() + route.slice(2), item: `${baseUrl}${route}` }] });
  const common = { '@id': `${baseUrl}${route}#webpage`, url: `${baseUrl}${route}`, name, description, isPartOf: { '@id': siteId }, inLanguage: 'en-IN' };
  if (route === '/') graph.push({ '@type': 'WebPage', ...common, about: { '@id': orgId }, mainEntity: { '@id': orgId } });
  if (route === '/services') {
    graph.push({ '@type': 'CollectionPage', ...common, name: 'Services | Automora Tech Solutions', publisher: { '@id': orgId }, mainEntity: { '@id': `${baseUrl}/services#service-list` }, breadcrumb: { '@id': `${baseUrl}/services#breadcrumb` } });
    const names = ['Website Development', 'Software Development', 'Digital Marketing', 'AI and Business Automation'];
    graph.push({ '@type': 'ItemList', '@id': `${baseUrl}/services#service-list`, name: 'Services Offered by Automora Tech Solutions', itemListOrder: 'https://schema.org/ItemListUnordered', numberOfItems: 4, itemListElement: names.map((n, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@id': `${baseUrl}/services#${['website-development','software-development','digital-marketing','ai-automation'][i]}` } })) });
    names.forEach((n, i) => graph.push({ '@type': 'Service', '@id': `${baseUrl}/services#${['website-development','software-development','digital-marketing','ai-automation'][i]}`, name: n, provider: { '@id': orgId }, serviceType: n, areaServed: { '@type': 'Country', name: 'India' } }));
    graph.push(breadcrumb());
  }
  if (route === '/blog') { graph.push({ '@type': 'Blog', '@id': `${baseUrl}/blog#blog`, name: 'Blogs Automora', url: `${baseUrl}/blog`, description: 'Actionable ideas and insights on software, web development, AI automation and digital growth for businesses.', publisher: { '@id': orgId }, inLanguage: 'en-IN' }); graph.push({ '@type': 'CollectionPage', ...common, name: 'Blogs | Automora Tech Solutions', about: { '@id': `${baseUrl}/blog#blog` }, mainEntity: { '@id': `${baseUrl}/blog#blog` }, breadcrumb: { '@id': `${baseUrl}/blog#breadcrumb` } }); graph.push(breadcrumb()); }
  if (route === '/work') { graph.push({ '@type': 'CollectionPage', ...common, name: 'Our Work | Automora Tech Solutions', about: { '@id': orgId }, breadcrumb: { '@id': `${baseUrl}/work#breadcrumb` } }); graph.push(breadcrumb()); }
  if (route === '/about') { graph.push({ '@type': 'AboutPage', ...common, name: 'About Us | Automora Tech Solutions', about: { '@id': orgId }, mainEntity: { '@id': orgId }, breadcrumb: { '@id': `${baseUrl}/about#breadcrumb` } }, { '@type': 'Person', '@id': `${baseUrl}/about#adarsh-sharma`, name: 'Adarsh Sharma', jobTitle: 'Co-Founder', worksFor: { '@id': orgId }, description: 'Co-Founder of Automora Tech Solutions LLP, leading AI automation, web development and system integrations.' }, { '@type': 'Person', '@id': `${baseUrl}/about#saurav-singh`, name: 'Saurav Singh', jobTitle: 'Co-Founder', worksFor: { '@id': orgId }, description: 'Co-Founder of Automora Tech Solutions LLP, specializing in creative direction, digital experiences and growth strategy.' }); graph[0].founder = [{ '@id': `${baseUrl}/about#adarsh-sharma` }, { '@id': `${baseUrl}/about#saurav-singh` }]; graph.push(breadcrumb()); }
  if (route === '/contact') { graph[0].contactPoint = { '@type': 'ContactPoint', '@id': `${baseUrl}/contact#contactpoint`, contactType: 'business enquiries', email: 'automoratechsolutionsllp@gmail.com', telephone: '+91 98198 10460', hoursAvailable: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day => `https://schema.org/${day}`), opens: '10:00', closes: '19:00' } }; graph.push({ '@type': 'ContactPage', ...common, name: 'Contact Automora Tech Solutions | Business Enquiries', about: { '@id': orgId }, mainEntity: { '@id': orgId }, breadcrumb: { '@id': `${baseUrl}/contact#breadcrumb` } }); graph.push(breadcrumb()); }
  return { '@context': 'https://schema.org', '@graph': graph };
}

for (const [route, [title, description]] of Object.entries(pageSeo)) {
  const pageId = ({ '/': 'home', '/services': 'services', '/blog': 'blog', '/work': 'work', '/about': 'about', '/contact': 'contact' })[route];
  let html = setHead(sourceHtml, title, description, route);
  html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/i, `<script type="application/ld+json">${JSON.stringify(routeSchema(route)).replace(/</g, '\\u003c')}</script>`);
  html = activatePage(html, pageId);
  if (route === '/') await writeFile(path.join(output, 'index.html'), html);
  else { const destination = path.join(output, route.slice(1)); await mkdir(destination, { recursive: true }); await writeFile(path.join(destination, 'index.html'), html); }
}

const workMeta = content.workMeta || {};
const workSeo = workMeta.seo || {};
let workHtml = setHead(sourceHtml, pageSeo['/work'][0], pageSeo['/work'][1], '/work', workSeo);
workHtml = workHtml.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/i, `<script type="application/ld+json">${JSON.stringify(routeSchema('/work')).replace(/</g, '\\u003c')}</script>`);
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
  const related = (content.articles || []).filter(item => item.status !== 'draft' && item.slug !== article.slug).slice(0, 5);
  const relatedMarkup = related.length ? related.map(item => `<a class="blog-sidebar-link" href="/blog/${esc(item.slug)}">${item.image ? `<img src="${esc(item.image)}" alt="" loading="lazy">` : `<span class="blog-sidebar-art ${esc(item.visual || '')}">✳</span>`}<span><small>${esc(item.category || 'Insights')}</small><b>${esc(item.title)}</b></span></a>`).join('') : '<p class="blog-sidebar-empty">More articles coming soon.</p>';
  const visual = article.image ? `<img class="blog-post-cover-image" src="${esc(article.image)}" alt="${esc(article.seo?.ogImageAlt || article.title)}">` : `<div class="blog-post-cover blog-card-visual ${esc(article.visual || '')}"><div class="blog-visual-top"><span>${esc(article.eyebrow || article.category || 'AUTOMORA / INSIGHTS')}</span><span>↗</span></div></div>`;
  const body = `<div class="blog-post-top"><a href="/blog">← All articles</a><span>INSIGHTS / AUTOMORA</span></div><div class="blog-article-layout"><div class="blog-article-main"><header class="blog-post-header"><span class="blog-category">${esc(article.category || 'Insights')}</span><time class="blog-article-date">${esc(article.date || '')}</time><h1>${esc(article.title)}</h1><p>${esc(article.excerpt || '')}</p></header>${visual}<div class="blog-post-copy">${article.body || ''}</div><div class="blog-post-footer"><a href="/blog">← Back to all articles</a></div></div><aside class="blog-article-sidebar"><label class="blog-search"><span>⌕</span><input type="search" placeholder="Search articles…" aria-label="Search articles" oninput="searchBlogs(this.value)"></label><section class="blog-sidebar-panel"><span class="blog-section-kicker">Keep exploring</span><h2>Related articles</h2>${relatedMarkup}<a class="blog-sidebar-all" href="/blog">Browse all articles ↗</a></section></aside></div>`;
  html = html.replace(/(<article id="blogArticlePage" class="blog-article-page">)[\s\S]*?(<\/article>)/i, `$1${body}$2`);
  const destination = path.join(output, 'blog', article.slug);
  await mkdir(destination, { recursive: true });
  await writeFile(path.join(destination, 'index.html'), html);
}

const serviceRoutes = [];
for (const group of content.services || []) {
  const entries = [{ item: group, route: `/services/${group.slug}` }, ...(group.subservices || []).map(item => ({ item, route: `/services/${group.slug}/${item.slug}` }))];
  for (const { item, route } of entries) {
    let html = setHead(sourceHtml, item.seo?.metaTitle || `${item.title} | Automora Tech Solutions`, item.seo?.metaDescription || item.summary || '', route, item.seo || {});
    html = activatePage(html, 'service-detail');
    const destination = path.join(output, route.replace(/^\//, ''));
    await mkdir(destination, { recursive: true });
    await writeFile(path.join(destination, 'index.html'), html);
    serviceRoutes.push(route);
  }
}

const sitemapPath = path.join(output, 'sitemap.xml');
let sitemap = await readFile(sitemapPath, 'utf8');
const lastmod = new Date().toISOString().slice(0, 10);
const publicRoutes = ['/work', ...serviceRoutes, ...(content.articles || []).filter(item => item.status !== 'draft').map(item => `/blog/${item.slug}`)];
const sitemapEntries = publicRoutes.filter(route => !sitemap.includes(`<loc>${baseUrl}${route}</loc>`)).map(route => `  <url><loc>${baseUrl}${route}</loc><lastmod>${lastmod}</lastmod><changefreq>monthly</changefreq><priority>${route === '/work' ? '0.8' : '0.7'}</priority></url>`).join('\n');
if (sitemapEntries) sitemap = sitemap.replace('</urlset>', `${sitemapEntries}\n</urlset>`);
await writeFile(sitemapPath, sitemap);

console.log(`Built static site with ${content.articles.filter(item => item.status !== 'draft').length} blog pages, ${serviceRoutes.length} SEO-ready service pages, and the work page.`);
