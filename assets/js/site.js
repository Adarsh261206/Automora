/* ── THEME TOGGLE ── */
function toggleTheme(){
  const html=document.documentElement;
  const current=html.getAttribute('data-theme');
  const next=current==='light'?'dark':'light';
  if(next==='dark'){html.removeAttribute('data-theme');}
  else{html.setAttribute('data-theme','light');}
  localStorage.setItem('automora-theme',next);
}
// Restore saved theme
(function(){
  const saved=localStorage.getItem('automora-theme');
  if(saved==='light')document.documentElement.setAttribute('data-theme','light');
})();

/* ── CURSOR ── */
const dot=document.getElementById('c-dot'),ring=document.getElementById('c-ring');
let mx=window.innerWidth/2,my=window.innerHeight/2,rx=mx,ry=my;
document.addEventListener('mousemove',e=>{mx=e.clientX;my=e.clientY;dot.style.left=mx+'px';dot.style.top=my+'px';});
(function raf(){rx+=(mx-rx)*.12;ry+=(my-ry)*.12;ring.style.left=rx+'px';ring.style.top=ry+'px';requestAnimationFrame(raf);})();

/* ── CURSOR HOVER ── */
function bindHover(){
  document.querySelectorAll('a,button,.bc,.team-card,.pkg-card,.num-cell,.svc-card,.phi-card,.testi-card,.pstep').forEach(el=>{
    el.addEventListener('mouseenter',()=>document.body.classList.add('hover-active'));
    el.addEventListener('mouseleave',()=>document.body.classList.remove('hover-active'));
  });
}

/* ── MOBILE MENU ── */
function toggleMob(){
  const menu=document.getElementById('mobMenu');
  if(menu.classList.contains('open'))closeMob();
  else{
    document.getElementById('hamBtn').classList.add('open');
    menu.classList.add('open');
  }
}
function closeMob(){
  document.getElementById('hamBtn').classList.remove('open');
  document.getElementById('mobMenu').classList.remove('open');
  const servicePanel=document.getElementById('mobServiceLinks');
  const serviceToggle=document.getElementById('mobServicesToggle');
  if(servicePanel)servicePanel.classList.remove('open');
  if(serviceToggle)serviceToggle.setAttribute('aria-expanded','false');
}

