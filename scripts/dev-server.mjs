import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.local-data');
const catalogPath = path.join(dataDir, 'content-catalog.json');
const uploadsDir = path.join(dataDir, 'uploads');
const envPath = path.join(root, '.env.local');

try {
  const envText = await readFile(envPath, 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !Object.hasOwn(process.env, match[1])) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* Local admin credentials are documented in the startup message below. */ }

if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_SESSION_SECRET) {
  console.error('Local admin sign-in needs ADMIN_PASSWORD and ADMIN_SESSION_SECRET in a root .env.local file.');
  console.error('That file is gitignored. See README.md → Local admin testing.');
  process.exit(1);
}

await mkdir(dataDir, { recursive: true });
await mkdir(uploadsDir, { recursive: true });
try { await stat(catalogPath); }
catch { await writeFile(catalogPath, await readFile(path.join(root, 'content/content-catalog.json'), 'utf8')); }

const cookieName = 'automora_admin';
const imageExtensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
const mimeTypes = { '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.woff2':'font/woff2' };
const blockedRoots = new Set(['api','content','lib','scripts','.git','.vercel','.local-data','node_modules']);

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff' });
  res.end(JSON.stringify(value));
}
function sessionSignature(payload) { return createHmac('sha256', process.env.ADMIN_SESSION_SECRET).update(payload).digest('base64url'); }
function cookieValue(req) {
  const item=(req.headers.cookie||'').split(';').map(part=>part.trim()).find(part=>part.startsWith(`${cookieName}=`));
  return item?decodeURIComponent(item.slice(cookieName.length+1)):'';
}
function authenticated(req) {
  const [payload,supplied]=cookieValue(req).split('.'); if(!payload||!supplied)return false;
  const expected=sessionSignature(payload),a=Buffer.from(supplied),b=Buffer.from(expected);
  if(a.length!==b.length||!timingSafeEqual(a,b))return false;
  try{return JSON.parse(Buffer.from(payload,'base64url').toString()).exp>Date.now();}catch{return false;}
}
function loginCookie(res) {
  const payload=Buffer.from(JSON.stringify({exp:Date.now()+8*60*60*1000})).toString('base64url');
  res.setHeader('Set-Cookie',`${cookieName}=${encodeURIComponent(`${payload}.${sessionSignature(payload)}`)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800`);
}
function logoutCookie(res) { res.setHeader('Set-Cookie',`${cookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`); }
function requireAdmin(req,res) { if(authenticated(req))return true;json(res,401,{error:'Please sign in again.'});return false; }
async function bodyJson(req,limit=2_000_000) {
  let raw='',size=0;
  for await (const chunk of req) { size+=chunk.length;if(size>limit)throw Object.assign(new Error('Request is too large.'),{status:413});raw+=chunk; }
  try{return JSON.parse(raw||'{}');}catch{throw Object.assign(new Error('Invalid JSON request.'),{status:400});}
}
async function readCatalog() { return JSON.parse(await readFile(catalogPath,'utf8')); }
function cleanArticleHtml(html) {
  return String(html).replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|iframe|object|embed|form|svg|math)[^>]*>[\s\S]*?<\/\1\s*>/gi,'').replace(/<(script|style|iframe|object|embed|form|svg|math)\b[^>]*\/?\s*>/gi,'').replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/\s+(href|src)\s*=\s*(["'])\s*(javascript|data):[\s\S]*?\2/gi,'');
}
async function handleApi(req,res,url) {
  if(url.pathname==='/api/admin/login') {
    if(req.method==='DELETE'){logoutCookie(res);return json(res,200,{ok:true});}
    if(req.method!=='POST')return json(res,405,{error:'Method not allowed.'});
    const input=await bodyJson(req,4096),expected=Buffer.from(process.env.ADMIN_PASSWORD),supplied=Buffer.from(String(input.password||''));
    if(expected.length!==supplied.length||!timingSafeEqual(expected,supplied))return json(res,401,{error:'The password is incorrect.'});
    loginCookie(res);return json(res,200,{ok:true});
  }
  if(url.pathname==='/api/content') {
    if(req.method!=='GET')return json(res,405,{error:'Method not allowed.'});
    const content=await readCatalog();return json(res,200,{projects:(content.projects||[]).filter(item=>item.status!=='draft'),articles:(content.articles||[]).filter(item=>item.status!=='draft'),services:content.services||[],workMeta:content.workMeta||{}});
  }
  if(url.pathname==='/api/admin/content') {
    if(!requireAdmin(req,res))return;
    if(req.method==='GET')return json(res,200,await readCatalog());
    if(req.method!=='PUT')return json(res,405,{error:'Method not allowed.'});
    const content=await bodyJson(req);
    if(!Array.isArray(content.articles)||!Array.isArray(content.projects)||!Array.isArray(content.services))return json(res,400,{error:'Content must include blog, work, and service records.'});
    for(const article of content.articles)if(typeof article.body==='string')article.body=cleanArticleHtml(article.body);
    await writeFile(catalogPath,`${JSON.stringify(content,null,2)}\n`);
    return json(res,200,{ok:true,content});
  }
  if(url.pathname==='/api/admin/upload') {
    if(!requireAdmin(req,res))return;
    if(req.method!=='POST')return json(res,405,{error:'Method not allowed.'});
    const input=await bodyJson(req,4_200_000),extension=imageExtensions[input.mime];
    if(!extension||typeof input.data!=='string')return json(res,400,{error:'Use a JPG, PNG, WebP, or AVIF image.'});
    const bytes=Buffer.from(input.data,'base64');if(!bytes.length||bytes.length>3_000_000)return json(res,413,{error:'Images must be 3 MB or smaller.'});
    const filename=`${Date.now()}-${randomUUID()}.${extension}`;await writeFile(path.join(uploadsDir,filename),bytes);
    return json(res,201,{path:`/local-uploads/${filename}`});
  }
  return json(res,404,{error:'Local API route not found.'});
}
async function serveFile(req,res,file) {
  try { const info=await stat(file);if(!info.isFile())return false;const data=await readFile(file);res.writeHead(200,{'Content-Type':mimeTypes[path.extname(file).toLowerCase()]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});res.end(data);return true; }
  catch{return false;}
}

const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(url.pathname.startsWith('/api/'))return await handleApi(req,res,url);
    if(url.pathname.startsWith('/local-uploads/')){
      const filename=path.basename(decodeURIComponent(url.pathname.slice('/local-uploads/'.length)));
      if(!filename||filename!==decodeURIComponent(url.pathname.slice('/local-uploads/'.length)))return json(res,400,{error:'Invalid image path.'});
      if(await serveFile(req,res,path.join(uploadsDir,filename)))return;
      return json(res,404,{error:'Image not found.'});
    }
    let pathname=decodeURIComponent(url.pathname);
    const firstSegment=pathname.split('/').filter(Boolean)[0]||'';
    if(blockedRoots.has(firstSegment)||pathname.endsWith('.env.local')){res.writeHead(404);return res.end('Not found');}
    if(pathname==='/')pathname='/index.html';
    const relative=path.normalize(pathname).replace(/^([.][.][/\\])+/, '').replace(/^[/\\]+/,'');
    const file=path.resolve(root,relative);
    if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403);return res.end('Forbidden');}
    if(await serveFile(req,res,file))return;
    if(req.method==='GET'||req.method==='HEAD')return await serveFile(req,res,path.join(root,'index.html'));
    res.writeHead(404);res.end('Not found');
  } catch(error){json(res,error.status||500,{error:error.message||'Local server error.'});}
});

const port=Number(process.env.PORT||3000);
server.listen(port,'127.0.0.1',()=>console.log(`Automora local site: http://localhost:${port}\nAdmin panel:       http://localhost:${port}/admin\nLocal content data: .local-data/ (not committed)`));
