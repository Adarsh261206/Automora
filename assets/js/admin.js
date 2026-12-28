(() => {
  const root = document.getElementById('adminApp');
  if (!root || ((location.pathname.replace(/\/+$/, '') || '/') !== '/admin' && !(location.hostname.startsWith('admin.') && location.pathname === '/'))) return;

  const requestedSection = new URLSearchParams(location.search).get('section');
  const state = { content: { projects: [], articles: [], services: [], workMeta: {} }, section: ['dashboard','blogs','works','services'].includes(requestedSection) ? requestedSection : 'dashboard', search: '', editing: null, busy: false };
  const statusLabel = value => value === 'draft' ? 'Inactive' : 'Active';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const slugify = value => String(value || '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const notify = (message, error = false) => {
    document.querySelector('.admin-toast')?.remove();
    const toast = document.createElement('div'); toast.className = `admin-toast${error ? ' error' : ''}`; toast.textContent = message; document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 4500);
  };
  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
    return data;
  }
  function brand(){ return '<div class="admin-brand"><span class="admin-brand-mark">A</span><span>AUTOMORA<br><small style="font-weight:500;color:#9ca591;letter-spacing:.16em">CONTENT STUDIO</small></span></div>'; }
  function login(){
    document.body.classList.add('admin-mode'); root.classList.add('visible');
    root.innerHTML = `<section class="admin-login-screen"><form class="admin-login-card" id="adminLoginForm">${brand()}<h1>Admin sign in</h1><p>This private workspace is for authorized Automora administrators.</p><div class="admin-field"><label for="adminPassword">Password</label><input id="adminPassword" name="password" type="password" autocomplete="current-password" required autofocus></div><div class="admin-error" id="adminLoginError"></div><div class="admin-login-actions"><button class="admin-btn primary" type="submit">Sign in securely <span>↗</span></button></div><div class="admin-login-foot">No public account creation. Access is controlled through Vercel environment settings.</div></form></section>`;
    document.getElementById('adminLoginForm').addEventListener('submit', async event => {
      event.preventDefault(); const button = event.currentTarget.querySelector('button'); button.disabled = true;
      const error = document.getElementById('adminLoginError'); error.textContent = '';
      try { await request('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: new FormData(event.currentTarget).get('password') }) }); await loadWorkspace(); }
      catch (issue) { error.textContent = issue.message; button.disabled = false; }
    });
  }
  async function loadWorkspace(){
    try { state.content = await request('/api/admin/content'); }
    catch (issue) { login(); const target = document.getElementById('adminLoginError'); if (target && !/sign in/i.test(issue.message)) target.textContent = issue.message; return; }
    try { workspace(); }
    catch (issue) { console.error('Admin workspace rendering failed:', issue); notify(`Could not open this admin section: ${issue.message}`, true); }
  }
  function workspace(){
    document.body.classList.add('admin-mode'); root.classList.add('visible');
    root.innerHTML = `<div class="admin-shell"><aside class="admin-sidebar">${brand()}<nav class="admin-sidebar-nav" aria-label="Admin sections"><button type="button" class="admin-side-link ${state.section === 'dashboard' ? 'active' : ''}" data-section="dashboard">▦ <span>Dashboard</span></button><button type="button" class="admin-side-link ${state.section === 'blogs' ? 'active' : ''}" data-section="blogs">▤ <span>Blogs</span></button><button type="button" class="admin-side-link ${state.section === 'works' ? 'active' : ''}" data-section="works">◫ <span>Works</span></button><button type="button" class="admin-side-link ${state.section === 'services' ? 'active' : ''}" data-section="services">◇ <span>Services</span></button></nav><div class="admin-sidebar-note">Manage your website content</div></aside><section class="admin-main"><header class="admin-topbar"><div><strong>Automora Admin</strong><small>Private content management</small></div><div class="admin-top-actions"><a class="admin-btn small" href="/" target="_blank" rel="noreferrer">View website ↗</a><button class="admin-btn small" id="adminLogout">Sign out</button></div></header><main class="admin-content" id="adminView"></main></section></div>`;
    root.onclick = event => {
      const button = event.target.closest('[data-section]');
      if (!button || !root.contains(button)) return;
      event.preventDefault();
      state.section = button.dataset.section;
      state.editing = null;
      state.search = '';
      renderSection();
      updateNav();
    };
    document.getElementById('adminLogout').addEventListener('click', async () => { try { await request('/api/admin/login', { method: 'DELETE' }); } finally { login(); } });
    renderSection();
  }
  function updateNav(){ root.querySelectorAll('[data-section]').forEach(button => button.classList.toggle('active', button.dataset.section === state.section)); }
  function renderSection(){
    const view = document.getElementById('adminView'); if (!view) return;
    if (state.editing?.key === 'services') { serviceEditor(view); return; }
    if (state.editing) { editor(view); return; }
    if (state.section === 'dashboard') { dashboard(view); return; }
    if (state.section === 'services') { serviceListing(view); return; }
    listing(view, state.section === 'blogs' ? 'articles' : 'projects');
  }
  function serviceRecords(){return (state.content.services||[]).flatMap(group=>[{...group,kind:'Main service',parentSlug:null},...(group.subservices||[]).map(item=>({...item,kind:'Subservice',parentSlug:group.slug}))]);}
  function serviceListing(view){
    const groups=state.content.services||[];
    const rows=serviceRecords().filter(item=>`${item.title} ${item.slug} ${item.parentSlug||''}`.toLowerCase().includes(state.search.toLowerCase()));
    view.innerHTML=`<div class="admin-page-head"><div><span class="admin-eyebrow">Content management</span><h1>Services</h1><div class="admin-muted">Manage the four service pages and their linked subservice pages.</div></div><div class="admin-actions-cell"><button class="admin-btn primary" id="adminCreateService">＋ New main service</button><button class="admin-btn" id="adminCreateSubservice" ${groups.length?'':'disabled title="Create a main service first"'}>＋ New subservice</button></div></div><div class="admin-filterbar"><input class="admin-field admin-search" id="adminSearch" type="search" placeholder="Search services…" value="${escapeHtml(state.search)}"></div><section class="admin-panel">${rows.length?`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Title</th><th>Type</th><th>Parent service</th><th>URL slug</th><th>Actions</th></tr></thead><tbody>${rows.map(item=>`<tr><td class="admin-record-title">${escapeHtml(item.title)}</td><td>${item.kind}</td><td>${escapeHtml(item.parentSlug?state.content.services.find(group=>group.slug===item.parentSlug)?.title||'—':'—')}</td><td>/services/${escapeHtml(item.parentSlug?`${item.parentSlug}/${item.slug}`:item.slug)}</td><td><div class="admin-actions-cell"><button class="admin-btn small" data-service-edit="${escapeHtml(item.slug)}" data-parent="${escapeHtml(item.parentSlug||'')}">Edit</button><button class="admin-btn small danger" data-service-delete="${escapeHtml(item.slug)}" data-parent="${escapeHtml(item.parentSlug||'')}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>`:'<div class="admin-empty">No matching services. Add a main service or subservice.</div>'}</section>`;
    document.getElementById('adminCreateService').addEventListener('click',()=>openServiceEditor(null,null));
    document.getElementById('adminCreateSubservice').addEventListener('click',()=>openServiceEditor(null,state.content.services?.[0]?.slug||''));
    document.getElementById('adminSearch').addEventListener('input',event=>{state.search=event.target.value;serviceListing(view);const input=document.getElementById('adminSearch');input.focus();input.setSelectionRange(input.value.length,input.value.length);});
    view.querySelectorAll('[data-service-edit]').forEach(button=>button.addEventListener('click',()=>openServiceEditor(button.dataset.serviceEdit,button.dataset.parent)));
    view.querySelectorAll('[data-service-delete]').forEach(button=>button.addEventListener('click',()=>removeService(button.dataset.serviceDelete,button.dataset.parent)));
  }
  function openServiceEditor(slug,parentSlug){state.editing={key:'services',slug:slug||null,parentSlug:parentSlug||'',isNew:!slug};renderSection();}
  function serviceEditor(view){
    const {slug,parentSlug,isNew}=state.editing;
    const groups=state.content.services||[];
    const oldGroup=parentSlug?groups.find(group=>group.slug===parentSlug):groups.find(group=>group.slug===slug);
    const old=slug?(parentSlug?(oldGroup?.subservices||[]).find(item=>item.slug===slug):oldGroup):null;
    const record=JSON.parse(JSON.stringify(old||{slug:'',title:'',summary:'',overview:'',benefits:[],subservices:[],seo:{}}));record.seo||={};
    const isSub=Boolean(parentSlug);
    view.innerHTML=`<div class="admin-page-head"><div><span class="admin-eyebrow">Service editor</span><h1>${isNew?'Create':'Edit'} ${isSub?'subservice':'main service'}</h1><div class="admin-muted">Service content, URL, and search metadata are saved together.</div></div><button class="admin-btn" id="serviceBack">← Back to services</button></div><form id="serviceForm"><div class="admin-editor-layout"><div class="admin-editor-main"><section class="admin-panel"><div class="admin-panel-head"><h2>Service details</h2></div><div class="admin-form-grid">${isSub?`<div class="admin-field admin-span-2"><label>Parent service</label><select name="parentSlug" required>${groups.map(group=>`<option value="${escapeHtml(group.slug)}" ${group.slug===parentSlug?'selected':''}>${escapeHtml(group.title)}</option>`).join('')}</select></div>`:''}${field('title','Title',record.title||'')}${field('slug','URL slug',record.slug||'')}${field('summary','Short summary',record.summary||'','textarea','admin-span-2')}${field('overview','Overview',record.overview||'','textarea','admin-span-2')}${field('benefits','Benefits (one per line)',(record.benefits||[]).join('\n'),'textarea','admin-span-2')}</div></section>${seoEditor(record.seo)}</div><aside class="admin-editor-aside"><section class="admin-panel"><div class="admin-panel-head"><h2>Save changes</h2></div><div class="admin-panel-body" style="display:grid;gap:10px"><button class="admin-btn primary" type="submit">Publish ${isSub?'Subservice':'Service'}</button><button class="admin-btn" type="button" id="serviceCancel">Cancel</button><small class="admin-muted">Changes update the public service catalog.</small></div></section></aside></div></form>`;
    document.getElementById('serviceBack').addEventListener('click',()=>{state.editing=null;renderSection();});document.getElementById('serviceCancel').addEventListener('click',()=>{state.editing=null;renderSection();});
    const form=document.getElementById('serviceForm');bindTagInputs(form);const titleInput=form.elements.title,slugInput=form.elements.slug;
    titleInput.addEventListener('input',()=>{if(isNew&&!slugInput.dataset.touched)slugInput.value=slugify(titleInput.value);});slugInput.addEventListener('input',()=>{slugInput.dataset.touched='yes';slugInput.value=slugify(slugInput.value);});
    form.querySelectorAll('[name="metaTitle"],[name="metaDescription"]').forEach(input=>input.addEventListener('input',updateSeoPreview));
    form.addEventListener('submit',event=>saveServiceRecord(event,{old,isSub,isNew,parentSlug,slug}));
  }
  function dashboard(view){
    const blogs=state.content.articles||[],works=state.content.projects||[],services=serviceRecords();
    view.innerHTML=`<div class="admin-page-head"><div><span class="admin-eyebrow">Workspace overview</span><h1>Dashboard</h1><div class="admin-muted">Manage site content and search metadata in one place.</div></div><div class="admin-actions-cell"><button class="admin-btn primary" id="dashboardNewBlog">＋ New blog</button><button class="admin-btn" id="dashboardNewWork">＋ New work</button><button class="admin-btn" id="dashboardNewService">＋ New service</button></div></div><div class="admin-stats"><article class="admin-stat"><strong>${blogs.length}</strong><span>Total blog posts · ${blogs.filter(item=>item.status!=='draft').length} active</span></article><article class="admin-stat"><strong>${works.length}</strong><span>Total work entries · ${works.filter(item=>item.status!=='draft').length} active</span></article><article class="admin-stat"><strong>${services.length}</strong><span>Service pages · ${(state.content.services||[]).length} main services</span></article><article class="admin-stat"><strong>${blogs.filter(item=>item.status==='draft').length+works.filter(item=>item.status==='draft').length}</strong><span>Inactive content</span></article></div><section class="admin-panel"><div class="admin-panel-head"><h2>All content</h2><div class="admin-actions-cell"><button class="admin-btn small" data-section="blogs">Manage blogs</button><button class="admin-btn small" data-section="works">Manage works</button><button class="admin-btn small" data-section="services">Manage services</button></div></div>${recentTable([...blogs.map(item=>({...item,kind:'Blog'})),...works.map(item=>({...item,kind:'Work'})),...services].reverse())}</section><section class="admin-panel"><div class="admin-panel-head"><h2>Publishing workflow</h2></div><div class="admin-panel-body admin-muted">Active entries appear on the public site; inactive blogs and work remain hidden until activated.</div></section>`;
    document.getElementById('dashboardNewBlog').addEventListener('click',()=>openEditor('articles',null));
    document.getElementById('dashboardNewWork').addEventListener('click',()=>openEditor('projects',null));
    document.getElementById('dashboardNewService').addEventListener('click',()=>openServiceEditor(null,null));
    view.querySelectorAll('[data-dashboard-delete]').forEach(button=>button.addEventListener('click',()=>button.dataset.dashboardDelete==='services'?removeService(button.dataset.slug,button.dataset.parent):removeRecord(button.dataset.dashboardDelete,button.dataset.slug)));
    view.querySelectorAll('[data-dashboard-edit]').forEach(button=>button.addEventListener('click',()=>button.dataset.dashboardEdit==='services'?openServiceEditor(button.dataset.slug,button.dataset.parent):openEditor(button.dataset.dashboardEdit,button.dataset.slug)));
  }
  function recentTable(records){
    if(!records.length)return '<div class="admin-empty">No content has been created yet.</div>';
    return `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Content</th><th>Type</th><th>Status</th><th>Slug</th><th>Actions</th></tr></thead><tbody>${records.map(item=>{const key=item.kind==='Blog'?'articles':item.kind==='Work'?'projects':'services';const route=item.kind==='Blog'?`/blog/${item.slug}`:item.kind==='Work'?`/work/${item.slug}`:`/services/${item.parentSlug?`${item.parentSlug}/${item.slug}`:item.slug}`;return `<tr><td class="admin-record-title">${escapeHtml(item.title||item.client)}</td><td>${escapeHtml(item.kind)}</td><td><span class="admin-status ${item.status==='draft'?'draft':''}">${statusLabel(item.status)}</span></td><td>${escapeHtml(route)}</td><td><div class="admin-actions-cell"><button class="admin-btn small" data-dashboard-edit="${key}" data-parent="${escapeHtml(item.parentSlug||'')}" data-slug="${escapeHtml(item.slug)}">Edit</button><button class="admin-btn small danger" data-dashboard-delete="${key}" data-parent="${escapeHtml(item.parentSlug||'')}" data-slug="${escapeHtml(item.slug)}">Delete</button></div></td></tr>`;}).join('')}</tbody></table></div>`;
  }
  function listing(view, key){
    const isBlog = key === 'articles', records = (state.content[key] || []).filter(item => `${item.title} ${item.slug} ${item.category}`.toLowerCase().includes(state.search.toLowerCase()));
    view.innerHTML = `<div class="admin-page-head"><div><span class="admin-eyebrow">Content management</span><h1>${isBlog ? 'Blogs' : 'Works'}</h1><div class="admin-muted">Edit content, publication state, imagery, and page metadata.</div></div><div class="admin-actions-cell">${!isBlog?'<button class="admin-btn" id="adminWorkSeo">Work page SEO</button>':''}<button class="admin-btn primary" id="adminCreate">＋ New ${isBlog ? 'blog' : 'work'}</button></div></div><div class="admin-filterbar"><input class="admin-field admin-search" id="adminSearch" type="search" placeholder="Search by title, category, or slug…" value="${escapeHtml(state.search)}"></div><section class="admin-panel">${records.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Slug</th><th>Actions</th></tr></thead><tbody>${records.map((item,index) => `<tr><td class="admin-record-title">${escapeHtml(item.title || item.client)}</td><td>${escapeHtml(item.category || '—')}</td><td><span class="admin-status ${item.status === 'draft' ? 'draft' : ''}">${statusLabel(item.status)}</span></td><td>/${isBlog ? 'blog' : 'work'}/${escapeHtml(item.slug)}</td><td><div class="admin-actions-cell"><button class="admin-btn small" data-edit="${escapeHtml(item.slug)}">Edit</button><button class="admin-btn small danger" data-delete="${escapeHtml(item.slug)}">Delete</button></div></td></tr>`).join('')}</tbody></table></div>` : '<div class="admin-empty">No matching records. Create your first entry to get started.</div>'}</section>`;
    document.getElementById('adminCreate').addEventListener('click', () => openEditor(key, null));
    document.getElementById('adminWorkSeo')?.addEventListener('click', () => { state.editing={key:'work-seo',slug:null,isNew:false}; renderSection(); });
    document.getElementById('adminSearch').addEventListener('input', event => { state.search = event.target.value; listing(view, key); const input = document.getElementById('adminSearch'); input.focus(); input.setSelectionRange(input.value.length, input.value.length); });
    view.querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => openEditor(key, button.dataset.edit)));
    view.querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', () => removeRecord(key, button.dataset.delete)));
  }
  function newRecord(key){
    return key === 'articles'
      ? { slug:'', title:'', category:'', date:new Date().toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'}), excerpt:'', author:'Automora Tech Solutions', visual:'blog-visual-web', eyebrow:'', body:'<p>Write your article here.</p>', status:'draft', seo:{} }
      : { slug:'', title:'', client:'', url:'https://', category:'web', categoryLabel:'', image:'', alt:'', pattern:'patt-grid', tone:'bg-a', homeClass:'', stats:[], featured:false, status:'draft', seo:{} };
  }
  function openEditor(key, slug){ state.editing = { key, slug, isNew: !slug }; renderSection(); }
  const seoFields = [
    ['metaTitle','Meta title','text'],['metaTags','Meta tags / keywords','textarea'],['metaDescription','Meta description','textarea'],['metaRobots','Meta robots','text'],['canonicalPath','Canonical path','text'],
    ['ogTitle','Open Graph title','text'],['ogType','Open Graph type','text'],['ogSiteName','Open Graph site name','text'],['ogUrlPath','Open Graph URL path','text'],['ogDescription','Open Graph description','textarea'],['ogImage','Open Graph image URL','text'],['ogImageAlt','Open Graph image alt','text'],
    ['twitterCard','Twitter card','text'],['twitterTitle','Twitter title','text'],['twitterDescription','Twitter description','textarea'],['twitterImage','Twitter image URL','text'],['twitterImageAlt','Twitter image alt','text'],
    ['schemaType','Schema type','text'],['schemaName','Schema name / headline','text'],['schemaDescription','Schema description','textarea'],['schemaAuthor','Schema author','text'],['schemaPublisher','Schema publisher','text'],['schemaImage','Schema image URL','text'],['schemaJson','Additional schema JSON-LD','textarea']
  ];
  function field(name,label,value,type='text',span=''){
    if(name==='metaTags')return `<div class="admin-field ${span}"><label>${escapeHtml(label)}</label><div class="admin-tag-editor" data-tag-editor><div class="admin-tag-list"></div><input class="admin-tag-entry" type="text" autocomplete="off" placeholder="Type a tag and press Enter or comma"><input type="hidden" name="metaTags" value="${escapeHtml(value)}"></div><small class="admin-muted">Add each keyword as a removable tag.</small></div>`;
    const tag = type === 'textarea' ? `<textarea name="${name}" ${name === 'schemaJson' ? 'spellcheck="false"' : ''}>${escapeHtml(value)}</textarea>` : `<input name="${name}" type="${type}" value="${escapeHtml(value)}">`;
    return `<div class="admin-field ${span}"><label>${escapeHtml(label)}</label>${tag}</div>`;
  }
  function bindTagInputs(scope){
    scope.querySelectorAll('[data-tag-editor]').forEach(editor=>{
      const hidden=editor.querySelector('[name="metaTags"]'),entry=editor.querySelector('.admin-tag-entry'),list=editor.querySelector('.admin-tag-list');
      let tags=(hidden.value||'').split(/[,;\n]+/).map(tag=>tag.trim()).filter(Boolean);
      const draw=()=>{
        list.replaceChildren();
        tags.forEach((tag,index)=>{
          const chip=document.createElement('span');chip.className='admin-tag-chip';
          const label=document.createElement('span');label.textContent=tag;
          const remove=document.createElement('button');remove.type='button';remove.className='admin-tag-remove';remove.setAttribute('aria-label',`Remove ${tag}`);remove.textContent='×';
          remove.addEventListener('click',()=>{tags.splice(index,1);sync();});chip.append(label,remove);list.append(chip);
        });
        hidden.value=tags.join(', ');
      };
      const add=raw=>{
        const incoming=String(raw||'').split(/[,;\n]+/).map(tag=>tag.trim()).filter(Boolean);
        incoming.forEach(tag=>{if(!tags.some(current=>current.toLocaleLowerCase()===tag.toLocaleLowerCase()))tags.push(tag);});
        draw();
      };
      const sync=()=>{hidden.value=tags.join(', ');draw();};
      entry.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===','){event.preventDefault();add(entry.value);entry.value='';}
        else if(event.key==='Backspace'&&!entry.value&&tags.length){tags.pop();sync();}
      });
      entry.addEventListener('input',()=>{
        if(/[,;\n]/.test(entry.value)){const parts=entry.value.split(/[,;\n]+/);entry.value=parts.pop();add(parts.join(', '));}
      });
      entry.addEventListener('paste',event=>{
        const pasted=event.clipboardData?.getData('text')||'';
        if(/[,;\n]/.test(pasted)){event.preventDefault();add(pasted);entry.value='';}
      });
      entry.addEventListener('blur',()=>{if(entry.value.trim()){add(entry.value);entry.value='';}});
      draw();
    });
  }
  function seoEditor(seo={}){
    return `<section class="admin-panel"><div class="admin-panel-head"><h2>Search and social metadata</h2></div><div class="admin-seo-grid"><details open><summary>Search engine metadata</summary><div class="admin-seo-fields">${seoFields.slice(0,5).map(([key,label,type]) => field(key,label,seo[key]||'',type)).join('')}</div></details><details><summary>Open Graph / social sharing</summary><div class="admin-seo-fields">${seoFields.slice(5,12).map(([key,label,type]) => field(key,label,seo[key]||'',type)).join('')}</div></details><details><summary>Twitter / X card</summary><div class="admin-seo-fields">${seoFields.slice(12,17).map(([key,label,type]) => field(key,label,seo[key]||'',type)).join('')}</div></details><details><summary>Structured data (JSON-LD)</summary><div class="admin-seo-fields">${seoFields.slice(17).map(([key,label,type]) => field(key,label,seo[key]||'',type)).join('')}</div></details><div class="admin-preview"><strong id="seoPreviewTitle">${escapeHtml(seo.metaTitle||'Search result title preview')}</strong><span id="seoPreviewPath">https://www.automoratechsolutions.com/…</span><p id="seoPreviewDescription">${escapeHtml(seo.metaDescription||'Your meta description preview will appear here.')}</p></div></div></section>`;
  }
  function editor(view){
    const { key, slug, isNew } = state.editing, isBlog = key === 'articles';
    if(key==='work-seo'){workSeoEditor(view);return;}
    const old = !isNew ? state.content[key].find(item => item.slug === slug) : null;
    const record = JSON.parse(JSON.stringify(old || newRecord(key))); record.seo ||= {};
    view.innerHTML = `<div class="admin-page-head"><div><span class="admin-eyebrow">${isBlog ? 'Blog editor' : 'Work editor'}</span><h1>${isNew ? 'Create' : 'Edit'} ${isBlog ? 'blog post' : 'work entry'}</h1><div class="admin-muted">Content and SEO fields are saved together to the GitHub content catalog.</div></div><button class="admin-btn" id="adminBack">← Back to ${isBlog ? 'blogs' : 'works'}</button></div><form id="adminRecordForm"><div class="admin-editor-layout"><div class="admin-editor-main"><section class="admin-panel"><div class="admin-panel-head"><h2>${isBlog ? 'Blog details' : 'Project details'}</h2></div><div class="admin-form-grid three">${field('title',isBlog?'Blog title':'Project title',record.title||'','text')}${isBlog?`<div class="admin-field"><label>Category</label><input name="category" value="${escapeHtml(record.category||'')}" list="adminBlogCats"><datalist id="adminBlogCats"><option>Web Development</option><option>AI Automation</option><option>SEO & Digital Marketing</option><option>Business Technology</option></datalist></div>`:field('client','Client name',record.client||'','text')}${field('slug','URL slug',record.slug||'','text')}${isBlog?field('date','Publish date',record.date||'','text'):field('url','Live project URL',record.url||'','url')}${isBlog?field('excerpt','Short summary',record.excerpt||'','textarea','admin-span-3'):field('categoryLabel','Category / project label',record.categoryLabel||'','text')}${!isBlog?field('category','Category key',record.category||'web','text'):''}${isBlog?field('author','Author',record.author||'Automora Tech Solutions','text'):field('alt','Cover image alt text',record.alt||'','text')}${isBlog?field('eyebrow','Cover eyebrow',record.eyebrow||'','text'):''}</div></section>${isBlog?`<section class="admin-panel"><div class="admin-panel-head"><h2>Blog content</h2><span class="admin-muted">Basic formatting toolbar</span></div><div class="admin-panel-body"><div class="admin-rich-toolbar"><button type="button" data-command="bold" title="Bold"><b>B</b></button><button type="button" data-command="italic" title="Italic"><i>I</i></button><button type="button" data-command="formatBlock" data-value="h1" title="Main heading">H1</button><button type="button" data-command="formatBlock" data-value="h2" title="Heading">H2</button><button type="button" data-command="formatBlock" data-value="h3" title="Subheading">H3</button><button type="button" data-command="insertUnorderedList" title="List">☷</button><button type="button" data-command="createLink" title="Link">↗</button></div><div class="admin-field"><div contenteditable="true" class="admin-rich-content" id="adminRichContent" role="textbox" aria-label="Blog content" aria-multiline="true"></div><textarea name="body" id="adminBodyValue" hidden></textarea></div><small class="admin-muted">HTML content is supported. Use the toolbar for quick Markdown-style formatting.</small></div></section>`:`<section class="admin-panel"><div class="admin-panel-head"><h2>Card display</h2></div><div class="admin-form-grid">${field('image','Project preview image URL',record.image||'','text','admin-span-2')}${field('category','Category key',record.category||'web','text')}${field('tone','Visual tone',record.tone||'bg-a','text')}${field('pattern','Background pattern',record.pattern||'patt-grid','text')}${field('homeClass','Home card class',record.homeClass||'','text')}<div class="admin-field"><label>Featured on home page</label><select name="featured"><option value="false" ${record.featured?'':'selected'}>No</option><option value="true" ${record.featured?'selected':''}>Yes</option></select></div><div class="admin-field"><label>Card stats (one per line: value | label)</label><textarea name="stats">${escapeHtml((record.stats||[]).map(stat=>stat.join(' | ')).join('\n'))}</textarea></div></div></section>`}${seoEditor(record.seo)}</div><aside class="admin-editor-aside"><section class="admin-panel"><div class="admin-panel-head"><h2>Publishing</h2></div><div class="admin-panel-body"><div class="admin-field"><label>Status</label><select name="status"><option value="draft" ${record.status==='draft'?'selected':''}>Inactive</option><option value="published" ${record.status==='draft'?'':'selected'}>Active</option></select></div>${isBlog?'<small class="admin-muted">New blogs start as Inactive. Set status to Active when the post is ready.</small>':''}${isBlog?field('image','Cover image URL',record.image||'','text'):''}<div class="admin-field" style="margin-top:14px"><label>Cover image (${isBlog?'optional':'project preview'})</label><label class="admin-image-drop"><input type="file" id="adminImageFile" accept="image/jpeg,image/png,image/webp,image/avif"><span>＋<br>Choose JPG, PNG, WebP, AVIF<br><small>Max 3 MB</small></span></label><img class="admin-image-preview" id="adminImagePreview" src="${escapeHtml(record.image||'')}" alt="" style="${record.image?'':'display:none'}"></div></div></section><section class="admin-panel"><div class="admin-panel-head"><h2>Save changes</h2></div><div class="admin-panel-body" style="display:grid;gap:10px"><button class="admin-btn primary" id="adminSave" type="submit">Publish ${isBlog?'Blog':'Work'}</button><button class="admin-btn" type="button" id="adminCancel">Cancel</button><small class="admin-muted">Saving commits this content to GitHub. Vercel deploys the new version.</small></div></section></aside></div></form>`;
    document.getElementById('adminBack').addEventListener('click', () => { state.editing = null; renderSection(); });
    document.getElementById('adminCancel').addEventListener('click', () => { state.editing = null; renderSection(); });
    const form = document.getElementById('adminRecordForm');
    bindTagInputs(form);
    const slugInput = form.elements.slug, titleInput = form.elements.title;
    titleInput.addEventListener('input', () => { if (isNew && !slugInput.dataset.touched) slugInput.value = slugify(titleInput.value); });
    slugInput.addEventListener('input', () => { slugInput.dataset.touched = 'yes'; slugInput.value = slugify(slugInput.value); });
    form.querySelectorAll('[name="metaTitle"],[name="metaDescription"]').forEach(input => input.addEventListener('input', updateSeoPreview));
    form.querySelectorAll('[data-command]').forEach(button => button.addEventListener('click', () => richCommand(button)));
    const richContent=document.getElementById('adminRichContent');if(richContent){richContent.innerHTML=safeEditorMarkup(record.body||'');richContent.addEventListener('input',()=>document.getElementById('adminBodyValue').value=richContent.innerHTML);document.getElementById('adminBodyValue').value=richContent.innerHTML;}
    document.getElementById('adminImageFile').addEventListener('change', uploadImage);
    form.addEventListener('submit', event => saveRecord(event, key, old));
  }
  function workSeoEditor(view){
    const seo=state.content.workMeta?.seo||{};
    view.innerHTML=`<div class="admin-page-head"><div><span class="admin-eyebrow">Work landing page</span><h1>Work page SEO</h1><div class="admin-muted">These settings are applied to the public /work page.</div></div><button class="admin-btn" id="adminBack">← Back to works</button></div><form id="workSeoForm">${seoEditor(seo)}<div class="admin-actions-cell"><button class="admin-btn primary" type="submit">Publish Work SEO</button></div></form>`;
    document.getElementById('adminBack').addEventListener('click',()=>{state.editing=null;renderSection();});
    view.querySelectorAll('[name="metaTitle"],[name="metaDescription"]').forEach(input=>input.addEventListener('input',updateSeoPreview));
    bindTagInputs(view);
    document.getElementById('workSeoForm').addEventListener('submit',async event=>{
      event.preventDefault();const button=event.currentTarget.querySelector('button[type="submit"]');button.disabled=true;
      try{state.content.workMeta ||= {};state.content.workMeta.seo=collectSeo(event.currentTarget);await request('/api/admin/content',{method:'PUT',body:JSON.stringify(state.content)});state.content=await request('/api/admin/content');state.editing=null;renderSection();notify('Work page SEO saved to GitHub.');}
      catch(issue){notify(issue.message,true);button.disabled=false;}
    });
  }
  function updateSeoPreview(){
    const title=document.querySelector('[name="metaTitle"]')?.value, desc=document.querySelector('[name="metaDescription"]')?.value;
    const titleTarget=document.getElementById('seoPreviewTitle'), descTarget=document.getElementById('seoPreviewDescription');
    if(titleTarget)titleTarget.textContent=title||'Search result title preview'; if(descTarget)descTarget.textContent=desc||'Your meta description preview will appear here.';
  }
  function safeEditorMarkup(raw){
    const parsed=new DOMParser().parseFromString(String(raw),'text/html');
    parsed.querySelectorAll('script,style,iframe,object,embed,form,svg,math').forEach(node=>node.remove());
    parsed.body.querySelectorAll('*').forEach(node=>{
      [...node.attributes].forEach(attribute=>{
        const name=attribute.name.toLowerCase(),value=attribute.value.trim();
        if(name.startsWith('on')||(!['href','src','alt','title','class','target','rel','width','height'].includes(name))||(name==='href'||name==='src')&&/^(javascript|data):/i.test(value))node.removeAttribute(attribute.name);
      });
    });
    return parsed.body.innerHTML;
  }
  function richCommand(button){
    const editor=document.getElementById('adminRichContent');if(!editor)return;editor.focus();
    if(button.dataset.command==='createLink'){const url=prompt('Link URL','https://');if(!url)return;document.execCommand('createLink',false,url);}
    else if(button.dataset.command==='formatBlock')document.execCommand('formatBlock',false,button.dataset.value);
    else document.execCommand(button.dataset.command,false,null);
    document.getElementById('adminBodyValue').value=editor.innerHTML;
  }
  async function uploadImage(event){
    const file=event.target.files?.[0]; if(!file)return;
    if(file.size>3_000_000){notify('Please choose an image under 3 MB.',true);return;}
    const preview=document.getElementById('adminImagePreview'); preview.src=URL.createObjectURL(file);preview.style.display='block';
    notify('Uploading image to the project repository…');
    try{
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
      const result=await request('/api/admin/upload',{method:'POST',body:JSON.stringify({mime:file.type,data})});
      const imageField=document.querySelector('#adminRecordForm [name="image"]')||document.querySelector('#adminRecordForm [name="ogImage"]');if(imageField)imageField.value=result.path;
      notify('Image uploaded and committed to GitHub.');
    }catch(issue){notify(issue.message,true);}
  }
  function collectSeo(form){const seo={};for(const [key] of seoFields){const value=form.elements[key]?.value?.trim();if(value)seo[key]=value;}return seo;}
  async function saveRecord(event,key,old){
    event.preventDefault();if(state.busy)return;state.busy=true;
    const form=event.currentTarget,button=document.getElementById('adminSave');button.disabled=true;button.textContent='Saving to GitHub…';
    try{
      const values=new FormData(form),value=name=>String(values.get(name)||'').trim();
      const slug=slugify(value('slug'));
      if(!slug||!value('title'))throw new Error('Add a title and URL slug before saving.');
      const duplicate=state.content[key].some(item=>item.slug===slug&&item.slug!==old?.slug);if(duplicate)throw new Error('That slug is already used. Choose a different URL slug.');
      const seo=collectSeo(form);
      const record=old?{...old}:{...newRecord(key)};
      record.slug=slug;record.title=value('title');record.status=value('status')||'draft';record.seo=seo;
      if(key==='articles'){
        record.category=value('category');record.date=value('date');record.author=value('author');record.excerpt=value('excerpt');record.eyebrow=value('eyebrow');record.body=value('body');record.seoTitle=seo.metaTitle||record.title;record.seoDescription=seo.metaDescription||record.excerpt;record.image=value('image')||record.image||'';
        record.visual=record.visual||'blog-visual-web';
        const imageValue=form.elements.image?.value||'';if(imageValue)record.image=imageValue;
      }else{
        record.client=value('client');record.url=value('url');record.category=value('category');record.categoryLabel=value('categoryLabel');record.image=value('image');record.alt=value('alt');record.tone=value('tone')||'bg-a';record.pattern=value('pattern')||'patt-grid';record.homeClass=value('homeClass');record.featured=value('featured')==='true';record.stats=value('stats').split(/\r?\n/).map(line=>line.split('|').map(part=>part.trim())).filter(parts=>parts[0]);
      }
      const records=state.content[key];const index=old?records.findIndex(item=>item.slug===old.slug):-1;if(index>=0)records[index]=record;else records.push(record);
      await request('/api/admin/content',{method:'PUT',body:JSON.stringify(state.content)});
      state.editing=null;state.content=await request('/api/admin/content');renderSection();notify('Saved to GitHub. Vercel will deploy the update.');
    }catch(issue){notify(issue.message,true);button.disabled=false;button.textContent=`Publish ${key==='articles'?'Blog':'Work'}`;}
    finally{state.busy=false;}
  }
  async function saveServiceRecord(event,context){
    event.preventDefault();if(state.busy)return;state.busy=true;
    const form=event.currentTarget,button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Saving…';
    const snapshot=JSON.parse(JSON.stringify(state.content.services||[]));
    try{
      const values=new FormData(form),value=name=>String(values.get(name)||'').trim(),slug=slugify(value('slug')),title=value('title');
      if(!slug||!title)throw new Error('Add a title and URL slug before saving.');
      const targetParent=context.isSub?value('parentSlug'):'';
      if(context.isSub&&!state.content.services.some(group=>group.slug===targetParent))throw new Error('Choose a valid parent service.');
      const duplicate=serviceRecords().some(item=>item.slug===slug&&!(item.slug===context.slug&&item.parentSlug===(context.parentSlug||null)));
      if(duplicate)throw new Error('That slug is already used by a service. Choose a different URL slug.');
      const record=context.old?JSON.parse(JSON.stringify(context.old)):{slug:'',title:'',summary:'',overview:'',benefits:[],subservices:[],seo:{}};
      record.slug=slug;record.title=title;record.summary=value('summary');record.overview=value('overview');record.benefits=value('benefits').split(/\r?\n/).map(item=>item.trim()).filter(Boolean);record.seo=collectSeo(form);
      if(context.isSub){
        if(context.old){const prior=state.content.services.find(group=>group.slug===context.parentSlug);prior.subservices=(prior.subservices||[]).filter(item=>item.slug!==context.slug);}
        const destination=state.content.services.find(group=>group.slug===targetParent);destination.subservices||=[];destination.subservices.push(record);
      }else if(context.old){record.subservices=context.old.subservices||[];const index=state.content.services.findIndex(group=>group.slug===context.slug);state.content.services[index]=record;}
      else{record.subservices=[];state.content.services.push(record);}
      await request('/api/admin/content',{method:'PUT',body:JSON.stringify(state.content)});
      state.editing=null;state.content=await request('/api/admin/content');renderSection();notify('Service saved.');
    }catch(issue){state.content.services=snapshot;notify(issue.message,true);button.disabled=false;button.textContent=`Publish ${context.isSub?'Subservice':'Service'}`;}
    finally{state.busy=false;}
  }
  async function removeService(slug,parentSlug){
    if(!confirm(parentSlug?'Delete this subservice?':'Delete this service and all of its subservices?'))return;
    const previous=JSON.parse(JSON.stringify(state.content.services||[]));
    if(parentSlug){const group=state.content.services.find(item=>item.slug===parentSlug);if(group)group.subservices=(group.subservices||[]).filter(item=>item.slug!==slug);}
    else state.content.services=state.content.services.filter(item=>item.slug!==slug);
    try{await request('/api/admin/content',{method:'PUT',body:JSON.stringify(state.content)});state.content=await request('/api/admin/content');renderSection();notify('Service deleted.');}
    catch(issue){state.content.services=previous;notify(issue.message,true);}
  }
  async function removeRecord(key,slug){
    if(!confirm('Delete this content record? This change will be committed to GitHub.'))return;
    const previous=state.content[key];state.content[key]=previous.filter(item=>item.slug!==slug);
    try{await request('/api/admin/content',{method:'PUT',body:JSON.stringify(state.content)});state.content=await request('/api/admin/content');renderSection();notify('Content deleted from GitHub.');}
    catch(issue){state.content[key]=previous;notify(issue.message,true);}
  }

  document.body.classList.add('admin-mode');
  loadWorkspace();
})();