/* ── SERVICES MEGA MENU ── */
const serviceCatalog=window.AutomoraServiceCatalog||[];
const contentCatalog=window.AutomoraContentCatalog||{projects:[],articles:[]};
const blogArticles=contentCatalog.articles||[];
const servicesNavTrigger=document.getElementById('servicesNavTrigger');
const servicesMenuLayer=document.getElementById('servicesMenuLayer');
const servicesMenuPanel=document.getElementById('servicesMenu');
const serviceDetailContent=document.getElementById('serviceDetailContent');
const defaultDocumentTitle=document.title;
const metaDescription=document.querySelector('meta[name="description"]');
const defaultMetaDescription=metaDescription.content;
const canonicalLink=document.querySelector('link[rel="canonical"]');
const defaultCanonicalUrl=canonicalLink.href;
const ogTitleMeta=document.querySelector('meta[property="og:title"]');
const defaultOgTitle=ogTitleMeta.content;
const ogDescriptionMeta=document.querySelector('meta[property="og:description"]');
const defaultOgDescription=ogDescriptionMeta.content;
const ogUrlMeta=document.querySelector('meta[property="og:url"]');
const defaultOgUrl=ogUrlMeta.content;
const twitterTitleMeta=document.querySelector('meta[name="twitter:title"]');
const defaultTwitterTitle=twitterTitleMeta.content;
const twitterDescriptionMeta=document.querySelector('meta[name="twitter:description"]');
const defaultTwitterDescription=twitterDescriptionMeta.content;
const twitterUrlMeta=document.querySelector('meta[name="twitter:url"]');
const defaultTwitterUrl=twitterUrlMeta.content;
const pagePaths={home:'/',services:'/services',work:'/work',about:'/about',contact:'/contact',blog:'/blog',careers:'/careers'};
const pageMetadata={
  home:{title:defaultDocumentTitle,description:defaultMetaDescription},
  services:{title:'Our Integrated Digital Solutions & Intelligent Technologies | Automora Tech Solutions',description:'Explore custom software, website development, AI automation, SEO, and digital marketing services from Automora Tech Solutions.'},
  work:{title:'Our Work | Automora Tech Solutions',description:'Explore selected websites and digital projects designed and developed by Automora Tech Solutions.'},
  about:{title:'About Automora Tech Solutions',description:'Meet the team behind Automora Tech Solutions and learn how we help businesses build better digital experiences.'},
  contact:{title:'Contact Automora Tech Solutions',description:'Tell Automora Tech Solutions about your project and get in touch with our team.'},
  blog:{title:'Insights & Guides | Automora Tech Solutions',description:'Read practical guides on websites, AI automation, and digital growth for ambitious businesses.'},
  careers:{title:'Careers | Automora Tech Solutions',description:'Explore opportunities to work with Automora Tech Solutions.'}
};
let activeServiceSlug=null;
let serviceReturnPage='services';
function serviceBySlug(slug){
  for(const group of serviceCatalog){
    if(group.slug===slug)return {group,item:group,isGroup:true};
    const item=group.subservices.find(sub=>sub.slug===slug);
    if(item)return {group,item,isGroup:false};
  }
  return null;
}
function escapeServiceHtml(value){
  return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
}
function projectCardMarkup(project,index,section){
  const variant=section==='home'?(project.homeClass||''):(project.workClass||'');
  const delay=index%3===1?' d1':index%3===2?' d2':'';
  const stats=(project.stats||[]).map(([number,label])=>`<div class="bc-stat"><div class="bcs-n">${escapeServiceHtml(number)}</div><div class="bcs-l">${escapeServiceHtml(label)}</div></div>`).join('');
  return `<a href="${escapeServiceHtml(project.url)}" target="_blank" rel="noopener noreferrer" class="bc ${variant} ${escapeServiceHtml(project.tone||'')} rv${delay}" data-cat="${escapeServiceHtml(project.category||'web')}" aria-label="Visit ${escapeServiceHtml(project.title)} live website"><img src="${escapeServiceHtml(project.image)}" alt="${escapeServiceHtml(project.alt||project.title)}" loading="lazy" decoding="async"><div class="bcv"><div class="bc-pattern ${escapeServiceHtml(project.pattern||'patt-grid')}"></div></div><div class="bc-stats">${stats}</div><div class="bc-info"><div class="bc-cat">${escapeServiceHtml(project.categoryLabel||'Selected project')}</div><div class="bc-title">${escapeServiceHtml(project.title)}</div></div><div class="bc-arrow">↗</div></a>`;
}
function blogVisualMarkup(article){
  if(article.visual==='blog-visual-web')return `<div class="blog-browser"><div class="blog-browser-bar"><i></i><i></i><i></i><span>your-business.com</span></div><div class="blog-browser-body"><span class="blog-browser-kicker">Built to convert</span><strong>Make every visit count.</strong><span class="blog-browser-cta">Explore the guide ↗</span></div></div>`;
  if(article.visual==='blog-visual-ai')return `<div class="blog-ai-orbit"><div class="blog-ai-core">AI</div><span class="blog-ai-node node-one">CAPTURE</span><span class="blog-ai-node node-two">ROUTE</span><span class="blog-ai-node node-three">RESPOND</span></div>`;
  return `<div class="blog-map-grid"></div><span class="blog-map-pin">✦</span>`;
}
function renderBlogCards(){
  const grid=document.getElementById('blogGrid');
  if(!grid)return;
  grid.innerHTML=blogArticles.filter(article=>article.status!=='draft').map(article=>`<a class="blog-card" href="${blogArticlePath(article)}" onclick="openBlogArticle('${article.slug}',event)"><div class="blog-card-visual ${escapeServiceHtml(article.visual)}"><div class="blog-visual-top"><span>${escapeServiceHtml(article.eyebrow||article.category)}</span><span>↗</span></div>${blogVisualMarkup(article)}<span class="blog-date">${escapeServiceHtml(article.date)}</span></div><div class="blog-card-body"><span class="blog-category">${escapeServiceHtml(article.category)}</span><h3>${escapeServiceHtml(article.title)}</h3><p>${escapeServiceHtml(article.excerpt)}</p><span class="blog-read">Read Article <span>→</span></span></div></a>`).join('');
}
function renderContentSections(){
  document.querySelectorAll('[data-project-grid]').forEach(grid=>{
    const section=grid.dataset.projectGrid;
    const projects=contentCatalog.projects.filter(project=>section==='home'?project.featured!==false:project.status!=='draft');
    grid.innerHTML=projects.map((project,index)=>projectCardMarkup(project,index,section)).join('');
  });
  renderBlogCards();
}
function servicePath(match){
  return `/services/${match.group.slug}${match.isGroup?'':`/${match.item.slug}`}`;
}
function serviceLink(slug,title,className=''){
  const match=serviceBySlug(slug);
  return `<a class="${className}" href="${match?servicePath(match):'/services'}" onclick="openServicePage('${slug}',event)">${escapeServiceHtml(title)}</a>`;
}
function setServiceMetadata(slug,match){
  document.title=`${match.item.title} | Automora Tech Solutions`;
  metaDescription.content=match.item.summary;
  const pageUrl=new URL(servicePath(match),defaultCanonicalUrl);
  canonicalLink.href=pageUrl.origin+pageUrl.pathname+pageUrl.search;
  ogTitleMeta.content=document.title;
  ogDescriptionMeta.content=match.item.summary;
  ogUrlMeta.content=canonicalLink.href;
  twitterTitleMeta.content=document.title;
  twitterDescriptionMeta.content=match.item.summary;
  twitterUrlMeta.content=canonicalLink.href;
}
function blogArticlePath(article){return `/blog/${article.slug}`;}
function setBlogArticleMetadata(article){
  const canonical=new URL(blogArticlePath(article),defaultCanonicalUrl).href;
  document.title=article.seoTitle||`${article.title} | Automora Tech Solutions`;
  metaDescription.content=article.seoDescription||article.excerpt;
  canonicalLink.href=canonical;
  ogTitleMeta.content=document.title;ogDescriptionMeta.content=metaDescription.content;ogUrlMeta.content=canonical;
  twitterTitleMeta.content=document.title;twitterDescriptionMeta.content=metaDescription.content;twitterUrlMeta.content=canonical;
}
function setPageMetadata(page){
  const metadata=pageMetadata[page]||pageMetadata.home;
  const canonical=new URL(pagePaths[page]||'/',defaultCanonicalUrl).href;
  document.title=metadata.title;
  metaDescription.content=metadata.description;
  canonicalLink.href=canonical;
  ogTitleMeta.content=page==='home'?defaultOgTitle:metadata.title;
  ogDescriptionMeta.content=page==='home'?defaultOgDescription:metadata.description;
  ogUrlMeta.content=canonical;
  twitterTitleMeta.content=page==='home'?defaultTwitterTitle:metadata.title;
  twitterDescriptionMeta.content=page==='home'?defaultTwitterDescription:metadata.description;
  twitterUrlMeta.content=page==='home'?defaultTwitterUrl:canonical;
}
function renderServicesMenu(){
  document.getElementById('servicesMenuGrid').innerHTML=serviceCatalog.map(group=>
    `<article class="services-menu-card"><h3>${serviceLink(group.slug,group.title,'services-menu-group-link')}</h3><ul>${group.subservices.map(item=>`<li>${serviceLink(item.slug,item.title,'services-menu-item-link')}</li>`).join('')}</ul></article>`
  ).join('');
}
function renderMobileServiceMenu(){
  document.getElementById('mobServiceLinks').innerHTML=`<button class="mob-service-all" type="button" onclick="openAllServices()">View All Services ↗</button>${serviceCatalog.map(group=>`<section class="mob-service-group"><h3>${serviceLink(group.slug,group.title,'mob-service-main-link')}</h3><div>${group.subservices.map(item=>serviceLink(item.slug,item.title,'mob-service-item-link')).join('')}</div></section>`).join('')}`;
}
function toggleMobileServices(){
  const panel=document.getElementById('mobServiceLinks');
  const toggle=document.getElementById('mobServicesToggle');
  const isOpen=panel.classList.toggle('open');
  toggle.setAttribute('aria-expanded',String(isOpen));
}
function renderServiceDetail(slug){
  const match=serviceBySlug(slug);
  if(!match)return false;
  const {group,item,isGroup}=match;
  const title=item.title;
  const points=item.benefits;
  const intro=item.overview;
  const related=isGroup
    ? group.subservices.map(sub=>({slug:sub.slug,title:sub.title,summary:sub.summary}))
    : [{slug:group.slug,title:group.title,summary:group.summary},...group.subservices.filter(sub=>sub.slug!==slug).map(sub=>({slug:sub.slug,title:sub.title,summary:sub.summary}))];
  const breadcrumb=isGroup
    ? `<a href="/services" onclick="go('services',document.getElementById('servicesNavTrigger'),event)">All Services</a><span>/</span><span>${escapeServiceHtml(title)}</span>`
    : `<a href="/services" onclick="go('services',document.getElementById('servicesNavTrigger'),event)">All Services</a><span>/</span>${serviceLink(group.slug,group.title,'')}<span>/</span><span>${escapeServiceHtml(title)}</span>`;
  serviceDetailContent.innerHTML=`
    <section class="service-detail-hero">
      <div class="service-detail-hero-grid"></div><div class="service-detail-hero-glow"></div>
      <div class="service-detail-wrap service-detail-breadcrumb">${breadcrumb}</div>
      <div class="service-detail-wrap service-detail-hero-content">
        <div class="service-detail-copy">
          <div class="service-detail-kicker"><span></span>${isGroup?'Integrated service':'Specialist service'} <b>/</b> ${escapeServiceHtml(group.title)}</div>
          <h1>${escapeServiceHtml(title)}</h1>
          <p>${escapeServiceHtml(item.summary)}</p>
          <div class="service-detail-actions"><button class="btn-v" onclick="go('contact',null)">Discuss Your Project ↗</button><button class="btn-o" onclick="go('services',document.getElementById('servicesNavTrigger'))">Explore All Services</button></div>
        </div>
        <aside class="service-detail-hero-card"><span class="service-detail-card-index">AUTOMORA / ${isGroup?'01':'02'}</span><div class="service-detail-card-mark">✳</div><h2>Technology with a clear purpose.</h2><p>Thoughtful planning, useful design, and dependable delivery—shaped around your business.</p></aside>
      </div>
    </section>
    <section class="service-detail-overview service-detail-wrap">
      <div class="service-detail-overview-copy"><span class="service-detail-section-kicker">The approach</span><h2>Built around the way your business works.</h2><p>${escapeServiceHtml(intro)}</p></div>
      <div class="service-detail-outcomes"><span class="service-detail-section-kicker">What you can expect</span>${points.map((point,index)=>`<div class="service-detail-outcome"><span>0${index+1}</span><p>${escapeServiceHtml(point)}</p><b>↗</b></div>`).join('')}</div>
    </section>
    <section class="service-detail-related">
      <div class="service-detail-wrap">
        <div class="service-detail-related-heading"><div><span class="service-detail-section-kicker">${isGroup?'Explore the service':'Related services'}</span><h2>${isGroup?'Ways we can help':`More in ${escapeServiceHtml(group.title)}`}</h2></div><span>${String(related.length).padStart(2,'0')} SERVICES</span></div>
        <div class="service-detail-related-grid">${related.map((service,index)=>`<a class="service-detail-related-card" href="${servicePath(serviceBySlug(service.slug))}" onclick="openServicePage('${service.slug}',event)"><span class="service-detail-related-num">${String(index+1).padStart(2,'0')}</span><h3>${escapeServiceHtml(service.title)}</h3><p>${escapeServiceHtml(service.summary)}</p><span class="service-detail-related-arrow">↗</span></a>`).join('')}</div>
      </div>
    </section>
    <section class="service-detail-cta service-detail-wrap"><div><span class="service-detail-section-kicker">A better way forward</span><h2>Let’s make this work for your business.</h2><p>Tell us what you want to improve. We’ll help you map out a practical next step.</p></div><button class="btn-v" onclick="go('contact',null)">Start a Conversation ↗</button></section>`;
  return true;
}
function openServicePage(slug,event,updateHistory=true){
  if(event){event.preventDefault();event.stopPropagation();}
  const match=serviceBySlug(slug);
  if(!match)return;
  const currentPage=document.querySelector('.page.on');
  if(currentPage&&currentPage.id!=='page-service-detail')serviceReturnPage=currentPage.id.replace('page-','');
  activeServiceSlug=slug;
  renderServiceDetail(slug);
  if(updateHistory&&window.location.protocol!=='file:'){const path=servicePath(match);if(window.location.pathname!==path)window.history.pushState({serviceSlug:slug},'',path);}
  setServiceMetadata(slug,match);
  go('service-detail',servicesNavTrigger,false);
}
function restoreServiceRoute(){
  const legacySlug=new URLSearchParams(window.location.search).get('service');
  if(legacySlug&&serviceBySlug(legacySlug)){
    const match=serviceBySlug(legacySlug),path=servicePath(match);
    if(window.location.protocol!=='file:')window.history.replaceState({serviceSlug:legacySlug},'',path);
    openServicePage(legacySlug,null,false);
    return;
  }
  const path=window.location.pathname.replace(/\/+$/,'')||'/';
  if(path==='/'&&window.location.hash){
    const legacyPage=window.location.hash.slice(1);
    if(pagePaths[legacyPage]){
      const cleanPath=pagePaths[legacyPage];
      if(window.location.protocol!=='file:')window.history.replaceState({page:legacyPage},'',cleanPath);
      go(legacyPage,getPageNavButton(legacyPage),false);
      return;
    }
  }
  const parts=path.split('/').filter(Boolean);
  if(parts[0]==='blog'&&parts.length===2){
    const article=blogArticles.find(item=>item.slug===parts[1]&&item.status!=='draft');
    if(article){openBlogArticle(article.slug,null,false);return;}
  }
  if(parts[0]==='services'&&parts.length===2){
    const match=serviceBySlug(parts[1]);
    if(match&&match.isGroup){openServicePage(parts[1],null,false);return;}
  }
  if(parts[0]==='services'&&parts.length===3){
    const match=serviceBySlug(parts[2]);
    if(match&&!match.isGroup&&match.group.slug===parts[1]){openServicePage(parts[2],null,false);return;}
  }
  const page=Object.keys(pagePaths).find(key=>pagePaths[key]===path)||'home';
  if(path==='/index.html'&&window.location.protocol!=='file:')window.history.replaceState({page:'home'},'','/');
  if(document.getElementById('page-'+page)&&!document.getElementById('page-'+page).classList.contains('on'))go(page,getPageNavButton(page),false);
  else if(document.getElementById('page-'+page))setPageMetadata(page);
}

function getPageNavButton(page){
  if(page==='services')return servicesNavTrigger;
  if(page==='blog')return document.getElementById('blogNavTrigger');
  return document.querySelector(`.nav-pills .np[onclick^="go('${page}'"]`);
}
renderServicesMenu();
renderMobileServiceMenu();
renderContentSections();

let servicesMenuCloseTimer;
function openServicesMenu(){
  clearTimeout(servicesMenuCloseTimer);
  const layer=document.getElementById('servicesMenuLayer');
  if(layer.classList.contains('open'))return;
  closeMob();
  layer.classList.add('open');
  layer.setAttribute('aria-hidden','false');
  document.getElementById('servicesNavTrigger').setAttribute('aria-expanded','true');
}
function toggleServicesMenu(event){
  if(event)event.stopPropagation();
  const layer=document.getElementById('servicesMenuLayer');
  if(layer.classList.contains('open'))closeServicesMenu();
  else openServicesMenu();
}
function scheduleServicesMenuClose(){
  clearTimeout(servicesMenuCloseTimer);
  servicesMenuCloseTimer=setTimeout(()=>closeServicesMenu(),450);
}
function closeServicesMenu(restoreFocus=false){
  clearTimeout(servicesMenuCloseTimer);
  const layer=document.getElementById('servicesMenuLayer');
  if(!layer)return;
  layer.classList.remove('open');
  layer.setAttribute('aria-hidden','true');
  const trigger=document.getElementById('servicesNavTrigger');
  trigger.setAttribute('aria-expanded','false');
  if(restoreFocus)trigger.focus();
}
servicesNavTrigger.addEventListener('pointerenter',openServicesMenu);
servicesNavTrigger.addEventListener('pointerleave',scheduleServicesMenuClose);
servicesMenuLayer.addEventListener('pointerleave',scheduleServicesMenuClose);
servicesMenuPanel.addEventListener('pointerenter',()=>clearTimeout(servicesMenuCloseTimer));
servicesMenuPanel.addEventListener('pointerleave',scheduleServicesMenuClose);
function openAllServices(){
  closeServicesMenu();
  go('services',document.getElementById('servicesNavTrigger'));
}

/* ── BLOG ARTICLE ROUTES ── */
function openBlogArticle(slug,event,updateHistory=true){
  if(event){event.preventDefault();event.stopPropagation();}
  const article=blogArticles.find(item=>item.slug===slug&&item.status!=='draft');
  if(!article)return;
  closeServicesMenu();
  const detail=document.getElementById('blogArticlePage');
  const visual=`<div class="blog-post-cover blog-card-visual ${escapeServiceHtml(article.visual)}"><div class="blog-visual-top"><span>${escapeServiceHtml(article.eyebrow||article.category)}</span><span>↗</span></div>${blogVisualMarkup(article)}</div>`;
  detail.innerHTML=`<div class="blog-post-top"><a href="/blog" onclick="go('blog',document.getElementById('blogNavTrigger'),event)">← All articles</a><span>INSIGHTS / AUTOMORA</span></div><header class="blog-post-header"><span class="blog-category">${escapeServiceHtml(article.category)}</span><time class="blog-article-date">${escapeServiceHtml(article.date)}</time><h1>${escapeServiceHtml(article.title)}</h1><p>${escapeServiceHtml(article.excerpt)}</p></header>${visual}<div class="blog-post-copy">${article.body}</div><div class="blog-post-footer"><a href="/blog" onclick="go('blog',document.getElementById('blogNavTrigger'),event)">← Back to all articles</a></div>`;
  if(updateHistory&&window.location.protocol!=='file:'){
    const path=blogArticlePath(article);
    if(window.location.pathname!==path)window.history.pushState({blogSlug:article.slug},'',path);
  }
  setBlogArticleMetadata(article);
  go('blog-article',document.getElementById('blogNavTrigger'),false);
}

/* ── PAGE NAV ── */
const ft=document.getElementById('ft');
function go(id,btn,updateHistory=true){
  if(updateHistory&&typeof updateHistory==='object'&&typeof updateHistory.preventDefault==='function'){
    updateHistory.preventDefault();
    updateHistory=true;
  }
  closeServicesMenu();
  if(id==='blog-article'){activeServiceSlug=null;}
  else if(id!=='service-detail'){
    if(updateHistory&&window.location.protocol!=='file:'){const nextPath=pagePaths[id]||'/';if(window.location.pathname!==nextPath||window.location.search)window.history.pushState({page:id},'',nextPath);}
    activeServiceSlug=null;
    setPageMetadata(id);
  }
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('on'));
  document.getElementById('page-'+id).classList.add('on');
  document.querySelectorAll('.np').forEach(b=>b.classList.remove('on'));
  if(btn)btn.classList.add('on');
  document.getElementById('page-'+id).appendChild(ft);
  window.scrollTo({top:0,behavior:'smooth'});
  setTimeout(doReveal,80);
  setTimeout(bindHover,150);
  setTimeout(initCounters,200);
  closeMob();
}
document.getElementById('page-home').appendChild(ft);
window.addEventListener('popstate',restoreServiceRoute);
restoreServiceRoute();


/* ── REVEAL ── */
function doReveal(){
  const obs=new IntersectionObserver(es=>{
    es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('show');obs.unobserve(e.target);}});
  },{threshold:.06});
  document.querySelectorAll('.page.on .rv:not(.show)').forEach(el=>obs.observe(el));
}
doReveal();
bindHover();

/* ── ANIMATED COUNTER ── */
function animateCounter(el){
  const target=parseFloat(el.dataset.target);
  const isDecimal=el.dataset.target.includes('.');
  const suffix=el.dataset.suffix||'';
  const duration=1800;
  const start=performance.now();
  function update(now){
    const p=Math.min((now-start)/duration,1);
    const ease=1-Math.pow(1-p,4);
    let val=ease*target;
    if(isDecimal){
      val=val.toFixed(2);
      if(parseFloat(val) > target) val=target.toFixed(2);
    } else {
      val=Math.round(val);
    }
    el.textContent=val+suffix;
    if(p<1)requestAnimationFrame(update);
    else el.textContent=(isDecimal?target.toFixed(2):target)+suffix;
  }
  requestAnimationFrame(update);
}
function initCounters(){
  const obs=new IntersectionObserver(es=>{
    es.forEach(e=>{
      if(e.isIntersecting){
        e.target.querySelectorAll('.count').forEach(c=>{if(!c.dataset.done){c.dataset.done=1;animateCounter(c);}});
        obs.unobserve(e.target);
      }
    });
  },{threshold:.2});
  document.querySelectorAll('.page.on .num-cell,.page.on .hero-stat-panel').forEach(el=>obs.observe(el));
}
initCounters();

/* ── ACCORDION (services) ── */
function toggleSvc(id){
  const el=document.getElementById(id),wasOpen=el.classList.contains('open');
  el.parentElement.querySelectorAll('.svc-item').forEach(i=>i.classList.remove('open'));
  if(!wasOpen)el.classList.add('open');
}

/* ── FAQ ACCORDION ── */
function toggleFaq(id){
  const el=document.getElementById(id),wasOpen=el.classList.contains('open');
  document.querySelectorAll('.faq-item').forEach(i=>i.classList.remove('open'));
  if(!wasOpen)el.classList.add('open');
}

/* ── WORK FILTER ── */
function wfilt(btn,cat){
  document.querySelectorAll('.wfb').forEach(b=>b.classList.remove('on'));
  btn.classList.add('on');
  document.querySelectorAll('#pg .bc').forEach(c=>{
    c.style.display=(cat==='all'||c.dataset.cat===cat)?'':'none';
  });
}

/* ── LIVE PREVIEW MODAL (Combo A+B) ── */
function openPreview(url){
  const modal=document.getElementById('previewModal');
  const frame=document.getElementById('previewFrame');
  const fallback=document.getElementById('previewFallback');
  const loader=document.getElementById('previewLoader');
  const urlEl=document.getElementById('previewUrl');
  const open=document.getElementById('previewOpen');
  const blockedSites=['uvacasgifting.com','mistycascades.com']; // X-Frame DENY/SAMEORIGIN
  const isBlocked=blockedSites.some(d=>url.includes(d));
  urlEl.textContent=url;
  open.href=url;
  modal.classList.add('show');
  modal.style.display='flex';
  document.body.style.overflow='hidden';
  // Always show screenshot first – avoids "refused to connect" flash
  fallback.src='https://s.wordpress.com/mshots/v1/'+encodeURIComponent(url)+'?w=1280';
  fallback.style.display='block';
  frame.style.display='none';
  loader.style.display='none';
  if(isBlocked){
    // known blocked – keep screenshot, don't try iframe
    return;
  }
  // For non-blocked sites, try live iframe in background
  loader.style.display='flex';
  loader.textContent='Loading live preview…';
  frame.style.display='block';
  fallback.style.display='none';
  frame.src=url;
  let timedOut=false;
  const to=setTimeout(()=>{
    if(loader.style.display!=='none'){
      timedOut=true;
      frame.style.display='none';
      fallback.style.display='block';
      loader.style.display='none';
    }
  },4000);
  frame.onload=()=>{
    if(timedOut) return;
    clearTimeout(to);
    loader.style.display='none';
    // if iframe shows "refused" chrome page, it still fires onload – check via try
    try{
      const doc=frame.contentDocument||frame.contentWindow.document;
      if(doc&&doc.body&&doc.body.innerHTML.includes('refused')){
        throw new Error('blocked');
      }
    }catch(e){
      frame.style.display='none';
      fallback.style.display='block';
    }
  };
  frame.onerror=()=>{
    clearTimeout(to);
    frame.style.display='none';
    fallback.style.display='block';
    loader.style.display='none';
  };
}
function closePreview(){
  const modal=document.getElementById('previewModal');
  const frame=document.getElementById('previewFrame');
  modal.classList.remove('show');
  modal.style.display='none';
  frame.src='';
  document.body.style.overflow='';
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closePreview();const menuOpen=document.getElementById('servicesMenuLayer').classList.contains('open');closeServicesMenu(menuOpen);}});

/* ── FORM ── */
function fsubmit(e){
  e.preventDefault();
  document.getElementById('fok').style.display='block';
  e.target.reset();
}

/* ── HERO PARALLAX ── */
document.addEventListener('mousemove',e=>{
  const blob=document.querySelector('.hero-blob');
  const blob2=document.querySelector('.hero-blob2');
  if(!blob)return;
  const xp=(e.clientX/window.innerWidth-.5)*24;
  const yp=(e.clientY/window.innerHeight-.5)*16;
  blob.style.transform=`translate(${xp}px,${yp}px)`;
  if(blob2)blob2.style.transform=`translate(${-xp*.6}px,${-yp*.6}px)`;
});
