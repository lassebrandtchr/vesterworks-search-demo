// VesterWorks Search dashboard. Ren JavaScript, ingen framework. Hash-routing (#/side).
// Data: window.__KILDE_STATE__ (statisk preview) eller /api/state (lokal server).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('da-DK');
const num = (n, d = 0) => (n == null || Number.isNaN(n) ? '–' : new Intl.NumberFormat('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n));
const kr = (n, d = 0) => (n == null ? 'ukendt' : `${num(n, d)} kr`);
const dateDa = (iso) => (iso ? new Date(iso + (iso.length === 10 ? 'T12:00:00Z' : '')).toLocaleDateString('da-DK', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

const PROV = { set: ['set', 'Set'], udledt: ['udledt', 'Udledt'], ukendt: ['ukendt', 'Ukendt'], eks: ['eks', 'Eksempel'] };
const prov = (p, title) => {
  const key = String(p || 'ukendt').toLowerCase().startsWith('eks') ? 'eks' : String(p || 'ukendt').toLowerCase();
  const [cls, label] = PROV[key] || PROV.ukendt;
  const tips = { set: 'Står direkte i kilden', udledt: 'Vores slutning ud fra data', ukendt: 'Kilden er ikke kendt eller ikke forbundet', eks: 'EKSEMPELDATA: opfundet til preview' };
  return `<span class="prov ${cls}" title="${esc(title || tips[key] || '')}">${label}</span>`;
};
const EKS = prov('eks');

let S = null;
const MODE = () => S?.meta?.mode || 'static';

const NAV = [
  { group: null, items: [['overblik', 'Overblik'], ['undtagelser', 'Undtagelser']] },
  { group: 'Indhold', items: [['planlaegger', 'Planlægger'], ['artikler', 'Artikler'], ['billeder', 'Billeder & brand']] },
  { group: 'Målinger', items: [['udvikling', 'Udvikling'], ['trafik', 'Trafik'], ['soegeord', 'Søgeord'], ['ai-synlighed', 'AI-synlighed'], ['site-health', 'Site health']] },
  { group: 'Vækst', items: [['raadgiver', 'Vækst-rådgiver'], ['social', 'Social & lokal'], ['backlinks', 'Backlinks']] },
  { group: 'Opsætning', items: [['admin', 'Kunder (admin)'], ['ny-kunde', 'Ny kunde'], ['forbindelser', 'Forbindelser'], ['abonnement', 'Abonnement & forbrug'], ['indstillinger', 'Indstillinger'], ['kom-i-gang', 'Kom i gang']] },
];

function counts() {
  const fails = (S.health.fixture.findings.length || 0) + (S.health.real.length || 0);
  return { admin: admData()?.customers?.length ?? null, planlaegger: S.plan.items.length, artikler: S.articles.length, 'site-health': fails, backlinks: S.backlinks.items.length, raadgiver: S.advisor?.actions?.length || null, undtagelser: (MODE() === 'server' ? excData?.count : S.exceptions_example?.count) ?? null, social: S.social?.threads?.length || null, forbindelser: `${S.connections.filter((c) => /forbundet \(/.test(c.status)).length + (S.live?.gsc?.ok ? 1 : 0)}/${S.connections.length}` };
}

// Ikoner til menuen: 24px, streg 1.75, currentColor. Egne tegninger, intet ikonbibliotek.
const ICON = {
  overblik: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  planlaegger: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2"/>',
  artikler: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4M9 12h6M9 15.5h6M9 9h2"/>',
  billeder: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="9.5" r="1.6"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>',
  udvikling: '<path d="M4 19.5h16"/><path d="M6 16V11M11 16V7M16 16v-4M21 16V5"/>',
  trafik: '<path d="M4 19.5h16"/><path d="M5 15l4.5-4.5 3.5 3L19 7"/><path d="M15 7h4v4"/>',
  soegeord: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/><path d="M8 10.5h5"/>',
  'ai-synlighed': '<path d="M12 3.5l1.8 4.9 4.9 1.8-4.9 1.8L12 16.9l-1.8-4.9-4.9-1.8 4.9-1.8z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  'site-health': '<path d="M3.5 12h4l2-5 4 10 2-5h5"/>',
  undtagelser: '<path d="M12 4.5 3.5 19h17z"/><path d="M12 10v4M12 16.5v.5"/>',
  raadgiver: '<path d="M4.5 18.5V6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9z"/><path d="M9 9.5h6M9 12.5h4"/>',
  social: '<circle cx="7" cy="12" r="2.5"/><circle cx="17" cy="6.5" r="2.5"/><circle cx="17" cy="17.5" r="2.5"/><path d="M9.2 10.8l5.6-3M9.2 13.2l5.6 3"/>',
  backlinks: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  forbindelser: '<path d="M9 3.5v4M15 3.5v4"/><path d="M6.5 7.5h11v3a5.5 5.5 0 0 1-11 0z"/><path d="M12 16v4.5"/>',
  abonnement: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
  indstillinger: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/><path d="M4 12h5M13 12h7"/><circle cx="11" cy="12" r="2"/>',
  admin: '<circle cx="9" cy="8.5" r="3.25"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.5a3 3 0 0 1 0 6M17.5 14.5a5 5 0 0 1 3 5"/>',
  'ny-kunde': '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  'kom-i-gang': '<path d="M5.5 21V4"/><path d="M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
};
const icon = (id) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICON[id] || ''}</svg>`;

function renderNav(active) {
  const c = counts();
  document.getElementById('navList').innerHTML = NAV.map((g) => `<div class="nav-group">${g.group ? `<h2 id="ng-${esc(g.group)}"><span class="fade">${esc(g.group)}</span></h2>` : ''}<ul ${g.group ? `aria-labelledby="ng-${esc(g.group)}"` : ''}>${g.items.map(([id, label]) => `<li><a href="#/${id}" data-label="${esc(label)}" ${id === active ? 'aria-current="page"' : ''}>${icon(id)}<span class="lbl fade">${esc(label)}</span>${c[id] != null ? `<span class="count fade">${esc(c[id])}</span>` : ''}</a></li>`).join('')}</ul></div>`).join('');
  placeIndicator();
}

/* ---------------- Skal: menu, fold ind/ud, animationer ---------------- */

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => matchMedia('(max-width: 900px)').matches;

// Den blå markør glider hen til det aktive menupunkt.
function placeIndicator() {
  const ind = document.getElementById('navInd');
  const a = document.querySelector('#navList a[aria-current="page"]');
  if (!ind || !a) return;
  ind.style.height = `${a.offsetHeight}px`;
  ind.style.transform = `translateY(${a.offsetTop}px)`;
  if (!ind.classList.contains('on')) requestAnimationFrame(() => ind.classList.add('on'));
}

function setCollapsed(on, { save = true } = {}) {
  document.body.classList.toggle('side-collapsed', on);
  const b = document.getElementById('collapseBtn');
  const label = on ? 'Fold menuen ud' : 'Fold menuen ind';
  b.setAttribute('aria-expanded', String(!on));
  b.setAttribute('aria-label', label);
  b.title = `${label} ( [ )`;
  if (save) { try { localStorage.setItem('vws.sidebar', on ? 'rail' : 'full'); } catch { /* privat tilstand */ } }
  hideTip();
}

function setDrawer(open) {
  const side = document.getElementById('side');
  const scrim = document.getElementById('scrim');
  side.classList.toggle('open', open);
  document.getElementById('menuBtn').setAttribute('aria-expanded', String(open));
  if (open) { scrim.hidden = false; requestAnimationFrame(() => scrim.classList.add('on')); }
  else { scrim.classList.remove('on'); setTimeout(() => { if (!side.classList.contains('open')) scrim.hidden = true; }, reduceMotion() ? 0 : 220); }
}

// Værktøjstip i ikon-tilstand (fast placeret, så sidebjælkens scroll ikke klipper det).
function showTip(a) {
  if (!document.body.classList.contains('side-collapsed') || isMobile()) return;
  const tip = document.getElementById('tip');
  const r = a.getBoundingClientRect();
  tip.textContent = a.dataset.label;
  tip.style.top = `${r.top + r.height / 2}px`;
  tip.style.left = `${r.right + 12}px`;
  tip.hidden = false;
}
function hideTip() { const t = document.getElementById('tip'); if (t) t.hidden = true; }

// Indhold glider ind trinvis: maks 8 trin à 35 ms.
function stagger(main) {
  const els = [];
  for (const ch of main.children) { if (ch.classList.contains('grid')) els.push(...ch.children); else els.push(ch); }
  els.forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8)));
  main.classList.add('enter');
  clearTimeout(stagger.t);
  stagger.t = setTimeout(() => main.classList.remove('enter'), 900);
}

function head(eyebrow, title, lede, right = '') {
  return `<div class="page-head"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${title}</h1>${lede ? `<p class="lede">${lede}</p>` : ''}</div>${right}</div>`;
}

function disabledBtn(label, why, id = '') {
  return `<div><button class="btn" type="button" disabled ${id ? `id="${id}"` : ''} aria-describedby="${id || 'x'}-why">${esc(label)}</button><p class="why-off" id="${id || 'x'}-why">${esc(why)}</p></div>`;
}

function openDialog(title, html) {
  const d = document.getElementById('dlg');
  document.getElementById('dlgTitle').textContent = title;
  document.getElementById('dlgBody').innerHTML = html;
  d.showModal();
}

/* ---------------- Sider ---------------- */

function pageOverblik() {
  const fx = S.health.fixture.counts;
  const blg = S.articles[0]?.report?.summary;
  const conn = S.connections;
  const ob = S.customer.onboarding;
  const next = [
    { done: false, text: 'Godkend brand-kittet (farver, skrift, logo)', href: '#/billeder', tag: 'venter på kunden' },
    { done: false, text: 'Gå faktafilen igennem: 8 påstande står som "ukendt"', href: '#/indstillinger', tag: 'venter på Lasse' },
    { done: false, text: 'Opret Google Cloud-projekt og OAuth-klient', href: '#/forbindelser', tag: 'venter på Lasse' },
    { done: false, text: 'Vælg hvilket emne fra planen der skrives først', href: '#/planlaegger', tag: 'beslutning' },
  ];
  return `${head('Overblik', `${esc(S.customer.name)}: <mark>hvad mangler</mark>, og hvad er klar`, 'Status på tværs af indhold, målinger og forbindelser. Hvert tal har et kilde-mærke: <b>Set</b> står i kilden, <b>Udledt</b> er vores slutning, <b>Ukendt</b> betyder at kilden ikke er forbundet, og <b>Eksempel</b> er opfundet til preview.')}
  <div class="grid g4">
    <div class="card white"><p class="k">Brand-kit ${prov('set', 'Målt med Firecrawl 14. dec. 2026')}</p><div class="big">${Math.round((S.brand.confidence || 0) * 100)} %<small> sikkerhed</small></div><p class="small muted" style="margin-top:8px">Værktøjets egen vurdering. Ikke godkendt af kunden.</p></div>
    <div class="card white"><p class="k">Faktatjek ${prov('set', 'Kørt af scripts/fact_check.mjs')}</p><div class="big">${blg ? blg.failed : 0}<small> af ${blg ? blg.claims : 0} påstande fejler</small></div><p class="small muted" style="margin-top:8px">BLG-artiklen "Bilsyn pris 2026". Intet kan udgives.</p></div>
    <div class="card white"><p class="k">Site health ${EKS}</p><div class="big">${fx.high}<small> høj · ${fx.medium} middel · ${fx.low} lav</small></div><p class="small muted" style="margin-top:8px">Fra en syntetisk testside + ${S.health.real.length} rigtigt fund på storgaardbiler.dk.</p></div>
    <div class="card white"><p class="k">Forbindelser ${prov('set', 'Status læst fra serveren')}</p><div class="big">0<small> af ${conn.length} forbundet</small></div><p class="small muted" style="margin-top:8px">Uden forbindelser er trafiktal eksempeldata.</p></div>
  </div>

  ${sinceStartRow()}

  ${S.advisor ? `<h2 class="sec">Vækst-rådgiveren foreslår ${S.advisor.example ? EKS : prov('udledt', 'Regnet af lib/advisor.mjs')}</h2>${advisorBlock(3)}<p class="small"><a href="#/raadgiver">Se alle forslag og spørg rådgiveren →</a></p>` : ''}

  <h2 class="sec">Næste handlinger</h2>
  <ul class="checklist">${next.map((n) => `<li><span class="tick todo" aria-hidden="true"></span><a href="${n.href}">${esc(n.text)}</a><span class="tag neutral">${esc(n.tag)}</span></li>`).join('')}</ul>

  <h2 class="sec">Forbind dine kilder</h2>
  <ul class="checklist">${conn.map((c) => `<li><span class="tick todo" aria-hidden="true"></span><span><b>${esc(c.name)}</b><br><span class="small muted">Låser op: ${esc(c.unlocks[0])}</span></span><a class="btn sm ghost" href="#/forbindelser?c=${esc(c.id)}">Forbind</a></li>`).join('')}</ul>

  <h2 class="sec">Kom i gang-guiden</h2>
  <div class="card"><div class="row"><span>${[ob.url_set, ob.brand_fetched, ob.facts_approved, ob.google_connected, ob.plan_seen].filter(Boolean).length} af 5 trin er gjort.</span><span class="spacer"></span><a class="btn sm" href="#/kom-i-gang">Fortsæt guiden</a></div></div>`;
}

let planView = 'liste';
let planSort = 'dato';
const removedPlan = new Set();
const valueRank = { 'høj': 0, middel: 1, lav: 2 };

let planSource = null; // 'live' | 'demo'
function livePlanTable(P) {
  const srcDa = { gsc: 'Search Console', keywords: 'Søgeordsliste', scan: 'Scanning' };
  const intDa = { info: 'Viden', kommerciel: 'Køb', lokal: 'Lokal' };
  return `<p class="small muted">${P.items.length} emner fra ${esc(dateDa(P.start))} · lavet ${esc((P.generated_at || '').slice(0, 16).replace('T', ' '))} UTC ud fra jeres egne søgedata. Prioriteret efter forventet gevinst (visninger × afstand til top 3).</p>
  <div class="table-wrap"><table><caption class="sr">Indholdsplan ud fra rigtige data</caption><thead><tr><th>Dato</th><th>Emne og søgning</th><th>Kilde</th><th class="num">Visninger ${prov('set', 'Search Console')}</th><th class="num">Placering nu</th><th>Type</th><th>Side og interne links</th></tr></thead><tbody>${P.items.map((i) => `<tr><td class="mono small">${esc(dateDa(i.date))}</td><td><span class="topic">${esc(i.topic)}</span><br><span class="kw">${esc(i.target_query)}</span><br><span class="small muted">${esc(i.reason || '')}</span></td><td class="small">${esc(srcDa[i.source] || i.source)}</td><td class="num">${i.impressions == null ? '–' : nf.format(Number(i.impressions))}</td><td class="num">${i.position == null ? '–' : num(Number(i.position), 1)}</td><td>${i.local ? '<span class="tag info">Lokal</span>' : `<span class="tag neutral">${esc(intDa[i.intent] || i.intent || '')}</span>`}</td><td class="mono small">${esc((i.target_url || 'ny side').replace(/^https?:\/\//, ''))}${(i.internal_links || []).length ? `<br><span class="muted">+ ${i.internal_links.length} interne links</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

function pageplanlaegger() {
  const P = S.plan_live;
  const hasLive = Boolean(P && !P.empty && P.items?.length);
  const src = planSource || (hasLive ? 'live' : 'demo');
  const switcher = `<div class="tabs" role="tablist" aria-label="Plan"><button role="tab" aria-selected="${src === 'live'}" data-act="plan-src" data-v="live" ${hasLive ? '' : 'disabled'}>Rigtig plan</button><button role="tab" aria-selected="${src === 'demo'}" data-act="plan-src" data-v="demo">Eksempel</button></div>`;
  if (src === 'live' && hasLive) {
    return `${head('Indhold · Planlægger', 'Planlægger', '30 dages emner ud fra hvad jeres kunder allerede søger på, hvor I næsten er på side 1. Hvert emne har en målside og interne links.', switcher)}${livePlanTable(P)}`;
  }
  const liveNote = P?.empty ? `<p class="note warn"><strong>Ingen rigtig plan endnu.</strong> ${esc(P.reason || '')}</p>` : '';
  return `${liveNote}${pageplanlaegger_demo(switcher)}`;
}

function pageplanlaegger_demo(switcher = '') {
  const items = S.plan.items.filter((i) => !removedPlan.has(i.id)).slice();
  if (planSort === 'vaerdi') items.sort((a, b) => valueRank[a.business_value] - valueRank[b.business_value] || b.volume - a.volume);
  if (planSort === 'volumen') items.sort((a, b) => b.volume - a.volume);
  if (planSort === 'dato') items.sort((a, b) => a.date.localeCompare(b.date));
  const valTag = (v) => `<span class="tag ${v === 'høj' ? 'ok' : v === 'middel' ? 'medium' : 'neutral'}">${esc(v)}</span>`;
  const actions = (i) => `<div class="row" style="gap:4px"><button class="btn quiet sm" data-act="plan-change" data-id="${i.id}">Skift emne</button><button class="btn quiet sm" data-act="plan-instr" data-id="${i.id}">Instruktioner</button><button class="btn quiet sm" data-act="plan-del" data-id="${i.id}">Slet</button></div>`;
  const list = `<div class="table-wrap"><table><caption class="sr">Indholdsplan</caption><thead><tr><th>Dato</th><th>Emne og søgeord</th><th class="num">Volumen ${EKS}</th><th class="num">Sværhed ${EKS}</th><th>Forretningsværdi ${prov('udledt', 'Vores vurdering, skal godkendes af kunden')}</th><th>Lokal</th><th><span class="sr">Handlinger</span></th></tr></thead><tbody>${items.map((i) => `<tr><td class="mono small">${esc(dateDa(i.date))}</td><td><span class="topic">${esc(i.topic)}</span><br><span class="kw">${esc(i.keyword)}</span></td><td class="num">${nf.format(i.volume)}</td><td class="num">${i.difficulty}</td><td>${valTag(i.business_value)}<br><span class="small muted">${esc(i.value_reason)}</span></td><td>${i.local ? '<span class="tag info">Lokal</span>' : '<span class="muted">–</span>'}</td><td>${actions(i)}</td></tr>`).join('')}</tbody></table></div>`;
  // Kalender: uger fra 14. dec.
  const start = new Date('2026-12-14T12:00:00Z');
  const days = Array.from({ length: 28 }, (_, d) => new Date(start.getTime() + d * 864e5));
  const cal = `<div class="table-wrap"><table><caption class="sr">Kalender, 4 uger fra 14. december 2026</caption><thead><tr>${['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'].map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${[0, 1, 2, 3].map((w) => `<tr>${days.slice(w * 7, w * 7 + 7).map((d) => { const iso = d.toISOString().slice(0, 10); const it = items.filter((i) => i.date === iso); return `<td style="height:92px;width:14.2%"><span class="mono small muted">${d.getUTCDate()}.</span>${it.map((i) => `<div class="small" style="margin-top:4px;background:#fff;border:1px solid var(--line);border-radius:8px;padding:6px"><b>${esc(i.keyword)}</b><br>${valTag(i.business_value)} ${i.local ? '<span class="tag info">Lokal</span>' : ''}</div>`).join('')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="small muted" style="margin-top:8px">Emner efter 10. januar 2027 vises i listen.</p>`;
  return `${head('Indhold · Planlægger', 'Planlægger', 'Emner med søgeord, sværhedsgrad, volumen og <b>forretningsværdi</b>. Vi prioriterer efter værdi for virksomheden, ikke kun efter hvad der er let at ranke på.', switcher)}
  <p class="note eks"><strong>Om tallene:</strong> ${esc(S.plan._kilde)}</p>
  <div class="row" style="margin-bottom:14px">
    <div class="tabs" role="tablist" aria-label="Visning"><button role="tab" aria-selected="${planView === 'liste'}" data-act="plan-view" data-v="liste">Liste</button><button role="tab" aria-selected="${planView === 'kalender'}" data-act="plan-view" data-v="kalender">Kalender</button></div>
    <span class="spacer"></span>
    <label class="row small" for="planSort">Sortér efter <select id="planSort" class="in" style="width:auto"><option value="dato" ${planSort === 'dato' ? 'selected' : ''}>Dato</option><option value="vaerdi" ${planSort === 'vaerdi' ? 'selected' : ''}>Forretningsværdi</option><option value="volumen" ${planSort === 'volumen' ? 'selected' : ''}>Volumen</option></select></label>
  </div>
  ${planView === 'liste' ? list : cal}
  ${removedPlan.size ? `<p class="small muted" style="margin-top:10px">${removedPlan.size} emne(r) skjult i denne visning. Intet er slettet: preview gemmer ikke. <button class="btn quiet sm" data-act="plan-undo">Vis igen</button></p>` : ''}`;
}

let selectedArticle = null;
const LANES = [['udkast', 'Udkast'], ['faktatjek', 'Faktatjek'], ['godkendt', 'Godkendt'], ['udgivet', 'Udgivet']];

function factReport(r) {
  if (!r) return '<p class="muted">Ikke faktatjekket endnu. Faktatjek kører, når udkastet er skrevet.</p>';
  return `<div class="row" style="margin-bottom:10px"><span class="tag ${r.passed ? 'bestået' : 'fejlet'}">${r.passed ? 'Bestået' : 'Fejlet'}</span><span class="small muted">${r.summary.passed} bestået · ${r.summary.failed} fejlet · ${r.summary.flagged} flag · links: ${esc(r.links.status)} · ${esc(r.checker)}</span></div>
  <div class="table-wrap"><table><thead><tr><th>Påstand</th><th>Type</th><th>Resultat</th><th>Hvorfor</th></tr></thead><tbody>${r.claims.map((c) => `<tr><td>${esc(c.text)}</td><td class="small">${c.kind === 'business' ? 'Virksomhed' : c.kind === 'external' ? 'Ekstern' : esc(c.kind)}</td><td><span class="tag ${esc(c.status)}">${esc(c.status)}</span></td><td class="small">${c.reasons.map(esc).join('<br>') || '–'}</td></tr>`).join('')}
  <tr><td>Eksterne links: ${r.links.external_count} (loft ${r.links.max})</td><td class="small">Links</td><td><span class="tag ${esc(r.links.status)}">${esc(r.links.status)}</span></td><td class="small">${r.links.reasons.map(esc).join('<br>') || (r.links.items.some((i) => i.status === 'fejlet') ? `${r.links.items.filter((i) => i.status === 'fejlet').length} link(s) med ukendt destination eller domæne udenfor listen` : '–')}</td></tr></tbody></table></div>`;
}

function qualityReport(q) {
  if (!q) return '';
  const ok = q.score >= (q.threshold ?? 80);
  return `<div class="card white" style="margin-bottom:14px"><div class="row"><b>Kvalitetsscore</b> ${prov('udledt', 'Målt af lib/quality.mjs mod artikelkravene')}<span class="spacer"></span><span class="big" style="font-size:28px">${num(q.score)}<small> / 100</small></span><span class="tag ${ok ? 'ok' : 'high'}">${ok ? 'klar til godkendelse' : `under ${q.threshold ?? 80}`}</span></div>
  <ul class="checklist" style="margin-top:10px">${(q.checks || []).map((c) => `<li><span class="tick ${c.passed ? 'done' : 'todo'}" aria-hidden="true"></span><span>${esc(c.label)}${c.detail ? ` <span class="small muted">· ${esc(c.detail)}</span>` : ''}</span><span class="tag ${c.passed ? 'ok' : 'neutral'}">${c.passed ? 'ok' : 'mangler'}</span></li>`).join('')}</ul>
  ${(q.lint || []).filter((l) => l.count).length ? `<p class="k" style="margin-top:10px">Sprog</p><ul class="small">${q.lint.filter((l) => l.count).map((l) => `<li>${esc(l.label)}: ${esc(l.count)}${(l.examples || []).length ? ` <span class="muted">(fx "${esc(String(l.examples[0]).slice(0, 80))}")</span>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
}

function pageartikler() {
  const a = S.articles;
  const sel = a.find((x) => x.id === selectedArticle) || a[0];
  const lanes = LANES.map(([id, label]) => {
    const items = a.filter((x) => x.status === id);
    return `<section class="lane" aria-label="${label}"><h3><span>${label}</span><span>${items.length}</span></h3>${items.map((x) => `<button class="acard" type="button" data-act="art-sel" data-id="${esc(x.id)}" aria-pressed="${x.id === sel?.id}"><span class="t">${esc(x.title)}</span>${x.report ? `<span class="tag ${x.report.passed ? 'bestået' : 'fejlet'}">${x.report.summary.failed} fejl</span>` : '<span class="tag neutral">ikke tjekket</span>'}<span class="small muted" style="display:block;margin-top:6px">${esc(x.origin)}</span></button>`).join('') || `<p class="empty">${id === 'godkendt' ? 'Intet er godkendt. Godkendelse kræver, at faktatjekket består, og at et menneske siger ja.' : id === 'udgivet' ? 'Intet er udgivet. Udgivelse er slukket.' : 'Tom.'}</p>`}</section>`;
  }).join('');
  return `${head('Indhold · Artikler', 'Artikler', 'Hver artikel går gennem udkast → faktatjek → godkendt → udgivet. Faktatjekket er et script: påstande om virksomheden skal have et godkendt fakta-id, og eksterne tal skal stå på kildesiden.')}
  <div class="lanes">${lanes}</div>
  ${sel ? `<h2 class="sec">${esc(sel.title)}</h2>
  <div class="grid g21">
    <div>${qualityReport(sel.quality)}${factReport(sel.report)}${sel.markdown ? `<h3 style="margin-top:18px">Udkast (mock, ingen AI)</h3><pre class="ev">${esc(sel.markdown)}</pre>` : ''}</div>
    <div class="card white"><h3>Godkendelse</h3><p class="small">Kun mulig, når alle påstande består, og et menneske har læst teksten.</p>${disabledBtn('Godkend artikel', 'Slukket i preview. Faktatjekket er ikke bestået.', 'artApprove')}<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">${disabledBtn('Udgiv til WordPress', 'Slukket: wordpress_publish=false i config/features.json.', 'artPublish')}</div>
  </div>` : ''}`;
}

let gfxTemplate = 'infographic';
let gfxData = null;

const GFX_DEFAULT = {
  infographic: { title: 'EKSEMPEL: Sådan fordeler tiden sig ved et værkstedsbesøg', source: 'EKSEMPELDATA, ikke målt', rows: [{ label: 'Indlevering', value: 10, display: '10 min' }, { label: 'Fejlfinding', value: 25, display: '25 min' }, { label: 'Reparation', value: 60, display: '60 min' }, { label: 'Prøvetur', value: 15, display: '15 min' }] },
  cta: { heading: 'Book tid på værkstedet (eksempeltekst)', lines: ['Adresse: [fra godkendt faktafil]', 'Telefon: [fra godkendt faktafil]'], button: 'Book tid' },
  cover: { eyebrow: 'Guide · eksempel', heading: 'Hvad skal du vide før bilsynet?', brandName: 'Storgaard Biler', photoUrl: null },
  fact: { label: 'Fakta · eksempel', quote: 'Et faktakort viser én påstand og dens kilde.', source: 'EKSEMPELDATA' },
};

function brandRows() {
  const b = S.brand;
  const rows = [
    ['Primær farve', b.colors.primary], ['Sekundær farve', b.colors.secondary], ['Baggrund', b.colors.background], ['Tekst', b.colors.text],
    ['Overskriftsskrift', b.fonts.heading], ['Brødtekstskrift', b.fonts.body], ['Hjørneradius', b.radius.general], ['Knapradius', b.radius.button],
    ['Logo', b.logo], ['Favicon', b.favicon], ['og:image', b.og_image], ['Tone', b.tone], ['Energi', b.energy],
  ];
  return rows.map(([k, f]) => {
    const v = f?.value;
    const isColor = typeof v === 'string' && /^#[0-9A-F]{6}$/i.test(v);
    const isUrl = typeof v === 'string' && /^https?:/.test(v);
    const shown = v == null ? '<span class="muted">ikke fundet</span>' : isColor ? `<span class="val"><span aria-hidden="true" style="width:18px;height:18px;border-radius:5px;background:${esc(v)};border:1px solid var(--line)"></span><span class="mono">${esc(v)}</span></span>` : isUrl ? `<span class="mono small" style="word-break:break-all">${esc(v)}</span>` : `<span class="mono">${esc(typeof v === 'number' ? `${v} px` : v)}</span>`;
    return `<tr><th scope="row">${esc(k)}</th><td>${shown}</td><td>${prov(f?.provenance, f?.source)}</td><td class="small muted">${esc(f?.source || '')}</td></tr>`;
  }).join('');
}

function pagebilleder() {
  const b = S.brand;
  const approved = Boolean(b.approved_by && b.approved_at);
  if (!gfxData) gfxData = JSON.parse(JSON.stringify(GFX_DEFAULT[gfxTemplate]));
  const fields = gfxTemplate === 'infographic'
    ? `<label class="f">Titel<input class="in" data-gfx="title" value="${esc(gfxData.title)}"></label><label class="f">Kilde<input class="in" data-gfx="source" value="${esc(gfxData.source)}"></label>${gfxData.rows.map((r, i) => `<div class="row"><label class="f" style="flex:2">Række ${i + 1}<input class="in" data-gfx-row="${i}" data-k="label" value="${esc(r.label)}"></label><label class="f" style="flex:1">Værdi<input class="in" type="number" min="0" data-gfx-row="${i}" data-k="value" value="${esc(r.value)}"></label></div>`).join('')}`
    : gfxTemplate === 'cta'
      ? `<label class="f">Overskrift<input class="in" data-gfx="heading" value="${esc(gfxData.heading)}"></label><label class="f">Knaptekst<input class="in" data-gfx="button" value="${esc(gfxData.button)}"></label>`
      : gfxTemplate === 'cover'
        ? `<label class="f">Lille overskrift<input class="in" data-gfx="eyebrow" value="${esc(gfxData.eyebrow)}"></label><label class="f">Overskrift<input class="in" data-gfx="heading" value="${esc(gfxData.heading)}"></label>`
        : `<label class="f">Mærkat<input class="in" data-gfx="label" value="${esc(gfxData.label)}"></label><label class="f">Påstand<textarea class="in" data-gfx="quote">${esc(gfxData.quote)}</textarea></label><label class="f">Kilde<input class="in" data-gfx="source" value="${esc(gfxData.source)}"></label>`;
  return `${head('Indhold · Billeder & brand', 'Billeder & brand', 'Brand-kittet bestemmer farver, skrift og former i alle grafikker. Regel: kundens egne fotos først, kodede grafikker dernæst, AI-billeder kun hvor intet andet dækker.')}
  <div class="row" style="margin-bottom:14px"><span class="tag ${approved ? 'ok' : 'off'}">${approved ? `Godkendt af ${esc(b.approved_by)}` : 'Ikke godkendt af kunden'}</span><span class="small muted">Samlet sikkerhed ${Math.round((b.confidence || 0) * 100)} % (værktøjets egen vurdering) · ${esc(b.extractor)}</span></div>
  <p class="note"><strong>Forbehold.</strong> ${esc(b.caveat)}</p>
  <div class="swatches" style="margin-bottom:16px">${['primary', 'secondary', 'background', 'text'].map((k) => b.colors[k]?.value ? `<div class="sw"><div class="chip" style="background:${esc(b.colors[k].value)}"></div><div class="meta"><b class="mono">${esc(b.colors[k].value)}</b><br><span class="small muted">${{ primary: 'Primær', secondary: 'Sekundær', background: 'Baggrund', text: 'Tekst' }[k]}</span> ${prov(b.colors[k].provenance)}</div></div>` : '').join('')}</div>
  <div class="table-wrap"><table><caption class="sr">Brand-kit med kilde pr. felt</caption><thead><tr><th>Felt</th><th>Værdi</th><th>Kilde-mærke</th><th>Kilde</th></tr></thead><tbody>${brandRows()}</tbody></table></div>
  <div class="row" style="margin-top:12px">${disabledBtn('Godkend brand-kit', 'Slukket i preview (save_brand_approval=false). Kunden godkender én gang, derefter står navn og dato her.', 'brandApprove')}</div>

  <h2 class="sec">Grafikskabeloner</h2>
  <p class="muted">Tegnet som kode (SVG) i brandets farver. Ingen AI. Kontrasten tjekkes efter WCAG AA, og skabelonen nægter at tegne, hvis den er for lav. Alle prøver bærer et synligt EKSEMPEL-stempel.</p>
  <div class="grid g12">
    <div class="card white form">
      <label class="f">Skabelon<select class="in" id="gfxTpl">${[['infographic', 'Infografik (søjler)'], ['cta', 'CTA-kort'], ['cover', 'Cover med fotoplads'], ['fact', 'Fakta-/citatkort']].map(([v, l]) => `<option value="${v}" ${v === gfxTemplate ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      ${fields}
      <label class="f">Prøv en anden primærfarve <span class="hint">Kun til test af kontrastkontrollen. Gemmes ikke.</span><input class="in" id="gfxColor" type="color" value="${esc(b.colors.primary?.value || '#3279B7')}"></label>
    </div>
    <div><div class="preview-box" id="gfxOut" aria-live="polite">Tegner…</div><div id="gfxContrast" class="small" style="margin-top:8px"></div></div>
  </div>

  <h2 class="sec">Billedbibliotek</h2>
  <p class="note eks"><strong>Tomt.</strong> ${esc(S.images._kilde)}</p>
  <div class="grid g3">${S.images.library.map((i) => `<div class="card white"><div style="height:110px;border-radius:8px;border:2px dashed var(--line);display:grid;place-items:center" class="small muted">Intet foto endnu</div><h3 style="margin-top:10px">${esc(i.label)}</h3><p class="small muted">Kilde: ${esc(i.source)} · tags: ${i.tags.map(esc).join(', ')}</p></div>`).join('')}</div>
  <div class="card ink" style="margin-top:16px"><h3>Regel i koden</h3><p style="margin:0">${esc(S.images.rule)} Billedgenerering er slukket (image_generation=false). lib/images.mjs afviser motiver, der nævner lokaler, medarbejdere, konkrete biler eller bilmærker.</p></div>`;
}

async function drawGraphic() {
  const out = document.getElementById('gfxOut');
  const ct = document.getElementById('gfxContrast');
  if (!out) return;
  try {
    const g = await import('./lib/graphics.mjs');
    const colorInput = document.getElementById('gfxColor');
    const brand = JSON.parse(JSON.stringify(S.brand));
    if (colorInput && colorInput.value.toUpperCase() !== (S.brand.colors.primary?.value || '').toUpperCase()) brand.colors.primary = { value: colorInput.value.toUpperCase() };
    const { svg, contrast } = g.TEMPLATES[gfxTemplate](brand, gfxData, { example: true });
    out.innerHTML = svg;
    ct.innerHTML = `<b>Kontrast (WCAG AA):</b> ${contrast.map((c) => `${esc(c.label)} ${num(c.ratio, 2)}:1`).join(' · ')} <span class="tag ok">bestået</span>`;
  } catch (e) {
    out.innerHTML = `<div class="result bad" role="alert"><b>Grafikken blev ikke tegnet.</b><br>${esc(e.message)}</div>`;
    ct.innerHTML = '';
  }
}

let trafficTab = 'gsc';
function pagetrafik() {
  const t = S.traffic;
  const g = t[trafficTab];
  const real = Boolean(g.connected);
  const T = real ? prov('set', g.source) : EKS;
  const chg = (x) => { if (x.change == null || !Number.isFinite(x.change) || x.change === 0) return ''; const good = x.lower_is_better ? x.change < 0 : x.change > 0; const v = x.change_pct != null ? `${x.change > 0 ? '+' : ''}${num(x.change_pct, 0)} %` : `${x.change > 0 ? '+' : ''}${num(x.change, 1)}`; return ` <span class="tag ${good ? 'ok' : 'high'}" title="Mod forrige periode">${esc(v)}</span>`; };
  const liveErr = S.live?.gsc && !S.live.gsc.ok && S.live.gsc.code && S.live.gsc.code !== 'NO_CREDENTIALS' ? `<p class="note warn"><strong>Search Console: ${esc(S.live.gsc.status)}.</strong> ${esc(S.live.gsc.error || '')}</p>` : '';
  const notConnected = trafficTab === 'ga4' && S.ga4 ? '' : real ? (g.no_previous_note ? `<p class="note">${esc(g.no_previous_note)}</p>` : '') : `${liveErr}<p class="note warn"><strong>${trafficTab === 'gsc' ? 'Search Console' : 'Analytics'} er ikke forbundet.</strong> Tallene herunder er EKSEMPELDATA, så du kan se opbygningen. Forbind Google under <a href="#/forbindelser?c=google">Forbindelser</a> for rigtige tal.</p>`;
  const period = trafficTab === 'ga4' && S.ga4 ? '' : `<p class="small muted">Periode: <span class="mono">${esc(g.period.from)} – ${esc(g.period.to)}</span> · Kilde: ${esc(g.source)}</p>`;
  const gsc = () => `<div class="grid g4">${g.totals.map((x) => `<div class="card white"><p class="k">${esc(x.metric)} ${real ? prov(x.provenance, x.provenance === 'Udledt' ? 'Regnet af os ud fra Search Console' : g.source) : EKS}</p><div class="big">${typeof x.value === 'number' ? num(x.value, x.metric.includes('placering') ? 1 : 0) : esc(x.value)}${chg(x)}</div><p class="small muted" style="margin-top:6px">${prov(x.provenance)} ${esc(x.note || '')}</p></div>`).join('')}</div>
    <h2 class="sec">Søgninger</h2><div class="table-wrap"><table><thead><tr><th>Søgning ${T}</th><th class="num">Klik</th><th class="num">Visninger</th><th class="num">Gns. placering</th></tr></thead><tbody>${g.queries.slice(0, 25).map((q) => `<tr><td>${esc(q.query)}</td><td class="num">${nf.format(q.clicks)}</td><td class="num">${nf.format(q.impressions)}</td><td class="num">${num(q.position, 1)}</td></tr>`).join('')}</tbody></table></div>${g.pages ? `<h2 class="sec">Sider</h2><div class="table-wrap"><table><thead><tr><th>Side ${T}</th><th class="num">Klik</th><th class="num">Visninger</th><th class="num">Gns. placering</th></tr></thead><tbody>${g.pages.map((p) => `<tr><td class="mono small">${esc(p.page.replace(/^https?:\/\//, ''))}</td><td class="num">${nf.format(p.clicks)}</td><td class="num">${nf.format(p.impressions)}</td><td class="num">${num(p.position, 1)}</td></tr>`).join('')}</tbody></table></div>` : ''}${real && g.fetched_at ? `<p class="small muted" style="margin-top:8px">Hentet ${esc(g.fetched_at.slice(0, 16).replace('T', ' '))} UTC. Google viser data med 2-3 dages forsinkelse. Opdateres højst én gang i timen.</p>` : ''}`;
  const ga4 = () => {
    const G = S.ga4;
    const T4 = G.example ? EKS : prov('set', 'Google Analytics 4');
    const ai = G.ai || { total_sessions: 0, by_source: [], top_pages: [] };
    const maxS = Math.max(1, ...ai.by_source.map((x) => x.sessions));
    return `${G.failed ? `<div class="result bad" role="alert">${esc(G.note || 'Analytics kunne ikke læses.')}</div>` : ''}${G.example ? `<p class="note eks"><strong>${esc(G.note || 'Ikke forbundet: EKSEMPELDATA')}</strong> Forbind Analytics under <a href="#/forbindelser?c=google">Forbindelser</a> (kræver én gang læseadgang til Analytics).</p>` : ''}
    ${G.period ? `<p class="small muted">Periode: <span class="mono">${esc(G.period.from || G.period.startDate || '')} – ${esc(G.period.to || G.period.endDate || '')}</span> · Kilde: ${G.example ? 'EKSEMPELDATA (ikke Analytics)' : 'Google Analytics 4'}</p>` : ''}
    <div class="grid g3"><div class="card white"><p class="k">Besøg fra AI ${T4}</p><div class="big">${nf.format(ai.total_sessions || 0)}<small> sessioner</small></div><p class="small muted" style="margin-top:6px">ChatGPT, Perplexity, Claude, Gemini, Copilot, DeepSeek, Grok, Meta AI, Mistral m.fl. Googles egne AI-svar (AI Overviews og AI Mode) tæller som Google, fordi de ikke kan skilles ud. Besøg fra apps uden henvisning tælles ikke.</p></div>
    <div class="card white"><p class="k">Organiske landingssider ${T4}</p><div class="big">${nf.format((G.organic || []).length)}</div></div>
    <div class="card white"><p class="k">Organiske sessioner ${T4}</p><div class="big">${nf.format((G.organic || []).reduce((a, p) => a + (Number(p.sessions) || 0), 0))}</div></div></div>
    <h2 class="sec">AI-trafik pr. kilde</h2>
    ${ai.by_source.length ? `<div class="table-wrap"><table><thead><tr><th>Kilde ${T4}</th><th class="num">Sessioner</th><th style="width:40%">Andel</th></tr></thead><tbody>${ai.by_source.map((x) => `<tr><td class="mono small">${esc(x.source)}</td><td class="num">${nf.format(x.sessions)}</td><td><div class="bar" role="img" aria-label="${esc(x.source)}: ${nf.format(x.sessions)} sessioner"><i style="width:${(x.sessions / maxS) * 100}%"></i></div></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Ingen besøg fra AI i perioden.</p>'}
    <h2 class="sec">Sider der giver besøg</h2>
    ${(G.articles || []).length ? `<div class="table-wrap"><table><thead><tr><th>Side ${T4}</th><th class="num">Sessioner</th><th class="num">Fra AI</th><th class="num">Klik (Google)</th><th class="num">Placering</th></tr></thead><tbody>${G.articles.slice(0, 25).map((a) => `<tr><td class="mono small">${esc(a.path || a.page)}</td><td class="num">${nf.format(Number(a.sessions) || 0)}</td><td class="num">${nf.format(Number(a.ai_sessions) || 0)}</td><td class="num">${a.clicks == null ? '–' : nf.format(Number(a.clicks))}</td><td class="num">${a.position == null ? '–' : num(Number(a.position), 1)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Ingen sider endnu.</p>'}`;
  };
  const ga = () => { const max = Math.max(...g.channels.map((c) => c.sessions)); return `<div class="table-wrap"><table><thead><tr><th>Kanal</th><th class="num">Sessioner ${EKS}</th><th style="width:40%">Andel</th><th>Kilde-mærke</th></tr></thead><tbody>${g.channels.map((c) => `<tr><td>${esc(c.channel)}${c.note ? `<br><span class="small muted">${esc(c.note)}</span>` : ''}</td><td class="num">${nf.format(c.sessions)}</td><td><div class="bar" role="img" aria-label="${esc(c.channel)}: ${nf.format(c.sessions)} sessioner"><i style="width:${(c.sessions / max) * 100}%"></i></div></td><td>${prov(c.provenance)}</td></tr>`).join('')}</tbody></table></div><p class="small muted" style="margin-top:8px">Organisk og betalt vises altid hver for sig.</p>`; };
  return `${head('Målinger · Trafik', 'Trafik', 'To kilder, to faner. Hvert tal viser periode og kilde.')}
  <div class="tabs" role="tablist" aria-label="Datakilde"><button role="tab" id="tab-gsc" aria-controls="tp" aria-selected="${trafficTab === 'gsc'}" data-act="traffic-tab" data-v="gsc">Search Console</button><button role="tab" id="tab-ga4" aria-controls="tp" aria-selected="${trafficTab === 'ga4'}" data-act="traffic-tab" data-v="ga4">Analytics 4</button></div>
  <div role="tabpanel" id="tp" aria-labelledby="tab-${trafficTab}">${notConnected}${period}${trafficTab === 'gsc' ? gsc() : S.ga4 ? ga4() : ga()}</div>`;
}

function pagesoegeord() {
  const k = S.keywords || { keywords: [] };
  const g = S.traffic?.gsc;
  const real = Boolean(g?.connected);
  const brand = /storg(aa|å)rd/i;
  const near = real ? g.queries.filter((q) => !brand.test(q.query) && q.position >= 4 && q.position <= 20).sort((a, b) => b.impressions - a.impressions).slice(0, 15) : [];
  const res = k.latest?.results || [];
  const usd = k.weekly_cost_usd;
  const tracked = k.keywords.length
    ? `<div class="table-wrap"><table><thead><tr><th>Søgeord</th><th>Gruppe</th><th class="num">Placering ${res.length ? prov('set', 'DataForSEO, ' + k.latest.date) : ''}</th><th>Side</th></tr></thead><tbody>${k.keywords.map((x) => { const r = res.find((y) => y.kw === x.kw); return `<tr><td>${esc(x.kw)}</td><td class="small">${esc(x.group || '')}</td><td class="num">${Number.isFinite(Number(r?.position)) && r?.position != null ? num(Number(r.position), 0) : '–'}</td><td class="mono small">${esc((r?.url || '').replace(/^https?:\/\//, ''))}</td></tr>`; }).join('')}</tbody></table></div>`
    : `<p class="note">Ingen søgeord følges endnu for ${esc(k.domain || 'kunden')}. Listen ligger i <span class="mono">config/keywords/${esc(k.slug)}.json</span> (højst ${k.max}). Placeringer måles ugentligt via DataForSEO, når forbindelsen er tændt.</p>`;
  return `${head('Målinger · Søgeord', 'Søgeord', 'De søgeord vi følger, deres placering i Google og forslag fra kundens egne Search Console-data.')}
  <h2 class="sec">Søgeord vi følger</h2>${tracked}
  ${k.keywords.length && usd != null ? `<p class="small muted">Ugentlig måling af ${k.keywords.length} søgeord koster ca. ${num(usd, 3)} USD (skøn fra config/dataforseo.json).</p>` : ''}
  <h2 class="sec">Tæt på side 1 ${real ? prov('set', g.source) : EKS}</h2>
  ${real ? `<p class="small muted">Søgninger fra Search Console, hvor kunden allerede vises på placering 4-20 (uden firmanavnet). De er oplagte at følge og skrive bedre indhold til. Periode ${esc(g.period.from)} – ${esc(g.period.to)}.</p>
  <div class="table-wrap"><table><thead><tr><th>Søgning</th><th class="num">Visninger</th><th class="num">Klik</th><th class="num">Gns. placering</th></tr></thead><tbody>${near.map((q) => `<tr><td>${esc(q.query)}</td><td class="num">${nf.format(q.impressions)}</td><td class="num">${nf.format(q.clicks)}</td><td class="num">${num(q.position, 1)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Ingen søgninger på placering 4-20 i perioden.</td></tr>'}</tbody></table></div>` : '<p class="note warn"><strong>Search Console er ikke forbundet.</strong> Forslagene kommer fra kundens egne søgedata, når Google er forbundet.</p>'}`;
}

function pageaisynlighed() {
  const v = S.ai_visibility;
  const total = v.prompts.length * v.models.length;
  const hits = v.prompts.reduce((s, p) => s + p.mentioned.filter(Boolean).length, 0);
  return `${head('Målinger · AI-synlighed', 'AI-synlighed', 'Samme spørgsmål stilles til flere AI-modeller. Vi tæller, om virksomheden nævnes. Det er et øjebliksbillede: svar varierer fra kørsel til kørsel, så vi viser retning over uger, ikke en placering.')}
  <p class="note eks"><strong>Om tallene:</strong> ${esc(v._kilde)}</p>
  <div class="grid g3"><div class="card white"><p class="k">Nævnt ${EKS}</p><div class="big">${hits}<small> af ${total} svar</small></div></div><div class="card white"><p class="k">Spørgsmål</p><div class="big">${v.prompts.length}</div></div><div class="card white"><p class="k">Modeller</p><div class="big">${v.models.length}</div></div></div>
  <h2 class="sec">Spørgsmål × modeller</h2>
  <div class="table-wrap"><table><caption class="sr">Nævnt pr. spørgsmål og model (eksempeldata)</caption><thead><tr><th>Spørgsmål</th>${v.models.map((m) => `<th>${esc(m)}</th>`).join('')}<th class="num">Nævnt</th></tr></thead><tbody>${v.prompts.map((p) => `<tr><td>${esc(p.prompt)}</td>${p.mentioned.map((m) => `<td><span class="dot ${m ? 'y' : 'n'}" aria-label="${m ? 'Nævnt' : 'Ikke nævnt'}">${m ? 'Ja' : '–'}</span></td>`).join('')}<td class="num">${p.mentioned.filter(Boolean).length}/${p.mentioned.length}</td></tr>`).join('')}</tbody></table></div>
  <h2 class="sec">Kilder AI-svarene henter fra ${EKS}</h2>
  <div class="table-wrap"><table><thead><tr><th>Domæne</th><th class="num">Andel af svar</th></tr></thead><tbody>${v.top_sources.map((s) => `<tr><td class="mono">${esc(s.domain)}</td><td class="num">${esc(s.share)}</td></tr>`).join('')}</tbody></table></div>`;
}

const TYPE_DA = { title_missing: 'Titel mangler', title_too_long: 'Titlen er for lang', title_too_short: 'Titlen er for kort', meta_description_missing: 'Meta-beskrivelse mangler', meta_description_length: 'Meta-beskrivelsens længde', canonical_missing: 'Canonical mangler', h1_missing: 'H1 mangler', multiple_h1: 'Flere H1-overskrifter', img_alt_missing: 'Billeder uden alt-tekst', img_broken: 'Ødelagte billeder', og_image_missing: 'Delingsbillede (og:image) mangler', og_image_small: 'Delingsbilledet (og:image) er lille', jsonld_missing: 'Strukturerede data (JSON-LD) mangler', jsonld_invalid: 'Ugyldig JSON-LD', robots_missing: 'robots.txt mangler', robots_blocks_bots: 'robots.txt blokerer søge-/AI-bots', robots_no_sitemap: 'robots.txt peger ikke på sitemap', sitemap_missing: 'sitemap.xml mangler', llms_txt_missing: 'llms.txt mangler' };
function findingHtml(f, real) {
  const sev = { high: 'Høj', medium: 'Middel', low: 'Lav' }[f.severity];
  return `<details class="finding"><summary><span class="tag ${f.severity}">${sev}</span><span><b>${esc(TYPE_DA[f.type] || f.type)}</b> <span class="small muted">· ${esc(f.url)}</span></span><span>${real ? prov('set', f.source_note) : EKS}</span></summary><div class="body"><dl class="kv">
    <dt>Hvorfor</dt><dd>${esc(f.why_it_matters)}</dd>
    <dt>Forslag</dt><dd>${esc(f.how_to_fix)}</dd>
    <dt>På siden nu</dt><dd><pre class="ev">${esc(JSON.stringify(f.evidence, null, 2))}</pre></dd>
    <dt>Autonomi</dt><dd><span class="tag info">${esc(f.autonomy)}</span> ${f.autonomy === 'T1' ? 'Foreslå: et menneske godkender før/efter.' : ''} ${f.auto_fixable === 'never' ? '<span class="tag high">aldrig automatisk</span>' : ''} · risiko: ${esc(f.risk)}</dd>
    <dt>Detektor</dt><dd class="mono small">${esc(f.detector)}</dd>
    ${f.threshold_note ? `<dt>Grænse</dt><dd class="small">${esc(f.threshold_note)}</dd>` : ''}
    ${f.source_note ? `<dt>Kilde</dt><dd class="small">${esc(f.source_note)}</dd>` : ''}
  </dl></div></details>`;
}

// Observationer (regelbogens scoring 'observe'): nye tjek fra seneste scanning. De tæller ikke i SEO-sundhed eller
// AI-parathed, før Lasse godkender en ny scoringsversion. Kilden er den officielle side, reglen bygger på.
function observationsHtml(o) {
  if (!o) return '';
  const sev = { 'høj': ['high', 'Høj'], middel: ['medium', 'Middel'], lav: ['low', 'Lav'] };
  const items = o.items || [];
  const rows = items.map((x) => {
    const [cls, word] = sev[x.severity] || ['neutral', x.severity || ''];
    const src = x.source && safeHref(x.source.url) ? `<a href="${esc(x.source.url)}" target="_blank" rel="noopener noreferrer">${esc(x.source.title || x.source.url)}</a>` : '<span class="muted">Ingen officiel kilde angivet</span>';
    return `<li class="card white"><div class="row" style="gap:8px;flex-wrap:wrap">${word ? `<span class="tag ${cls}">${esc(word)}</span>` : ''}<b>${esc(x.label)}</b><span class="spacer"></span><span class="mono small">${num(x.count)} ${x.count === 1 ? 'sted' : 'steder'}</span></div>
      ${x.urls.length ? `<ul class="small mono" style="margin:8px 0 0">${x.urls.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>${x.count > x.urls.length ? `<p class="small muted" style="margin:4px 0 0">Viser ${x.urls.length} af ${num(x.count)}.</p>` : ''}` : ''}
      <p class="small" style="margin:8px 0 0">Kilde: ${src}</p></li>`;
  }).join('');
  return `<h2 class="sec">Nye tjek (påvirker ikke scoren endnu)</h2>
  ${o.example ? `<p class="note eks"><strong>EKSEMPELDATA.</strong> ${esc(o.note || 'Opfundne observationer.')}</p>` : ''}
  <p class="small muted">Tjek, vi er begyndt at måle. De tæller ikke i SEO-sundhed eller AI-parathed, før en ny scoringsversion er godkendt.${o.taken_at ? ` Seneste scanning: ${esc(dk(o.taken_at))}.` : ''}</p>
  ${!o.measured ? `<div class="card white"><p class="muted" style="margin:0">${esc(o.note || 'Ikke målt.')}</p></div>` : items.length ? `<ol class="obs-list" style="list-style:none;padding:0;margin:0;display:grid;gap:10px">${rows}</ol>` : '<div class="card white"><p class="muted" style="margin:0">Ingen af de nye tjek fandt noget i seneste scanning.</p></div>'}`;
}

function pagesitehealth() {
  const h = S.health;
  const proto = ['Læs den aktuelle værdi og tjek at det er den rigtige side og det rigtige felt', 'Backup af den gamle værdi', 'Skriv én gang', 'Læs igen og sammenlign. Uventet? Stop.', 'Kør detektoren igen', 'Rul tilbage, hvis kontrollen fejler', 'Log hvem, hvad, hvornår, gammel og ny værdi'];
  return `${head('Målinger · Site health', 'Site health', 'Fund fra scripts (detektorer), ikke fra AI. Hvert fund har alvor, kilde, forslag og autonominiveau. Intet skrives til sitet.')}
  <div class="grid g3" style="margin-bottom:8px">${[['T0 Observér', 'Altid. Detektorer kører, intet røres.', 'on'], ['T1 Foreslå', 'Før/efter vises, et menneske godkender. Standard.', 'info'], ['T2 Automatisk', 'Kun små godkendte rettelser med backup og rul tilbage. Slukket.', 'off']].map(([t, d, c]) => `<div class="card white"><p class="k">${esc(t)} <span class="tag ${c}">${c === 'off' ? 'slukket' : c === 'on' ? 'aktiv' : 'standard'}</span></p><p class="small" style="margin:0">${esc(d)}</p></div>`).join('')}</div>
  <h2 class="sec">storgaardbiler.dk ${prov('set')}</h2>
  <p class="small muted">Kun det, der er målt. Resten af sitet er ikke gennemgået af vores detektorer endnu.</p>
  ${h.real.map((f) => findingHtml(f, true)).join('') || '<p class="muted">Ingen målte fund.</p>'}
  <h2 class="sec">Testside ${EKS}</h2>
  <p class="note eks"><strong>EKSEMPELDATA.</strong> ${esc(h.fixture_note)} Detektorerne er kørt på den, så du ser rigtige fund fra rigtig kode.</p>
  ${h.fixture.findings.map((f) => findingHtml(f, false)).join('')}
  ${observationsHtml(h.observations)}
  <h2 class="sec">Sikkerhedsprotokol for hver rettelse</h2>
  <ol class="proto">${proto.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
  <div class="row" style="margin-top:16px">${disabledBtn('Kør tjek igen', MODE() === 'server' ? 'Kør "npm run health -- --url <adresse>" i terminalen. Knappen er ikke koblet på i denne version.' : 'Virker kun lokalt.', 'hRecheck')}${disabledBtn('Anvend rettelse', 'Slukket: wordpress_write_fixes=false og auto_fix_t2=false.', 'hApply')}</div>`;
}

function pagebacklinks() {
  const b = S.backlinks;
  const typeDa = { catalog: 'Katalog', partner: 'Partner', local: 'Lokalt', gap: 'Konkurrent-gap' };
  return `${head('Vækst · Backlinks', 'Backlinks', 'En plan over steder, hvor virksomheden har en reel grund til at stå. Systemet laver udkast; et menneske sender. Vi bygger <b>ikke</b> link-bytte-netværk.')}
  <p class="note warn"><strong>Alle står som "verificér".</strong> ${esc(b._kilde)}</p>
  <div class="table-wrap"><table><thead><tr><th>Mål</th><th>Type</th><th>Hvorfor</th><th>Status</th><th>Udkast</th></tr></thead><tbody>${b.items.map((i, n) => `<tr><td><b>${esc(i.target)}</b></td><td>${esc(typeDa[i.type] || i.type)}</td><td class="small">${esc(i.why)}</td><td><span class="tag medium">verificér</span></td><td><button class="btn quiet sm" data-act="outreach" data-i="${n}">Se udkast</button></td></tr>`).join('')}</tbody></table></div>
  <div class="card ink" style="margin-top:16px"><h3>Hvad vi ikke gør</h3><p style="margin:0">Ingen køb af links, ingen link-bytte mellem kunder, ingen masseudsendelse. Googles spam-politik nævner overdrevne linkbytter og automatisk oprettede links. Vi sætter heller ikke en kroneværdi på links.</p></div>`;
}

/* ---------------- Vækst-rådgiver ---------------- */

const SRC_DA = { scan: 'Scanning', gsc: 'Search Console', plan: 'Plan', ai: 'AI-synlighed', ai_visibility: 'AI-synlighed', ranks: 'Placeringer', keywords: 'Søgeord', findings: 'Fund' };
const actionRow = (a, i) => `<li class="adv"><span class="adv-n mono" aria-hidden="true">${i + 1}</span><span><a href="${esc(a.link_hint || '#/raadgiver')}"><b>${esc(a.title)}</b></a><br><span class="small muted">${esc(a.why)}</span></span><span class="adv-s"><span class="tag neutral" title="Kilde">${esc(SRC_DA[a.source] || a.source)}</span><span class="mono small" title="Effekt × lethed">${esc(a.impact)}×${esc(a.ease)}</span></span></li>`;
let advQ = '';
let advAnswer = '';
let advBusy = false;

function advisorBlock(limit = 5) {
  const A = S.advisor;
  if (!A) return '';
  const acts = (A.actions || []).slice(0, limit);
  return `${A.example ? `<p class="note eks"><strong>EKSEMPELDATA.</strong> ${esc(A.note || 'Ingen rigtige data endnu.')}</p>` : `<p class="small muted">${esc(A.note || '')}</p>`}
  ${acts.length ? `<ol class="adv-list">${acts.map(actionRow).join('')}</ol>` : '<p class="empty">Ingen forslag lige nu. Kør en scanning eller forbind Search Console.</p>'}`;
}

function pageraadgiver() {
  const A = S.advisor || { actions: [] };
  const local = MODE() === 'server';
  return `${head('Vækst · Rådgiver', 'Vækst-rådgiver', 'Hvad giver mest organisk trafik nu? Listen er regnet af et fast script ud fra jeres egne data (effekt × lethed), ikke gættet af AI. AI formulerer kun svaret, når du spørger.')}
  <h2 class="sec">Næste bedste skridt ${A.example ? EKS : prov('udledt', 'Regnet af lib/advisor.mjs ud fra scanning, Search Console, plan og AI-synlighed')}</h2>
  ${advisorBlock(10)}
  <h2 class="sec">Spørg rådgiveren</h2>
  <form class="card white form" id="advForm" autocomplete="off">
    <label class="f">Dit spørgsmål <span class="hint">Fx "Hvad skal vi skrive om i januar?" eller "Hvorfor falder klikkene på leasing?"</span><textarea class="in" name="q" maxlength="500" required ${local ? '' : 'disabled'}>${esc(advQ)}</textarea></label>
    <div class="row">${local ? `<button class="btn" type="submit" ${advBusy ? 'disabled' : ''}>${advBusy ? 'Tænker…' : 'Spørg'}</button>` : '<button class="btn" type="submit" disabled aria-describedby="adv-why">Spørg</button><p class="why-off" id="adv-why">Virker kun, når dashboardet kører lokalt (npm start).</p>'}<span class="small muted">Rådgiveren foreslår kun. Nye søgeord, konkurrenter eller tone bliver et forslag i handlingsloggen, som et menneske godkender.</span></div>
  </form>
  <div aria-live="polite">${advAnswer}</div>`;
}

/* ---------------- Social & lokal ---------------- */

let socialTab = 'traade';
function pagesocial() {
  const so = S.social || { threads: [], drafts: [], posts: [] };
  const gb = S.gbp || { posts: [], replies: [], reviews: [] };
  const mp = S.maps || { results: [] };
  const tab = (id, label) => `<button role="tab" id="st-${id}" aria-controls="stp" aria-selected="${socialTab === id}" data-act="social-tab" data-v="${id}">${label}</button>`;
  const exNote = (x, what) => (x.example ? `<p class="note eks"><strong>EKSEMPELDATA.</strong> ${esc(x.note || `${what} er ikke forbundet endnu.`)}</p>` : '');
  const copyBtn = (text) => `<button class="btn quiet sm" type="button" data-act="copy" data-text="${esc(text)}">Kopiér</button>`;
  const draftFor = (id) => (so.drafts || []).find((d) => d.thread_id === id);
  let body = '';
  if (socialTab === 'traade') {
    body = `${exNote(so, 'Google-søgning via DataForSEO')}
    <p class="small muted">Tråde på Reddit og Quora om det, I sælger. Fundet via Google-søgning (ikke Reddits API). AI-svar henter ofte herfra. Vi skriver et ærligt udkast med "Jeg arbejder hos …", og I poster selv. Intet sendes automatisk.</p>
    ${(so.threads || []).length ? (so.threads || []).map((t) => { const d = draftFor(t.id); return `<details class="finding"><summary><span class="tag info">${esc(t.site)}</span><span><b>${esc(t.title)}</b> <span class="small muted">· søgning: ${esc(t.query)}</span></span><span>${so.example ? EKS : prov('set', 'Google via DataForSEO')}</span></summary><div class="body"><p class="small"><a href="${esc(t.url)}" rel="noopener noreferrer" target="_blank">${esc(t.url)}</a></p>${t.snippet ? `<p class="small muted">${esc(t.snippet)}</p>` : ''}${d ? `<h3>Udkast til svar <span class="tag neutral">kladde</span></h3><pre class="ev">${esc(d.text)}</pre><div class="row">${copyBtn(d.text)}<span class="small muted">Bruger fakta: ${esc((d.uses_facts || []).join(', ') || 'ingen')}</span></div>` : '<p class="small muted">Intet udkast endnu.</p>'}</div></details>`; }).join('') : '<p class="empty">Ingen tråde fundet endnu.</p>'}`;
  }
  if (socialTab === 'opslag') {
    const posts = so.posts || [];
    body = `${exNote({ example: so.example || posts.some((p) => p.example), note: 'Opslag laves først ud fra godkendte artikler. Her vises et eksempel.' }, '')}
    <p class="small muted">Hver godkendt artikel bliver til et Instagram- og et Facebook-opslag med et kort i kundens brandfarver. Kopiér og post selv.</p>
    ${posts.length ? `<div class="grid g2">${posts.map((p) => `<div class="card white"><h3>${esc(p.article_title || 'Opslag')}</h3>${p.svg ? `<div class="preview-box">${p.svg}</div>` : ''}<p class="k" style="margin-top:12px">Instagram</p><pre class="ev">${esc(p.instagram?.caption || '')}</pre>${copyBtn(p.instagram?.caption || '')}<p class="k" style="margin-top:12px">Facebook</p><pre class="ev">${esc(p.facebook?.caption || '')}</pre>${copyBtn(p.facebook?.caption || '')}</div>`).join('')}</div>` : '<p class="empty">Ingen opslag endnu. De laves, når en artikel er godkendt.</p>'}`;
  }
  if (socialTab === 'google') {
    body = `${exNote(gb, 'Google Business Profile')}
    <p class="small muted">Opslag og svar på anmeldelser som kladder. Skrivning til profilen er slukket (gbp_write=false) og kræver Googles godkendelse af API-adgang (ca. 14 dage).</p>
    <h3>Anmeldelser og udkast til svar</h3>
    ${(gb.reviews || []).length ? (gb.reviews || []).map((r) => { const rep = (gb.replies || []).find((x) => x.review_id === r.id); return `<div class="card white" style="margin-bottom:10px"><div class="row"><b>${esc(r.author || 'Anmelder')}</b><span class="tag ${r.stars <= 2 ? 'high' : r.stars === 3 ? 'medium' : 'ok'}">${'★'.repeat(Math.max(0, Math.min(5, Number(r.stars) || 0)))}</span><span class="spacer"></span><span class="small muted">${esc(dateDa(r.date))}</span></div><p class="small">${esc(r.text || '')}</p>${rep ? `<p class="k">Udkast til svar</p><pre class="ev">${esc(rep.text)}</pre>${copyBtn(rep.text)}` : ''}</div>`; }).join('') : '<p class="empty">Ingen anmeldelser hentet.</p>'}
    <h3 style="margin-top:16px">Opslag til profilen</h3>
    ${(gb.posts || []).length ? (gb.posts || []).map((p) => `<div class="card white" style="margin-bottom:10px"><pre class="ev">${esc(p.summary)}</pre><div class="row">${copyBtn(p.summary)}${p.url ? `<span class="small muted mono">${esc(p.url)}</span>` : ''}</div></div>`).join('') : '<p class="empty">Ingen opslag endnu.</p>'}
    <div class="row" style="margin-top:12px">${disabledBtn('Send til Google-profilen', 'Slukket: gbp_write=false. I kopierer og poster selv.', 'gbpSend')}</div>`;
  }
  if (socialTab === 'maps') {
    body = `${exNote(mp, 'Google Maps-placering via DataForSEO')}
    <p class="small muted">Hvor I står i Google Maps / det lokale kort for lokale søgninger. Prisen pr. måling er ikke slået op, så live er spærret (maps_rank=false).</p>
    ${(mp.results || []).length ? `<div class="table-wrap"><table><thead><tr><th>Søgning</th><th>Område</th><th class="num">Placering ${mp.example ? EKS : prov('set', 'DataForSEO Maps')}</th><th>Foran jer</th></tr></thead><tbody>${mp.results.map((r) => `<tr><td>${esc(r.keyword)}</td><td class="small">${esc(r.location || '')}</td><td class="num">${r.position == null ? 'ikke i top 20' : num(Number(r.position), 0)}</td><td class="small">${esc((r.ahead || []).slice(0, 3).join(', '))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Ingen målinger endnu.</p>'}`;
  }
  return `${head('Vækst · Social & lokal', 'Social & lokal', 'Reddit og Quora, opslag til sociale medier og jeres Google-profil. Alt er kladder: et menneske poster.')}
  <div class="tabs" role="tablist" aria-label="Kanal">${tab('traade', 'Reddit & Quora')}${tab('opslag', 'Opslag')}${tab('google', 'Google-profil')}${tab('maps', 'Google Maps')}</div>
  <div role="tabpanel" id="stp" aria-labelledby="st-${socialTab}">${body}</div>`;
}

let connOpen = null;
let wpResult = '';
const wpDraft = { siteUrl: '', username: '' }; // aldrig adgangskoden
let gResult = '';
function pageforbindelser() {
  const cs = S.connections.map((c) => (c.id === 'google' && S.live?.gsc ? { ...c, status: S.live.gsc.ok ? 'Search Console forbundet (kun læsning)' : c.status } : c));
  const local = MODE() === 'server';
  const card = (c) => {
    const open = connOpen === c.id;
    let flow = '';
    if (open && c.id === 'google') {
      flow = `<h3 style="margin-top:6px">Sådan forbinder du Google</h3><ol class="steps">${c.steps.map((s, i) => `<li class="${i === 1 ? 'cur' : ''}">${esc(s)}</li>`).join('')}</ol>
      <p class="small" style="margin:10px 0 4px"><b>Vi beder kun om læseadgang:</b></p><ul>${c.scopes.map((s) => `<li><span class="scope">${esc(s.scope.split('/').pop())}</span> ${esc(s.what)}</li>`).join('')}</ul>
      <p class="small" style="margin:10px 0 4px"><b>Det gør vi ikke:</b></p><ul>${c.we_do_not.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="small muted">${esc(c.requirements)}</p>
      ${local ? `<button class="btn" type="button" data-act="g-connect">Fortsæt til Google</button>` : `<button class="btn" type="button" disabled aria-describedby="g-why">Fortsæt til Google</button><p class="why-off" id="g-why">Virker kun, når dashboardet kører lokalt (npm start).</p>`}
      <div aria-live="polite">${gResult}</div>`;
    }
    if (open && c.id === 'wordpress') {
      flow = `<form class="form" id="wpForm" autocomplete="off" novalidate>
        <label class="f">Site-URL<input class="in" name="siteUrl" type="url" inputmode="url" placeholder="https://eksempel.dk" value="${esc(wpDraft.siteUrl)}" required></label>
        <label class="f">Brugernavn<input class="in" name="username" autocomplete="off" value="${esc(wpDraft.username)}" required></label>
        <label class="f">Application password <span class="hint">Oprettes af en administrator under Brugere → Profil. Bruges kun i hukommelsen til ét læse-kald og gemmes aldrig.</span><input class="in" name="appPassword" type="password" autocomplete="new-password" required></label>
        <p class="small muted">Testen laver ét kald: <span class="scope">GET /wp-json/wp/v2/users/me</span>. ${esc(c.publish)}</p>
        ${local ? '<button class="btn" type="submit">Test forbindelsen</button>' : '<button class="btn" type="submit" disabled aria-describedby="wp-why">Test forbindelsen</button><p class="why-off" id="wp-why">Virker kun lokalt (npm start). Preview-siden sender ingen formularer.</p>'}
      </form><div aria-live="polite">${wpResult}</div>`;
    }
    if (open && !['google', 'wordpress'].includes(c.id)) flow = `<p class="small">${esc(c.requirements)}</p>`;
    return `<div class="card white conn" id="conn-${esc(c.id)}"><div class="row"><h3 style="margin:0">${esc(c.name)}</h3><span class="spacer"></span><span class="tag ${/forbundet \(|^klar/.test(c.status) ? 'ok' : /^(nøgle|login)/.test(c.status) ? 'medium' : 'off'}">${esc(c.status)}</span></div>
      <div><p class="small" style="margin:0 0 4px"><b>Låser op:</b></p><ul>${c.unlocks.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></div>
      ${!open ? `<p class="small muted" style="margin:0">${esc(c.requirements)}</p>` : ''}
      ${c.price ? `<p class="small" style="margin:0"><b>Pris:</b> ${esc(c.price)}</p>` : ''}
      <div class="row"><button class="btn ${open ? 'ghost' : ''} sm" type="button" data-act="conn-toggle" data-id="${esc(c.id)}" aria-expanded="${open}">${open ? 'Luk' : 'Forbind'}</button></div>
      ${flow}</div>`;
  };
  return `${head('Opsætning · Forbindelser', 'Forbindelser', 'Hver kilde forbindes trin for trin. Indtil da står den som "ikke forbundet", og tallene der afhænger af den er eksempeldata.')}
  ${local ? '' : '<p class="note"><strong>Statisk preview.</strong> Forbind-knapperne virker kun, når dashboardet kører lokalt med <span class="mono">npm start</span>.</p>'}
  <div class="grid g2">${cs.map(card).join('')}</div>`;
}

function pageabonnement() {
  const u = S.usage;
  const sum = u.summary.find((x) => x.customer === 'storgaard') || { calls: 0, cost_dkk: 0, cache_hits: 0, unknown_cost_calls: 0, by_task: {} };
  const pct = Math.min(100, (sum.cost_dkk / u.budget_dkk) * 100);
  const c = S.cost;
  return `${head('Opsætning · Abonnement & forbrug', 'Abonnement & forbrug', 'Prisforslag til afprøvning og det faktiske AI-forbrug pr. kunde.')}
  <div class="grid g3">${S.packages.map((p) => `<div class="card white pkg"><p class="k">${esc(p.name)} <span class="tag medium">forslag til afprøvning</span></p><div class="price">${nf.format(p.price_dkk)} kr</div><p class="small muted">pr. måned ekskl. moms</p><ul>${p.includes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul><p class="small muted" style="margin-top:10px">Modelleret AI-omkostning: ${esc(p.cost_note)}</p></div>`).join('')}</div>
  <p class="small muted" style="margin-top:8px">Priserne er forslag fra docs/07, ikke endelige. SEO.AI sælger automatisk SEO-indhold til 1.000 kr/md (docs/08).</p>

  <h2 class="sec">AI-forbrug denne måned ${u.demo ? EKS : prov('set', 'Læst fra data/usage.jsonl')}</h2>
  ${u.demo ? `<p class="note eks"><strong>EKSEMPELDATA.</strong> data/usage.jsonl har ingen live-kald endnu${u.mock_calls ? ` (${u.mock_calls} mock-kald registreret, de koster 0 kr)` : ''}. Tallene herunder er opfundne for at vise opbygningen.</p>` : ''}
  <div class="grid g4"><div class="card white"><p class="k">Kald</p><div class="big">${sum.calls}</div></div><div class="card white"><p class="k">Cache-hits</p><div class="big">${sum.cache_hits}<small> betalt 0 kr</small></div></div><div class="card white"><p class="k">Forbrug</p><div class="big">${kr(sum.cost_dkk, 2)}</div><p class="small muted" style="margin-top:6px">Kurs ${num(S.prices.usd_to_dkk, 2)} kr/USD (skøn)</p></div><div class="card white"><p class="k">Ukendt pris</p><div class="big">${sum.unknown_cost_calls}<small> kald</small></div><p class="small muted" style="margin-top:6px">ESTIMATE_UNKNOWN: billedpris ikke slået op</p></div></div>
  <div class="card white" style="margin-top:16px"><div class="row"><b>Budgetloft</b><span class="spacer"></span><span class="mono">${kr(sum.cost_dkk, 2)} af ${kr(u.budget_dkk)}</span></div><div class="bar ${pct > 80 ? 'warn' : ''}" style="margin-top:8px" role="progressbar" aria-valuemin="0" aria-valuemax="${u.budget_dkk}" aria-valuenow="${num(sum.cost_dkk, 2)}" aria-label="Brugt af budgetloft"><i style="width:${pct}%"></i></div><p class="small muted" style="margin-top:8px">Når loftet nås, stopper nye AI-kald for kunden resten af måneden (config/budget.json, skøn).</p></div>
  <h2 class="sec">Betalte datakilder denne måned</h2>
  <div class="grid g2">${(u.sources || []).map((s) => { const p = s.cap_dkk ? Math.min(100, (s.spent_dkk / s.cap_dkk) * 100) : 0; return `<div class="card white"><div class="row"><b>${esc({ dataforseo: 'DataForSEO', ai_visibility: 'AI-synlighed' }[s.source] || s.source)}</b><span class="spacer"></span><span class="mono">${kr(s.spent_dkk, 2)} af ${kr(s.cap_dkk)}</span></div><div class="bar ${p > 80 ? 'warn' : ''}" style="margin-top:8px" role="progressbar" aria-valuemin="0" aria-valuemax="${s.cap_dkk}" aria-valuenow="${num(s.spent_dkk, 2)}" aria-label="Brugt af loft"><i style="width:${p}%"></i></div></div>`; }).join('')}</div>
  <p class="small muted" style="margin-top:8px">Kun live-kald tæller. Loft pr. kunde pr. måned i config/budget.json (data_sources). Search Console og PageSpeed er gratis.</p>
  <h2 class="sec">Seneste kald</h2>
  <div class="table-wrap"><table><thead><tr><th>Tid</th><th>Opgave</th><th>Model</th><th class="num">Tokens ind/ud</th><th class="num">Pris</th><th>Note</th></tr></thead><tbody>${u.rows.slice().reverse().map((r) => `<tr><td class="mono small">${esc(r.ts.slice(0, 16).replace('T', ' '))}</td><td>${esc(r.task)}</td><td class="mono small">${esc(r.model)}</td><td class="num">${nf.format(r.input_tokens || 0)} / ${nf.format(r.output_tokens || 0)}</td><td class="num">${r.cost_dkk == null ? 'ukendt' : kr(r.cost_dkk, 2)}</td><td class="small">${r.cache_hit ? '<span class="tag ok">cache</span>' : ''} ${r.estimate_flag ? `<span class="tag medium">${esc(r.estimate_flag)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>

  <h2 class="sec">Omkostningsmodel ${prov('udledt', 'Skøn fra scripts/cost.py')}</h2>
  <div class="grid g3"><div class="card white"><p class="k">Pr. artikel</p><div class="big">${num(c.per_article_dkk.low, 1)}–${num(c.per_article_dkk.high, 1)}<small> kr</small></div></div><div class="card white"><p class="k">12 artikler/md + måling</p><div class="big">${c.month_12_dkk.low}–${c.month_12_dkk.high}<small> kr</small></div></div><div class="card white"><p class="k">30 artikler/md + måling</p><div class="big">${c.month_30_dkk.low}–${c.month_30_dkk.high}<small> kr</small></div></div></div>
  <p class="small muted" style="margin-top:8px">${esc(c.note)} Priser verificeret ${esc(S.prices.verified_at)} (${esc(S.prices.source)}).</p>`;
}

const factChoice = {};
function pageindstillinger() {
  const c = S.customer;
  const f = S.features;
  const flags = Object.entries(f).filter(([k]) => !k.startsWith('_'));
  const flagDa = { wordpress_publish: 'Udgiv til WordPress', wordpress_write_fixes: 'Skriv rettelser til WordPress', auto_fix_t2: 'Automatiske småfejl (T2)', image_generation: 'AI-billeder', gbp_write: 'Skriv til Google Business Profile', outreach_send: 'Send henvendelser', save_brand_approval: 'Gem godkendelse af brand-kit', save_facts_from_ui: 'Gem faktafil fra dashboardet', firecrawl_fetch: 'Hent brand-kit via Firecrawl' };
  return `${head('Opsætning · Indstillinger', 'Indstillinger', 'Skrivestil, godkendelsesniveau, faktafil og funktionsflag for kunden. Preview gemmer intet.')}
  <div class="grid g2" style="align-items:start">
    <div class="card white form"><h3>Skrivestil og tone</h3>
      <label class="f">Tone <span class="hint">Udkast. Kunden godkender.</span><textarea class="in" id="tone">${esc(c.writing.tone)}</textarea></label>
      <p class="small" style="margin:0"><b>Undgå:</b> ${c.writing.avoid.map(esc).join(' · ')}</p>
      <p class="small muted" style="margin:0">Stemmeprøver: ${c.writing.voice_samples.length ? c.writing.voice_samples.length : 'ingen endnu (3-5 af kundens egne tekster)'}.</p>
    </div>
    <fieldset class="card white form" style="margin:0"><legend class="sr">Godkendelsesniveau</legend><h3>Godkendelsesniveau</h3>
      ${[['T0', 'Observér: kun målinger, intet foreslås'], ['T1', 'Foreslå: alt godkendes af et menneske'], ['T2', 'Automatisk: små godkendte rettelser (slukket)']].map(([v, l]) => `<label class="row" style="gap:10px"><input type="radio" name="lvl" value="${v}" ${c.approval_level === v ? 'checked' : ''} ${v === 'T2' ? 'disabled' : ''}> <span><b>${v}</b> ${esc(l)}</span></label>`).join('')}
      <p class="small muted" style="margin:0">Udgivelse kræver altid et menneskes ja, uanset niveau.</p>
    </fieldset>
  </div>
  <h2 class="sec">Faktafil</h2>
  <p class="muted">Kun påstande med status <b>godkendt</b> må bruges i tekster. Sig ja eller nej til hver. Et ja kræver også en kilde-URL. Preview gemmer ikke (save_facts_from_ui=false).</p>
  <div class="table-wrap"><table><thead><tr><th>Id</th><th>Påstand</th><th>Status</th><th>Note</th><th>Dit svar</th></tr></thead><tbody>${S.facts.facts.map((x) => `<tr><td class="mono small">${esc(x.id)}</td><td>${esc(x.text)}</td><td><span class="tag ${x.status === 'godkendt' ? 'ok' : 'neutral'}">${esc(x.status)}</span></td><td class="small muted">${esc(x.note || '')}</td><td><div class="row" role="group" aria-label="Svar for ${esc(x.id)}" style="gap:4px;flex-wrap:nowrap"><button class="btn sm ${factChoice[x.id] === 'ja' ? '' : 'ghost'}" type="button" data-act="fact" data-id="${esc(x.id)}" data-v="ja" aria-pressed="${factChoice[x.id] === 'ja'}">Ja</button><button class="btn sm ${factChoice[x.id] === 'nej' ? '' : 'ghost'}" type="button" data-act="fact" data-id="${esc(x.id)}" data-v="nej" aria-pressed="${factChoice[x.id] === 'nej'}">Nej</button></div></td></tr>`).join('')}</tbody></table></div>
  <div class="row" style="margin-top:12px">${disabledBtn('Gem svar', 'Slukket i preview (save_facts_from_ui=false). Svar forsvinder ved genindlæsning.', 'factSave')}</div>
  <h2 class="sec">Funktionsflag</h2>
  <p class="muted">Alt der gemmer hos kunden, udgiver, sender eller koster pr. kald, er slukket, indtil Lasse har sagt ja og prøvet det på en sag han selv har valgt. Ændres kun i <span class="mono">config/features.json</span>.</p>
  <div class="table-wrap"><table><thead><tr><th>Funktion</th><th>Flag</th><th>Status</th></tr></thead><tbody>${flags.map(([k, v]) => `<tr><td>${esc(flagDa[k] || k)}</td><td class="mono small">${esc(k)}</td><td><span class="tag ${v ? 'on' : 'off'}">${v ? 'tændt' : 'slukket'}</span></td></tr>`).join('')}</tbody></table></div>`;
}

let wStep = 0;
function pagekomigang() {
  const ob = S.customer.onboarding;
  const steps = [
    ['Sæt adressen', ob.url_set, `<p>Adressen på sitet: <span class="mono">${esc(S.customer.url)}</span></p><label class="f">Adresse<input class="in" value="${esc(S.customer.url)}" readonly aria-readonly="true"></label><p class="small muted">Systemet læser selv sitet og spørger kun om det, det ikke kan finde.</p>`],
    ['Hent brand-kit', ob.brand_fetched, `<p>Brand-kittet er hentet fra sidens CSS og metadata med ${Math.round((S.brand.confidence || 0) * 100)} % sikkerhed (værktøjets vurdering).</p><div class="row">${['primary', 'secondary', 'background', 'text'].map((k) => S.brand.colors[k]?.value ? `<span class="val"><span aria-hidden="true" style="width:22px;height:22px;border-radius:6px;background:${esc(S.brand.colors[k].value)};border:1px solid var(--line)"></span><span class="mono small">${esc(S.brand.colors[k].value)}</span></span>` : '').join('')}<span class="mono small">${esc(S.brand.fonts.heading?.value || '')}</span></div><p style="margin-top:12px"><a href="#/billeder">Se hele kittet og godkend</a></p>`],
    ['Godkend fakta', ob.facts_approved, `<p>${S.facts.facts.length} påstande venter. Ingen er godkendt, så tekster må ikke sige noget om virksomheden endnu.</p><a class="btn sm" href="#/indstillinger">Gå til faktafilen</a>`],
    ['Forbind Google', ob.google_connected, `<p>Search Console og Analytics med læseadgang. Kræver et Google Cloud-projekt og en OAuth-klient, som Lasse opretter.</p><a class="btn sm" href="#/forbindelser?c=google">Gå til forbindelsen</a>`],
    ['Se første plan', ob.plan_seen, `<p>${S.plan.items.length} emner er foreslået, sorteret efter forretningsværdi. Volumen og sværhed er eksempeldata, indtil en datakilde er valgt.</p><a class="btn sm" href="#/planlaegger">Åbn planen</a>`],
  ];
  return `${head('Opsætning · Kom i gang', 'Kom i gang', 'Fem trin fra adresse til første plan.')}
  <div class="wizard"><ol class="wsteps">${steps.map(([t, done], i) => `<li><button type="button" data-act="wstep" data-i="${i}" ${i === wStep ? 'aria-current="step"' : ''}><span class="n ${done ? 'done' : ''}" aria-hidden="true">${done ? '✓' : i + 1}</span><span><b>${esc(t)}</b><br><span class="small muted">${done ? 'Gjort' : 'Mangler'}</span></span></button></li>`).join('')}</ol>
  <div class="card white"><p class="eyebrow">Trin ${wStep + 1} af ${steps.length}</p><h2 class="sec" style="margin-top:0">${esc(steps[wStep][0])}</h2>${steps[wStep][2]}<div class="row" style="margin-top:18px"><button class="btn ghost sm" type="button" data-act="wstep" data-i="${Math.max(0, wStep - 1)}" ${wStep === 0 ? 'disabled' : ''}>Forrige</button><span class="spacer"></span><button class="btn sm" type="button" data-act="wstep" data-i="${Math.min(steps.length - 1, wStep + 1)}" ${wStep === steps.length - 1 ? 'disabled' : ''}>Næste trin</button></div></div></div>`;
}

/* ---------------- Ny kunde (onboarding, docs/11 og docs/12) ---------------- */

// Trinene skal matche STEPS i lib/onboarding.mjs. Vægtene styrer 0-100 %-måleren (rigtigt fremskridt, ikke et ur).
const OB_STEPS = [['address', 'Tjekker adressen'], ['page', 'Henter forsiden'], ['sitemap', 'Læser sitemap'], ['pages', 'Gennemgår undersider'], ['brand', 'Finder farver, skrift og logo'], ['profile', 'Finder virksomhed og ydelser'], ['health', 'Tjekker sidens sundhed'], ['competitors', 'Finder konkurrenter']];
const OB_WEIGHT = { address: 4, page: 10, sitemap: 8, pages: 48, brand: 8, profile: 8, health: 12, competitors: 2 };
const ob = { url: '', running: false, steps: {}, summary: null, error: '', example: false, es: null, timers: [], t0: 0, pct: 0, shown: 0, scene: 'idle', cards: 0, bg: null, bgTimer: null };
const OB_STATE = { venter: ['venter', 'Venter'], 'kører': ['run', 'Kører'], 'færdig': ['done', 'Færdig'], fejl: ['fail', 'Fejl'], 'sprunget over': ['skip', 'Sprunget over'] };
const KIND_DA = { bil: 'Bil', biler: 'Biler', ydelse: 'Ydelse', artikel: 'Artikel', kontakt: 'Kontakt', om: 'Om', jura: 'Jura', forside: 'Forside', andet: 'Side' };
const SEV_DA = { 'høj': 'Høj', middel: 'Middel', lav: 'Lav' };

function obStepHtml([id, label]) {
  const s = ob.steps[id] || { state: 'venter' };
  const [cls, word] = OB_STATE[s.state] || OB_STATE.venter;
  const detail = s.count != null && s.detail
    ? esc(s.detail).replace(esc(nf.format(s.count)), `<b class="cnt" data-to="${Number(s.count)}">${s.fresh ? 0 : esc(nf.format(s.count))}</b>`)
    : esc(s.detail || '');
  return `<li class="obs ${cls}" data-step="${id}"><span class="obs-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><circle class="ring" cx="12" cy="12" r="9"/><path class="tick" d="M7.5 12.5l3 3 6-6.5"/><path class="cross" d="M8.5 8.5l7 7M15.5 8.5l-7 7"/><path class="dash" d="M8 12h8"/></svg></span><span class="obs-txt"><b>${esc(label)}</b><span class="obs-detail">${detail || (s.state === 'kører' ? 'Arbejder …' : '')}</span></span><span class="obs-state">${word}</span></li>`;
}

// Fremskridt i procent ud fra trinenes vægte. Kørende trin tæller 30 %, undersider tæller pr. side.
function obPercent() {
  if (ob.summary) return 100;
  let p = 0;
  for (const [id] of OB_STEPS) {
    const s = ob.steps[id];
    if (!s) continue;
    if (s.state === 'færdig' || s.state === 'sprunget over') p += OB_WEIGHT[id];
    else if (s.state === 'kører') p += OB_WEIGHT[id] * (id === 'pages' && s.progress ? Math.min(1, s.progress.i / Math.max(1, s.progress.n)) : 0.3);
  }
  return Math.min(99, Math.floor(p));
}

function obMeter() {
  ob.pct = obPercent();
  const bar = document.getElementById('obBar');
  const meter = document.getElementById('obMeter');
  if (bar) bar.style.transform = `scaleX(${ob.pct / 100})`;
  if (meter) meter.setAttribute('aria-valuenow', String(ob.pct));
  const out = document.getElementById('obPct');
  if (!out) return;
  if (reduceMotion()) { ob.shown = ob.pct; out.textContent = ob.pct; return; }
  if (ob.meterRaf) return;
  const tick = () => {
    const d = ob.pct - ob.shown;
    ob.shown = Math.abs(d) < 0.6 ? ob.pct : ob.shown + d * 0.12;
    out.textContent = Math.round(ob.shown);
    ob.meterRaf = ob.shown === ob.pct ? null : requestAnimationFrame(tick);
  };
  ob.meterRaf = requestAnimationFrame(tick);
}

// Opdaterer kun det ene trin, så kun dets animation spiller.
function obUpdateStep(e) {
  const prev = ob.steps[e.step];
  ob.steps[e.step] = { ...prev, ...e };
  if (e.progress) ob.steps[e.step].detail = `${nf.format(e.progress.i)} af ${nf.format(e.progress.n)} sider`;
  sceneUpdate(e);
  obMeter();
  const li = document.querySelector(`[data-step="${e.step}"]`);
  if (!li) return;
  if (e.progress && prev?.state === 'kører') { const d = li.querySelector('.obs-detail'); if (d) d.textContent = ob.steps[e.step].detail; return; }
  ob.steps[e.step].fresh = true;
  li.outerHTML = obStepHtml(OB_STEPS.find(([id]) => id === e.step));
  const cnt = document.querySelector(`[data-step="${e.step}"] .cnt`);
  ob.steps[e.step].fresh = false;
  if (cnt) countUp(cnt);
}

function countUp(el, dur) {
  const to = Number(el.dataset.to) || 0;
  if (reduceMotion() || to === 0) { el.textContent = nf.format(to); return; }
  const t0 = performance.now(), d = dur || Math.min(1100, 300 + to * 12);
  const tick = (t) => { const p = Math.min(1, (t - t0) / d); el.textContent = nf.format(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

/* ---------- Scenen ---------- */
// Pynt oven på trinlisten (aria-hidden), så skærmlæsere kun får trinlisten og procenten.
// Alt, der vises, kommer fra scriptet: rigtige adresser, rigtigt screenshot, rigtige farver og tal.

const LOCK = '<svg class="lock" viewBox="0 0 24 24"><rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path class="shackle" d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';
const HEART = '<svg class="heart" viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>';
const PIPETTE = '<svg class="pip" viewBox="0 0 24 24"><path d="M14.5 4.5l5 5M16.2 6.2l2.6-2.6a1.8 1.8 0 0 1 2.6 2.6l-2.6 2.6M13 8l3 3-7.5 7.5H5.5v-3z"/></svg>';

function stageHtml() {
  const host = ob.steps.address?.data?.host || ob.url.replace(/^https?:\/\//, '').replace(/\/$/, '') || 'dinside.dk';
  return `<div class="stage" id="obStage" data-state="${ob.running ? 'run' : ob.error ? 'fail' : ob.summary ? 'done' : 'idle'}" data-scene="${ob.summary ? 'health' : ob.scene}" aria-hidden="true">
    <div class="st-chrome"><span class="st-dots"><i></i><i></i><i></i></span><span class="st-url">${ob.steps.address?.state === 'færdig' ? LOCK : ''}<span id="stUrl">${esc(host)}</span></span><span class="st-live"><i></i>${ob.running ? 'Læser' : ob.summary ? 'Læst' : 'Klar'}</span></div>
    <div class="st-view" id="stView">
      <div class="sc sc-idle"><div class="idle-orb"></div><p>Her kan du følge med, mens vi læser siden</p></div>
      <div class="sc sc-address" id="scAddress"></div>
      <div class="sc sc-page" id="scPage"></div>
      <div class="sc sc-sitemap" id="scSitemap"></div>
      <div class="sc sc-pages" id="scPages"></div>
      <div class="sc sc-brand" id="scBrand"></div>
      <div class="sc sc-profile" id="scProfile"></div>
      <div class="sc sc-health" id="scHealth"></div>
    </div></div>`;
}

function setScene(name) {
  ob.scene = name;
  const st = document.getElementById('obStage');
  if (st) st.dataset.scene = name;
}

function scramble(el, text, ms = 900) {
  if (reduceMotion()) { el.textContent = text; return; }
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789./-';
  const t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / ms);
    const fixed = Math.floor(text.length * p);
    el.textContent = text.slice(0, fixed) + Array.from(text.slice(fixed), (c) => (c === '.' ? '.' : chars[(Math.random() * chars.length) | 0])).join('');
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function typeInto(el, text, cps = 38) {
  if (reduceMotion()) { el.textContent = text; return; }
  let i = 0;
  const step = () => { i = Math.min(text.length, i + 1); el.textContent = text.slice(0, i); if (i < text.length) ob.timers.push(setTimeout(step, 1000 / cps)); };
  step();
}

function sceneUpdate(e) {
  const d = e.data || {};
  const $ = (id) => document.getElementById(id);
  if (!document.getElementById('obStage')) return;

  if (e.step === 'address') {
    const el = $('scAddress');
    if (e.state === 'kører') {
      setScene('address');
      el.innerHTML = `<div class="hs"><span class="hs-ring r1"></span><span class="hs-ring r2"></span><span class="hs-ring r3"></span><span class="hs-core">${LOCK}</span></div><p class="hs-host mono" id="hsHost">&nbsp;</p><p class="hs-sub">Slår adressen op og tjekker forbindelsen</p>`;
      // Venter, til den flyvende URL er landet, og skriver den så ind i adresselinjen.
      const u = $('stUrl');
      const land = Math.max(0, (ob.flyUntil || 0) - performance.now());
      if (u) { u.textContent = ''; ob.timers.push(setTimeout(() => typeInto(u, ob.url.replace(/^https?:\/\//, '').replace(/\/$/, '')), land)); }
    } else if (e.state === 'færdig') {
      el.classList.add('ok');
      scramble($('hsHost'), d.host || '');
      el.querySelector('.hs-sub').textContent = d.https === false ? 'Forbindelse oprettet (uden https)' : 'Sikker forbindelse · https';
      const url = document.querySelector('#obStage .st-url');
      if (url && !url.querySelector('.lock')) url.insertAdjacentHTML('afterbegin', LOCK);
    }
  }

  if (e.step === 'page') {
    const el = $('scPage');
    if (e.state === 'kører') {
      setScene('page');
      el.innerHTML = `<div class="pg-load"><span class="pg-line"></span><div class="pg-skel"><i style="width:30%;height:14px"></i><i style="width:64%;height:34px;margin-top:22px"></i><i style="width:48%"></i><i style="width:100%;height:120px;margin-top:16px"></i></div></div>`;
    } else if (e.state === 'færdig') {
      ob.shot = d.shot || null;
      el.innerHTML = d.shot
        ? `<figure class="pg-shot"><img alt="" src="${esc(d.shot)}" decoding="async"><span class="pg-scan"></span>${d.shot_kind === 'og' ? '<figcaption class="pg-note">Delingsbillede, ikke screenshot</figcaption>' : ''}</figure><div class="pg-cap"><span class="pg-fav">${esc(((d.host || '?').replace(/^www\./, '')[0] || '?').toUpperCase())}</span><b id="pgTitle"></b></div>`
        : `<div class="pg-load done"><div class="pg-skel"><i style="width:30%;height:14px"></i><i style="width:64%;height:34px;margin-top:22px"></i></div><p class="pg-none">Intet billede: ingen browser fundet på maskinen</p></div><div class="pg-cap"><span class="pg-fav">${esc(((d.host || '?')[0] || '?').toUpperCase())}</span><b id="pgTitle"></b></div>`;
      const img = el.querySelector('img');
      const go = () => { el.querySelector('.pg-shot')?.classList.add('in'); typeInto($('pgTitle'), d.title || 'Uden titel', 60); };
      if (img) { img.onload = go; img.onerror = go; if (img.complete) go(); } else go();
    }
  }

  if (e.step === 'sitemap') {
    const el = $('scSitemap');
    if (e.state === 'kører') {
      setScene('sitemap');
      el.innerHTML = `<div class="sm-grid"></div><div class="sm-rain" id="smRain"></div><div class="sm-feed"><div class="sm-list" id="smList"></div></div><div class="sm-hud"><span class="sm-k">SITEMAP.XML</span><b class="sm-n" id="smN">0</b><span class="sm-k">sider fundet</span></div><span class="sm-sweep"></span>`;
      smRain($('smRain'), (ob.steps.address?.data?.host || ob.url) + '/sitemap.xml');
    } else if (e.state === 'færdig') {
      const urls = (d.urls || []).slice(0, 120);
      smRain($('smRain'), urls.join(' '));
      const list = $('smList');
      if (list) {
        // Adresserne er ikke hentet endnu, så der vises ingen statuskode her (kun i næste trin).
        const rows = urls.map((u) => `<span><i>${esc(u.length > 54 ? `${u.slice(0, 52)}…` : u)}</i></span>`).join('');
        list.innerHTML = rows + rows;
        list.style.setProperty('--dur', `${Math.max(6, urls.length * 0.18)}s`);
        list.classList.add('go');
      }
      const n = $('smN'); if (n) { n.dataset.to = d.total ?? e.count ?? 0; countUp(n, 1600); }
      el.classList.add('ok');
    }
  }

  if (e.step === 'pages') {
    const el = $('scPages');
    if (e.state === 'kører' && !e.progress) {
      setScene('pages');
      ob.cards = 0;
      el.innerHTML = `<div class="pp-head"><span class="mono">GENNEMGÅR SIDER</span><b><span id="ppI">0</span> / <span id="ppN">${esc(nf.format(e.n || 0))}</span></b></div><div class="pp-wall" id="ppWall"></div>`;
    } else if (e.progress) {
      setScene('pages');
      const p = e.progress;
      const wall = $('ppWall');
      if ($('ppI')) $('ppI').textContent = nf.format(p.i);
      if ($('ppN')) $('ppN').textContent = nf.format(p.n);
      if (wall) {
        const ok = p.status >= 200 && p.status < 300 ? 'ok' : p.status >= 300 && p.status < 400 ? 'warn' : 'bad';
        wall.insertAdjacentHTML('afterbegin', `<div class="pp-card"><span class="pp-dot ${ok}"></span><span class="pp-kind">${esc(KIND_DA[p.kind] || 'Side')}</span><b>${esc(p.title || p.path || '')}</b><span class="mono pp-path">${esc(p.path || '')}</span></div>`);
        const cards = wall.querySelectorAll('.pp-card');
        cards.forEach((c, i) => { if (i >= 9) c.classList.add('out'); if (i >= 12) c.remove(); });
      }
    } else if (e.state === 'færdig') {
      const head = el.querySelector('.pp-head');
      if (head) head.insertAdjacentHTML('beforeend', `<span class="pp-done">${esc(e.detail || '')}</span>`);
    }
  }

  if (e.step === 'brand') {
    const el = $('scBrand');
    if (e.state === 'kører') {
      setScene('brand');
      el.innerHTML = `<div class="br-bg">${ob.shot ? `<img alt="" src="${esc(ob.shot)}">` : ''}</div><span class="br-pip">${PIPETTE}<i class="br-drop"></i></span><div class="br-tray"><div class="br-pal" id="brPal"></div><div class="br-font" id="brFont"></div><div class="br-logo" id="brLogo"></div></div>`;
    } else if (e.state === 'færdig') {
      el.classList.add('ok');
      const pal = $('brPal');
      if (pal) pal.innerHTML = (d.colors || []).map((c, i) => `<span class="br-sw" style="--c:${esc(c.hex)};--i:${i}"><i></i><span class="mono">${esc(c.hex)}</span></span>`).join('') || '<span class="muted small">Ingen farver fundet</span>';
      if (d.google_url && /^https:\/\/fonts\.googleapis\.com\//.test(d.google_url) && !document.querySelector(`link[data-cf="${CSS.escape(d.font || '')}"]`)) document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" data-cf="${esc(d.font || '')}" href="${esc(d.google_url)}">`);
      const f = $('brFont');
      // Skriftnavnet kommer fra sitets CSS: kun bogstaver, tal, mellemrum og bindestreg må komme med i style.
      const fontSafe = String(d.font || '').replace(/[^\p{L}\p{N} \-]/gu, '');
      if (f) f.innerHTML = `<b style="font-family:'${fontSafe}',var(--body)">Aa</b><span><span class="mono">SKRIFT</span>${esc(d.font || 'ikke fundet')}</span>`;
      const l = $('brLogo');
      if (l) l.innerHTML = d.logo ? `<span class="plate light"><img alt="" src="${esc(d.logo)}"></span><span class="plate dark"><img alt="" src="${esc(d.logo)}"></span>` : '<span class="muted small">Logo ikke fundet</span>';
    }
  }

  if (e.step === 'profile') {
    const el = $('scProfile');
    if (e.state === 'kører') {
      setScene('profile');
      el.innerHTML = `<div class="vk"><div class="vk-top"><span class="vk-logo" id="vkLogo"></span><div><b id="vkName" class="vk-name"><i class="sk"></i></b><span id="vkMeta" class="vk-meta"><i class="sk"></i></span></div></div><dl class="vk-dl" id="vkDl"></dl><p class="vk-k mono">YDELSER</p><div class="vk-offers" id="vkOffers"></div></div>`;
    } else if (e.state === 'færdig') {
      el.classList.add('ok');
      const logo = ob.steps.brand?.data?.logo;
      if ($('vkLogo')) $('vkLogo').innerHTML = logo ? `<img alt="" src="${esc(logo)}">` : `<b>${esc((d.name || '?')[0])}</b>`;
      if ($('vkName')) $('vkName').textContent = d.name || 'Navn ikke fundet';
      if ($('vkMeta')) $('vkMeta').textContent = [d.cvr ? `CVR ${d.cvr}` : '', d.address || ''].filter(Boolean).join(' · ');
      if ($('vkDl')) $('vkDl').innerHTML = [['Telefon', d.phone], ['E-mail', d.email], ['Åbent', d.hours]].filter(([, v]) => v).map(([k, v], i) => `<div style="--i:${i}"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
      if ($('vkOffers')) $('vkOffers').innerHTML = (d.offers || []).map((o, i) => `<span style="--i:${i}">${esc(o)}</span>`).join('') + (d.offers_total > (d.offers || []).length ? `<span class="more" style="--i:${(d.offers || []).length}">+${d.offers_total - d.offers.length}</span>` : '');
    }
  }

  if (e.step === 'health') {
    const el = $('scHealth');
    if (e.state === 'kører') {
      setScene('health');
      el.innerHTML = `<div class="hl-veil"></div><div class="hl-core"><div class="hl-heart">${HEART}<span class="hl-wave"></span></div><svg class="hl-ecg" viewBox="0 0 600 120" preserveAspectRatio="none"><path d="M0 60 H170 L190 60 L205 30 L220 95 L238 12 L255 104 L270 60 H600"/></svg><div class="hl-pills" id="hlPills"></div><div class="hl-scores" id="hlScores"></div><p class="hl-sub" id="hlSub">Tjekker sidens sundhed …</p></div>`;
    } else if (e.state === 'færdig') {
      el.classList.add('ok');
      const pills = $('hlPills');
      if (pills) pills.innerHTML = (d.top || []).slice(0, 6).map((f, i) => `<span class="hl-pill ${esc(f.severity === 'høj' ? 'high' : f.severity === 'middel' ? 'medium' : 'low')}" style="--i:${i}"><em>${esc(f.area === 'geo' ? 'AI' : 'SEO')}</em>${esc(f.title)}</span>`).join('');
      const sc = $('hlScores');
      if (sc) {
        sc.innerHTML = [['SEO-sundhed', d.seo], ['AI-parathed', d.geo]].map(([k, v]) => `<div class="hl-score"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27"/><circle class="arc" cx="32" cy="32" r="27" style="--p:${Math.max(0, Math.min(100, v ?? 0))}"/></svg><b class="cnt" data-to="${Number(v) || 0}">0</b><span>${k}</span></div>`).join('');
        sc.querySelectorAll('.cnt').forEach((c) => countUp(c, 1400));
        ob.timers.push(setTimeout(() => sc.classList.add('in'), 60));
      }
      const c = d.counts || {};
      if ($('hlSub')) $('hlSub').textContent = `${c['høj'] || 0} høj · ${c.middel || 0} middel · ${c.lav || 0} lav`;
    }
  }

  if (e.state === 'fejl') document.getElementById('obStage')?.classList.add('shake');
}

// Sci-fi-regn af rigtige tegn fra sitemappet: kolonner af tegn, der falder i forskelligt tempo.
function smRain(el, source) {
  if (!el) return;
  const pool = (source || 'sitemap').replace(/https?:\/\//g, '').replace(/\s+/g, '');
  const cols = 22;
  let html = '';
  for (let c = 0; c < cols; c++) {
    let s = '';
    for (let k = 0; k < 34; k++) { const ch = pool[(c * 37 + k * 11) % pool.length] || '0'; s += (k % 5 === 0 ? ((c * k) % 16).toString(16).toUpperCase() : ch) + '<br>'; }
    html += `<span style="--x:${(c / cols) * 100}%;--d:${3 + ((c * 7) % 5)}s;--o:${0.25 + ((c * 3) % 5) / 10}">${esc(s).replace(/&lt;br&gt;/g, '<br>')}</span>`;
  }
  el.innerHTML = html;
}

/* ---------- Resultatet ---------- */

function obResultHtml() {
  const r = ob.summary;
  if (!r) return '';
  const tag = ob.example ? ` ${EKS}` : '';
  const row = (k, v) => (v ? `<div class="kvr"><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '');
  const sevCls = { 'høj': 'high', middel: 'medium', lav: 'low' };
  const pv = (p) => prov(ob.example ? 'eks' : p);
  const types = Object.entries(r.page_types || {}).sort((a, b) => b[1] - a[1]);
  const bots = Object.entries(r.ai_bots || {});
  const finding = (f) => `<li><span class="tag ${sevCls[f.severity] || 'low'}">${esc(SEV_DA[f.severity] || f.severity)}</span><span><b>${esc(f.title)}</b>${f.count > 1 ? ` <span class="small muted">(${nf.format(f.count)})</span>` : ''}<br><span class="small muted">${esc(f.fix || '')}</span></span></li>`;
  const seoF = (r.findings || []).filter((f) => f.area === 'seo').slice(0, 6);
  const geoF = (r.findings || []).filter((f) => f.area === 'geo').slice(0, 6);
  const bg = ob.bg;
  return `<h2 class="sec">Det her har vi forstået${tag}</h2>
  <p class="lede" style="margin-top:-4px">Læst af et script, ingen AI. ${r.complete ? `Alle ${nf.format(r.crawled)} sider er læst.` : `Vi har læst <b id="obCrawled">${nf.format(bg?.crawled ?? r.crawled)}</b> af <b id="obPlanned">${nf.format(bg?.planned ?? r.planned)}</b> sider. <span id="obBgNote">${obBgNote(bg, r)}</span>`} Intet er gemt.</p>
  <div class="obscore reveal">
    ${[['SEO-sundhed', r.scores?.seo, 'Hvor sundt sitet er teknisk og indholdsmæssigt for Google. Ikke en placering eller trafik.'], ['AI-parathed', r.scores?.geo, 'Hvor let AI-søgemaskiner kan læse og forstå jer. Ikke om de faktisk nævner jer.']].map(([k, v, why]) => `<div class="card white obs-score"><span class="ring-s" style="--p:${Number(v) || 0}"><b>${v ?? '–'}</b></span><span><b>${k}</b> <span class="small muted">/ 100</span>${!r.complete && ob.bg?.state !== 'færdig' ? ' <span class="tag medium" title="Bygger kun på de sider, der er læst indtil nu. Opdateres, når hele sitet er læst.">foreløbig</span>' : ''}<br><span class="small muted">${why}</span></span></div>`).join('')}
    <p class="small muted" style="grid-column:1/-1;margin:0">${esc(r.scores?.note || '')}</p>
  </div>
  <div class="grid g2 reveal">
    <div class="card white"><p class="k">Virksomhed ${pv(r.business.consistent === false ? 'udledt' : 'set')}</p><dl class="kvl">${row('Navn', esc(r.business.name || 'ikke fundet'))}${row('CVR', r.business.cvr ? `<span class="mono">${esc(r.business.cvr)}</span>` : '')}${row('Adresse', esc(r.business.address))}${row('Telefon', esc(r.business.phone))}${row('E-mail', esc(r.business.email))}${row('Åbent', esc(r.business.hours))}</dl>${r.business.consistent === false ? '<p class="small" style="color:var(--warn);margin-top:8px">Navn, telefon eller adresse står forskelligt på siderne.</p>' : ''}</div>
    <div class="card white"><p class="k">Farver, skrift og logo ${pv('set')}</p><div class="row" style="gap:10px">${(r.brand.colors || []).map((c) => `<span class="val" title="${esc(c.source || '')}"><span class="chipc" style="background:${esc(c.hex)}" aria-hidden="true"></span><span class="mono small">${esc(c.hex)}</span></span>`).join('') || '<span class="small muted">Ingen farver fundet</span>'}</div><dl class="kvl" style="margin-top:10px">${row('Overskrift', esc(r.brand.heading_font || 'ikke fundet'))}${row('Brødtekst', esc(r.brand.body_font || 'ikke fundet'))}${row('Logo', r.brand.logo ? 'fundet' : 'ikke fundet')}</dl><p class="small muted">${esc((r.brand.colors || [])[0]?.source ? `Hovedfarven: ${r.brand.colors[0].source}.` : '')} Kunden godkender kittet.</p></div>
    <div class="card white"><p class="k">Ydelser (${r.offers_total}) ${pv('udledt')}</p><ul class="oblist">${(r.offers || []).map((o) => `<li><span>${esc(o.name)}</span></li>`).join('') || '<li class="muted">Ingen fundet</li>'}</ul><p class="small muted">Navnene er renset for linktekst. Kunden retter dem.</p></div>
    <div class="card white"><p class="k">Sådan er sitet bygget ${pv('set')}</p><dl class="kvl">${row('CMS', esc(r.tech.cms || 'ukendt'))}${row('Tema', esc(r.tech.theme))}${row('Sidebygger', esc(r.tech.page_builder))}${row('SEO-plugins', esc((r.tech.seo_plugins || []).join(', ') || 'ingen fundet'))}${row('Sider i sitemap', `<span class="mono">${esc(nf.format(r.tech.sitemap_pages || 0))}</span>`)}</dl><div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${types.map(([k, n]) => `<span class="tag neutral">${esc(KIND_DA[k] || k)} · ${nf.format(n)}</span>`).join('')}</div></div>
  </div>
  <div class="grid g2 reveal">
    <div class="card white"><p class="k">Vigtigste SEO-fund</p><ul class="obfind">${seoF.map(finding).join('') || '<li class="muted">Ingen fund</li>'}</ul></div>
    <div class="card white"><p class="k">Vigtigste GEO-fund</p><ul class="obfind">${geoF.map(finding).join('') || '<li class="muted">Ingen fund</li>'}</ul>${bots.length ? `<p class="k" style="margin-top:14px">AI-crawlere i robots.txt</p><div class="row" style="gap:6px;flex-wrap:wrap">${bots.map(([b, s]) => `<span class="tag ${s === 'blokeret' ? 'high' : 'ok'}">${esc(b)}: ${esc(s)}</span>`).join('')}</div>` : ''}</div>
  </div>
  <h2 class="sec">Det kunne vi ikke finde selv</h2>
  <ol class="obq reveal">${(r.questions || []).map((q) => `<li>${esc(q)}</li>`).join('')}</ol>
  <h2 class="sec">Udgangspunkt og løbende opfølgning</h2>
  <div id="pipeBox" class="reveal">${pipeHtml()}</div>
  <div class="row reveal" style="margin-top:18px;gap:12px;align-items:flex-start">${disabledBtn('Passer ikke, ret', 'Retning kommer i næste del (docs/11, trin 3).', 'obFix')}</div>`;
}

function pagenykunde() {
  const server = MODE() === 'server';
  if (!ob.url) ob.url = server ? (S.customer.url || '').replace(/^https?:\/\//, '').replace(/\/$/, '') : S.onboarding_demo?.url || '';
  const pct = ob.summary ? 100 : obPercent();
  return `${head('Opsætning · ny kunde', 'Lad os <mark>læse</mark> din hjemmeside', 'Skriv adressen. Et script gennemgår hele sitet: forside, sitemap, undersider, farver, virksomhed, ydelser og sundhed. Det læser kun: intet ændres på siden, og der bruges ingen AI.')}
  ${server ? '' : `<div class="note eks"><b>EKSEMPELDATA.</b> I den statiske preview afspiller vi en læsning af et syntetisk eksempelsite. Rigtig læsning af en hjemmeside kræver den lokale server (<span class="mono">npm start</span>).</div>`}
  <form class="obform" id="obForm" novalidate><label class="f" for="obUrl">Hjemmeside</label><div class="obrow"><input class="in" id="obUrl" name="url" inputmode="url" autocomplete="url" spellcheck="false" placeholder="dinside.dk" value="${esc(ob.url)}" ${server ? '' : 'readonly aria-readonly="true"'} ${ob.running ? 'disabled' : ''}><button class="btn" type="submit" ${ob.running ? 'disabled' : ''}>${ob.running ? 'Læser …' : ob.summary || ob.error ? 'Læs igen' : 'Læs siden'}</button></div>${ob.error ? `<p class="result bad" role="alert" style="margin-top:10px">${esc(ob.error)}</p>` : ''}</form>
  <div class="obgrid"><div class="card white obcard">
    <div class="obmeter" id="obMeter" role="progressbar" aria-label="Fremskridt" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div class="obm-top"><span class="obm-k">${ob.running ? 'Gennemgår sitet' : ob.summary ? 'Færdig' : 'Klar'}</span><span class="obm-n"><b id="obPct">${pct}</b><i>%</i></span></div><div class="obbar"><i id="obBar" style="transform:scaleX(${pct / 100})"></i></div></div>
    <ol class="obsteps" aria-live="polite" aria-label="Trin">${OB_STEPS.map(obStepHtml).join('')}</ol></div>${stageHtml()}</div>
  <div id="obResult">${obResultHtml()}</div>`;
}

function obReset() {
  ob.es?.close(); ob.es = null;
  ob.timers.forEach(clearTimeout); ob.timers = [];
  clearInterval(ob.bgTimer); ob.bgTimer = null;
  obQueue = []; obBusy = false; obLast = 0; obPrevHold = 0;
  ob.steps = {}; ob.summary = null; ob.error = ''; ob.pct = 0; ob.shown = 0; ob.scene = 'idle'; ob.shot = null; ob.bg = null; ob.pipe = null; ob.pipeBusy = false; ob.pipeMsg = ''; ob.pipeSaved = false;
}

function obFinish({ summary, error }) {
  ob.running = false;
  ob.summary = summary || null;
  ob.error = error || '';
  obMeter();
  if (currentPage !== 'ny-kunde') return;
  const stage = document.getElementById('obStage');
  if (stage) { stage.dataset.state = summary ? 'done' : 'fail'; const live = stage.querySelector('.st-live'); if (live) live.lastChild.textContent = summary ? 'Læst' : 'Stoppet'; }
  const k = document.querySelector('.obm-k'); if (k) k.textContent = summary ? 'Færdig' : 'Stoppet';
  const btn = document.querySelector('#obForm .btn');
  if (btn) { btn.disabled = false; btn.textContent = 'Læs igen'; }
  const input = document.getElementById('obUrl');
  if (input && MODE() === 'server') input.disabled = false;
  const box = document.getElementById('obResult');
  if (summary && box) {
    box.innerHTML = obResultHtml();
    box.querySelectorAll('.reveal').forEach((el, i) => { el.style.setProperty('--i', i); el.classList.add('in'); });
    ob.timers.push(setTimeout(() => box.querySelector('h2')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }), reduceMotion() ? 0 : 2600));
    if (summary.run_id && !summary.complete) obWatchBackground(summary.run_id);
  }
  if (error) { rerender(); document.getElementById('obUrl')?.focus(); }
}

// Baggrundskørslen: spørg serveren hvert 3. sekund, til hele sitet er læst. Opdaterer kun tallene.
function obWatchBackground(id) {
  clearInterval(ob.bgTimer);
  ob.bgTimer = setInterval(async () => {
    try {
      const r = await fetch(`api/scan/${encodeURIComponent(id)}`);
      if (!r.ok) { clearInterval(ob.bgTimer); return; }
      const s = await r.json();
      ob.bg = s;
      const c = document.getElementById('obCrawled'); if (c) c.textContent = nf.format(s.crawled || 0);
      const p = document.getElementById('obPlanned'); if (p) p.textContent = nf.format(s.planned || 0);
      if (s.state !== 'kører') {
        clearInterval(ob.bgTimer);
        const note = document.getElementById('obBgNote'); if (note) note.innerHTML = obBgNote(s, ob.summary || {});
        if (s.summary) { ob.summary = s.summary; if (currentPage === 'ny-kunde') { const box = document.getElementById('obResult'); if (box) box.innerHTML = obResultHtml(); } }
      }
    } catch { clearInterval(ob.bgTimer); }
  }, 3000);
}

function obBgNote(bg, r) {
  if (!bg || bg.state === 'kører') return 'Resten læses færdig i baggrunden.';
  if (bg.state === 'færdig') return (bg.summary?.complete ?? r.complete) ? 'Resten er læst færdig, og tallene er opdateret.' : `Vi stoppede ved grænsen på ${nf.format(bg.crawled || 0)} sider; tallene er opdateret.`;
  if (bg.state === 'stoppet') return 'Læsningen i baggrunden blev stoppet. Tallene gælder de læste sider.';
  return `Læsningen i baggrunden fejlede${bg.error ? ` (${esc(bg.error)})` : ''}. Tallene gælder de læste sider.`;
}

/* ---------- Kunde-pipeline: udgangspunkt og løbende opfølgning ---------- */
// Serveren tager domænet fra sin egen læsning (run-id), aldrig fra browseren. Gem kræver begge flag.
const PIPE_FLAGS = ['customer_pipeline', 'onboarding_save_baseline'];
const STEP_DA = { ok: ['ok', 'OK'], skipped: ['neutral', 'Sprunget over'], failed: ['high', 'Fejlede'] };
const STEP_LABEL = { normalize: 'Adresse', customer: 'Kunde', scan: 'Læsning af sitet', baseline: 'Udgangspunkt', geo_ready: 'AI-parathed', geo_prompts: 'Testspørgsmål til AI', geo_answers: 'AI-svar', schedule: 'Løbende måling' };
const obDone = () => Boolean(ob.summary && (ob.bg ? ob.bg.state === 'færdig' : ob.summary.complete));
const scoreVal = (v) => (typeof v === 'number' ? v : typeof v?.score === 'number' ? v.score : null);
// Andel nævnt i AI-svar (lib/customer_pipeline.mjs: andel 0-1) vises som procent. null betyder ikke målt og vises aldrig som 0.
const pctTxt = (v) => (typeof v === 'number' ? `${num(v * 100)} %` : 'Ikke målt endnu');
const txt = (x) => (typeof x === 'string' ? x : x?.text || x?.prompt || x?.title || x?.label || x?.what || x?.id || '');

function pipeWhy() {
  if (MODE() !== 'server') return 'Kræver den lokale server (npm start). Den statiske preview gemmer og beregner intet.';
  if (!ob.summary?.run_id) return 'Læsningen har intet run-id. Læs siden igen.';
  if (!obDone()) return ob.bg && ob.bg.state !== 'kører' ? `Læsningen endte som "${ob.bg.state}". Læs siden igen.` : 'Venter, til hele sitet er læst færdigt.';
  return '';
}

function pipeHtml() {
  const why = pipeWhy();
  const off = PIPE_FLAGS.filter((k) => S.features?.[k] !== true);
  const saveWhy = why || (off.length ? `Slukket: kræver dit ja til at tænde ${off.join(' og ')} i config/features.json. Intet gemmes, før du har sagt ja.` : '');
  const saveBtn = ob.pipeSaved
    ? '<button class="btn" type="button" disabled>Gemt som udgangspunkt</button>'
    : saveWhy ? disabledBtn('Gem som udgangspunkt og følg løbende', saveWhy, 'pipeSave')
      : `<button class="btn" type="button" id="pipeSave" data-act="pipe-save" ${ob.pipeBusy ? 'disabled' : ''}>Gem som udgangspunkt og følg løbende</button>`;
  const dryBtn = why ? disabledBtn('Vis udgangspunkt uden at gemme', why, 'pipeDry')
    : `<button class="btn ghost" type="button" id="pipeDry" data-act="pipe-dry" ${ob.pipeBusy ? 'disabled' : ''}>Vis udgangspunkt uden at gemme</button>`;
  return `<p class="small muted" style="margin-top:-4px">Udgangspunktet er SEO-sundhed, AI-parathed og AI-svar målt nu. Gemmes det, følger vi kunden løbende under <a href="#/udvikling">Udvikling</a>. Domænet tages fra læsningen, ikke fra feltet.</p>
  <div class="row pipe-btns">${saveBtn}${dryBtn}</div>
  <p class="small muted" id="pipeMsg" role="status" aria-live="polite" style="margin-top:8px">${ob.pipeBusy ? 'Beregner …' : esc(ob.pipeMsg || '')}</p>
  ${ob.pipe ? pipeResultHtml(ob.pipe) : ''}`;
}

function pipeResultHtml(r) {
  const b = r.baseline || {};
  const geo = r.geo || {};
  const ar = geo.ai_readiness || {};
  const aa = geo.ai_answers || {};
  const measured = aa.status === 'målt' && typeof aa.mention_rate === 'number';
  const checks = Array.isArray(ar.checks) ? ar.checks : [];
  // Delkontrol fra scan-motoren: { rule, weight, passed, credit (0-1), count, of }.
  // Titlerne er fejlbeskrivelser (fx "AI-crawlere er blokeret"), så mærkaterne siger, om fejlen findes, ikke "OK".
  const checkTag = (c) => (c.passed === true ? ['ok', 'Ingen fejl'] : typeof c.credit === 'number' && c.credit > 0 ? ['medium', 'Delvis fejl'] : c.passed === false ? ['high', 'Fejl'] : ['neutral', 'Ukendt']);
  const sev = b.findings_by_severity || {};
  const ring = (k, v, why) => `<div class="card white obs-score"><span class="ring-s" style="--p:${Number(v) || 0}"><b>${v ?? '–'}</b></span><span><b>${esc(k)}</b> <span class="small muted">/ 100</span><br><span class="small muted">${esc(why)}</span></span></div>`;
  const errs = (r.errors || []).map((e) => `<li>${esc(e?.message || e?.error || e)}</li>`).join('');
  return `<div class="pipe-res">
  <p class="k" style="margin:14px 0 8px">${r.mode === 'saved' ? '<span class="tag ok">Gemt</span>' : '<span class="tag medium">Ikke gemt (kun vist)</span>'} <span class="mono small">${esc(r.domain || '')}</span>${b.scanned_at ? ` <span class="small muted">· læst ${esc(dk(b.scanned_at))}</span>` : ''}</p>
  ${errs ? `<div class="result bad" role="alert"><ul class="pipe-errs">${errs}</ul></div>` : ''}
  <div class="obscore">${ring('SEO-sundhed', scoreVal(b.seo_health), 'Teknik og indhold for Google. Ikke en placering.')}${ring('AI-parathed', scoreVal(b.ai_readiness ?? ar.score), 'Hvor let AI kan læse og forstå sitet. Ikke om AI nævner jer.')}</div>
  <div class="grid g2">
    <div class="card white"><p class="k">AI-parathed: tjek for fejl</p>${checks.length ? `<ul class="pipe-checks">${checks.map((c) => { const [cls, w] = checkTag(c); const part = c.passed !== true && typeof c.count === 'number' && typeof c.of === 'number' && c.of > 1 ? `${nf.format(c.count)} af ${nf.format(c.of)} sider rammes` : ''; return `<li><span class="tag ${cls}">${w}</span><span>${esc(c.title || (c.rule ? ruleName(c.rule) : c.id) || '')}${typeof c.credit === 'number' && c.credit > 0 && c.passed !== true ? ` <span class="mono small muted">${esc(num(c.credit * 100))} %</span>` : ''}${part ? `<br><span class="small muted">${esc(part)}</span>` : ''}</span></li>`; }).join('')}</ul>` : '<p class="small muted">Ingen delkontroller i svaret.</p>'}</div>
    <div class="card white"><p class="k">AI-svar</p>${measured ? `<p class="pipe-big">${esc(pctTxt(aa.mention_rate))}</p><p class="small muted">af testspørgsmålene nævner kunden.</p>` : `<p class="pipe-big muted">Ikke målt endnu</p>${aa.reason ? `<p class="small muted">${esc(aa.reason)}</p>` : ''}`}
      ${(aa.prompts || []).length ? `<p class="k" style="margin-top:12px">Testspørgsmål (${(aa.prompts || []).length})</p><ol class="pipe-prompts">${aa.prompts.map((p) => `<li>${esc(txt(p))}</li>`).join('')}</ol>` : ''}</div>
  </div>
  <div class="grid g2">
    <div class="card white"><p class="k">Trin</p><ol class="pipe-steps">${(r.steps || []).map((s) => { const [cls, w] = STEP_DA[s.status] || ['neutral', s.status]; return `<li><span class="tag ${cls}">${esc(w)}</span><span><b>${esc(s.label || STEP_LABEL[s.id] || s.id)}</b>${s.reason ? `<br><span class="small muted">${esc(s.reason)}</span>` : ''}</span></li>`; }).join('') || '<li class="muted">Ingen trin.</li>'}</ol></div>
    <div class="card white"><p class="k">Fund og sider</p><dl class="kvl"><div class="kvr"><dt>Sider læst</dt><dd class="mono">${esc(b.pages ?? '–')}</dd></div><div class="kvr"><dt>Fund (høj / middel / lav)</dt><dd class="mono">${esc(sev['høj'] ?? '–')} / ${esc(sev.middel ?? '–')} / ${esc(sev.lav ?? '–')}</dd></div><div class="kvr"><dt>Hastighed</dt><dd>${b.pagespeed ? esc(typeof b.pagespeed === 'object' ? (b.pagespeed.tested != null ? `målt på ${b.pagespeed.tested} sider${b.pagespeed.ok != null ? `, ${b.pagespeed.ok} bestået` : ''}` : 'målt') : b.pagespeed) : `Ikke målt endnu${b.pagespeed_note ? `<br><span class="small muted">${esc(String(b.pagespeed_note).replace(/^Ikke målt endnu:\s*/i, ''))}</span>` : ''}`}</dd></div></dl></div>
  </div></div>`;
}

async function pipeRun(save) {
  if (ob.pipeBusy || pipeWhy()) return;
  ob.pipeBusy = true; ob.pipeMsg = '';
  const box = () => document.getElementById('pipeBox');
  if (box()) box().innerHTML = pipeHtml();
  let slug = null;
  try {
    const r = await fetch('api/customers/pipeline', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ run_id: ob.summary.run_id, save }) });
    const j = await r.json().catch(() => ({}));
    if (j && (j.baseline || j.steps)) ob.pipe = j;
    if (r.ok && j.ok) {
      ob.pipeSaved = j.mode === 'saved';
      const wrote = Boolean(j.saved?.customer || j.saved?.snapshot || j.saved?.prompts);
      // Beskeden bygger på, hvad der faktisk blev skrevet, ikke kun på tilstanden.
      ob.pipeMsg = !ob.pipeSaved ? 'Vist uden at gemme. Intet er skrevet.' : wrote ? 'Gemt og kontrolleret. Åbner Udvikling …' : 'Kunden fandtes allerede; intet skrevet igen. Åbner Udvikling …';
      if (ob.pipeSaved) slug = j.slug;
    } else ob.pipeMsg = j.error || (j.errors || []).map((e) => e?.message).filter(Boolean).join(' ') || `Kunne ikke (${r.status}).`;
  } catch { ob.pipeMsg = 'Kunne ikke nå serveren.'; }
  ob.pipeBusy = false;
  if (slug) {
    try { const c = await (await fetch('api/customers')).json(); if (Array.isArray(c.customers)) S.customers = c.customers; } catch { /* listen hentes igen ved næste indlæsning */ }
    delete custCache[slug]; delete custErr[slug];
    location.hash = `#/udvikling?kunde=${encodeURIComponent(slug)}`;
    return;
  }
  if (currentPage === 'ny-kunde' && box()) box().innerHTML = pipeHtml();
}

// Tempo: hver hændelse STÅR på skærmen mindst sin "hold"-tid, før den næste vises, så kunden når at se animationen.
// Samlet ca. 40-45 s ved 40 undersider. Tal og rækkefølge ændres aldrig, kun hvor længe de vises.
// Serveren er ofte hurtigere; er den langsommere, venter vi bare på den.
const OB_HOLD = {
  address: [1800, 1500], // [kører, færdig]: URL flyver op og skrives, håndtryk og lås
  page: [1300, 3800], // screenshot afsløres oppefra
  sitemap: [1100, 3400], // datastrømmen af adresser
  pages: [700, 1300], // undersider (pr. kort: OB_HOLD_CARD)
  brand: [1600, 4600], // pipette, farver dråber ned, skrift og logo
  profile: [1200, 4000], // visitkortet
  health: [1300, 4600], // hjerte og EKG
  competitors: [700, 700],
};
const OB_HOLD_CARD = 340;
const OB_HOLD_FIRST_CARD = 900; // første kort står lidt længere, så scenen når at blive set
const obHold = (e) => (e.progress ? (e.progress.i <= 1 ? OB_HOLD_FIRST_CARD : OB_HOLD_CARD) : (OB_HOLD[e.step] || [900, 1200])[e.state === 'kører' ? 0 : 1]);
let obQueue = [], obBusy = false, obLast = 0, obPrevHold = 0;
function obEnqueue(fn, hold = 1200) { obQueue.push([fn, hold]); obPump(); }
function obPump() {
  if (obBusy || !obQueue.length) return;
  obBusy = true;
  const wait = reduceMotion() ? 0 : Math.max(0, obLast + obPrevHold - performance.now());
  ob.timers.push(setTimeout(() => { const [fn, hold] = obQueue.shift(); obLast = performance.now(); obPrevHold = hold; fn(); obBusy = false; obPump(); }, wait));
}

// URL'en flyver fra feltet op i browservinduets adresselinje (ren pynt; skærmlæsere hører trinlisten).
const OB_FLY_MS = 1100;
function obFlyUrl(fromRect, text) {
  ob.flyUntil = 0;
  const to = document.getElementById('stUrl')?.closest('.st-url');
  if (!fromRect || !to || reduceMotion() || !text) return;
  const tr = to.getBoundingClientRect();
  const g = document.createElement('div');
  g.className = 'url-ghost mono';
  g.setAttribute('aria-hidden', 'true');
  g.textContent = text;
  g.style.left = `${fromRect.left + 14}px`;
  g.style.top = `${fromRect.top + fromRect.height / 2 - 17}px`;
  document.body.append(g);
  const dx = tr.left + 30 - (fromRect.left + 14);
  const dy = tr.top + tr.height / 2 - (fromRect.top + fromRect.height / 2);
  const lift = Math.min(-60, dy / 2 - 90); // buen går op over den lige linje
  ob.flyUntil = performance.now() + OB_FLY_MS;
  const a = g.animate([
    { transform: 'translate(0,0) scale(1)', opacity: 1, boxShadow: '0 0 0 rgba(31,91,255,0)' },
    { transform: `translate(${dx * 0.45}px,${lift}px) scale(1.12)`, opacity: 1, boxShadow: '0 18px 40px -12px rgba(31,91,255,.55)', offset: 0.45 },
    { transform: `translate(${dx}px,${dy}px) scale(.82)`, opacity: 1, boxShadow: '0 0 0 rgba(31,91,255,0)' },
  ], { duration: OB_FLY_MS, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
  a.onfinish = () => {
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).onfinish = () => g.remove();
    to.classList.remove('landed'); void to.offsetWidth; to.classList.add('landed');
  };
}

function obStart() {
  const fromRect = document.getElementById('obUrl')?.getBoundingClientRect();
  obReset();
  ob.running = true;
  ob.t0 = performance.now();
  ob.example = MODE() !== 'server';
  rerender();
  obFlyUrl(fromRect, ob.url.replace(/^https?:\/\//, '').replace(/\/$/, ''));
  document.getElementById('obStage')?.setAttribute('data-state', 'run');
  if (ob.example) {
    // Afspil den bagte læsning af eksempelsitet gennem samme tempo-kø som den rigtige.
    const demo = S.onboarding_demo;
    for (const e of demo.events) obEnqueue(() => obUpdateStep(e), obHold(e));
    obEnqueue(() => obFinish(demo.result.ok ? { summary: demo.result.summary } : { error: demo.result.error }), 0);
    return;
  }
  const es = new EventSource(`api/onboarding?url=${encodeURIComponent(ob.url)}`);
  ob.es = es;
  let finished = false;
  es.addEventListener('step', (m) => { const e = JSON.parse(m.data); obEnqueue(() => obUpdateStep(e), obHold(e)); });
  es.addEventListener('done', (m) => { finished = true; es.close(); const s = JSON.parse(m.data).summary; obEnqueue(() => obFinish({ summary: s }), 0); });
  es.addEventListener('fail', (m) => { finished = true; es.close(); const er = JSON.parse(m.data).error; obEnqueue(() => obFinish({ error: er })); });
  es.onerror = async () => {
    if (finished) return;
    es.close();
    // EventSource viser ikke statuskoden. Spørg én gang for at få serverens forklaring (fx ugyldig adresse).
    let msg = 'Forbindelsen til den lokale server blev afbrudt.';
    // Kun et tjek: starter ikke en ny læsning.
    try { const r = await fetch(`api/onboarding/check?url=${encodeURIComponent(ob.url)}`); if (!r.ok) msg = (await r.json()).error || msg; } catch { /* server nede */ }
    obFinish({ error: msg });
  };
}

/* ---------------- Udvikling (docs/12) ---------------- */
// Viser kun det, der faktisk er gemt: snapshots i data/customers/<kunde>/snapshots og handlingsloggen actions.jsonl.
const ACT_DA = { 'foreslået': ['neutral', 'Foreslået'], godkendt: ['medium', 'Godkendt'], 'udført': ['ok', 'Udført'], afvist: ['high', 'Afvist'], 'rullet tilbage': ['high', 'Rullet tilbage'] };
const LEVEL_DA = { T0: 'T0 · observér', T1: 'T1 · foreslå', T2: 'T2 · auto (små godkendte rettelser)' };
const ruleName = (id) => S.progress?.rule_titles?.[id] || id;
const dk = (iso) => (iso ? new Date(iso).toLocaleDateString('da-DK', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

function trendSvg(trend, key, target) {
  const pts = trend.filter((p) => typeof p[key] === 'number');
  if (pts.length < 2) return '';
  const w = 560, h = 140, pad = 18;
  const x = (i) => pad + (i / (pts.length - 1)) * (w - pad * 2);
  const y = (v) => h - pad - (v / 100) * (h - pad * 2);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(' ');
  return `<svg class="udv-trend" viewBox="0 0 ${w} ${h}" role="img" aria-label="${key.toUpperCase()}-score over tid: ${pts.map((p) => `${dk(p.taken_at)} ${p[key]}`).join(', ')}">${target != null ? `<line x1="${pad}" x2="${w - pad}" y1="${y(target)}" y2="${y(target)}" class="tgt"/><text x="${w - pad}" y="${y(target) - 6}" text-anchor="end" class="tgt-t">Mål ${target}</text>` : ''}<path d="${d}" class="ln"/>${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[key])}" r="4"/>`).join('')}</svg>`;
}

/* ---------- Udvikling pr. kunde (kunde-pipelinen) ---------- */
// Server: kunder fra /api/customers, udvikling hentes pr. kunde. Statisk preview: kun EKSEMPELDATA bagt ind.
const custCache = {}; const custErr = {}; const custLoading = new Set();
const DEMO_SLUG = '_demo';

async function loadCustProgress(slug) {
  if (custLoading.has(slug) || custCache[slug] || custErr[slug]) return;
  custLoading.add(slug);
  try {
    const r = await fetch(`api/customers/${encodeURIComponent(slug)}/progress`);
    const j = await r.json().catch(() => ({}));
    if (r.ok) custCache[slug] = j; else custErr[slug] = j.error || `Kunne ikke hente udviklingen (${r.status}).`;
  } catch { custErr[slug] = 'Kunne ikke nå serveren.'; }
  custLoading.delete(slug);
  if (currentPage === 'udvikling') rerender();
}

// Linjediagram 0-100 uden biblioteker. Tilgængelig tekst med alle punkter; mål som stiplet linje.
function lineSvg(snaps, key, target, label, fmt = (v) => String(v)) {
  const pts = snaps.filter((p) => typeof p[key] === 'number').map((p) => ({ at: p.taken_at, v: key === 'ai_mention_rate' ? Math.round(p[key] * 1000) / 10 : p[key] }));
  if (pts.length < 2) return `<p class="small muted udv-one">${pts.length ? 'Kurven vises, når der er mindst to målinger.' : ''}</p>`;
  const w = 560, h = 150, pad = 22;
  const x = (i) => pad + (i / (pts.length - 1)) * (w - pad * 2);
  const y = (v) => h - pad - (Math.max(0, Math.min(100, v)) / 100) * (h - pad * 2);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const desc = `${label} over tid: ${pts.map((p) => `${dk(p.at)} ${fmt(p.v)}`).join(', ')}${target != null ? `. Mål ${target}` : ''}.`;
  return `<svg class="udv-trend" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(desc)}"><title>${esc(desc)}</title>${target != null ? `<line x1="${pad}" x2="${w - pad}" y1="${y(target)}" y2="${y(target)}" class="tgt"/><text x="${w - pad}" y="${y(target) - 6}" text-anchor="end" class="tgt-t">Mål ${esc(target)}</text>` : ''}<path d="${d}" class="ln"/>${pts.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4"/>`).join('')}<text x="${pad}" y="${h - 4}" class="tgt-t">${esc(dk(pts[0].at))}</text><text x="${w - pad}" y="${h - 4}" text-anchor="end" class="tgt-t">${esc(dk(pts.at(-1).at))}</text></svg>`;
}

function custMetric(label, key, target, base, last, snaps, fmt = (v) => String(v)) {
  // Andel nævnt i AI-svar gemmes som 0-1; vises i procent (og forskellen i procentpoint).
  const sc = (v) => (key === 'ai_mention_rate' && typeof v === 'number' ? Math.round(v * 1000) / 10 : v);
  const b = sc(scoreVal(base?.[key])); const n = sc(scoreVal(last?.[key]));
  const dv = b != null && n != null ? Math.round((n - b) * 10) / 10 : null;
  const delta = dv == null ? '' : `<span class="udv-d ${dv > 0 ? 'up' : dv < 0 ? 'down' : ''}">${dv > 0 ? '+' : ''}${esc(num(dv, Number.isInteger(dv) ? 0 : 1))}</span>`;
  return `<div class="card white udv-score"><p class="k">${esc(label)}</p><div class="udv-row"><div><span class="udv-lbl">Start</span><b>${b == null ? '–' : esc(fmt(b))}</b><span class="udv-date">${esc(dk(base?.taken_at))}</span></div><span class="udv-arrow" aria-hidden="true">→</span><div><span class="udv-lbl">Nu</span><b>${n == null ? '–' : esc(fmt(n))}</b>${delta}<span class="udv-date">${esc(dk(last?.taken_at))}</span></div><span class="udv-arrow" aria-hidden="true">→</span><div><span class="udv-lbl">Mål</span><b>${target == null ? '–' : esc(target)}</b><span class="udv-date">pejlemærke</span></div></div>${lineSvg(snaps, key, target, label, fmt)}</div>`;
}

function custView(c, p, picker, hist = '') {
  const ex = Boolean(p.example || c?.example);
  const t = p.targets || {};
  const snaps = Array.isArray(p.snapshots) ? p.snapshots : [];
  const base = p.baseline || snaps[0] || null;
  const last = p.latest || snaps.at(-1) || null;
  const rateMeasured = snaps.some((s) => typeof s.ai_mention_rate === 'number');
  const label = (f) => (typeof f === 'string' ? ruleName(f) : f?.title || (f?.rule ? ruleName(f.rule) : txt(f)));
  const flist = (arr, cls, empty) => (arr?.length ? `<ul class="udv-rules">${arr.map((f) => `<li><span class="tag ${cls}">${esc(label(f))}${typeof f === 'object' && f?.count > 1 ? ` · ${esc(nf.format(f.count))}` : ''}</span></li>`).join('')}</ul>` : `<p class="small muted">${empty}</p>`);
  const missing = Array.isArray(p.missing) ? p.missing : [];
  const name = c?.name || p.customer?.name || p.slug;
  const domain = c?.domain || p.customer?.domain || '';
  if (!snaps.length && !base) {
    return `${picker}${ex ? `<div class="note eks"><b>EKSEMPELDATA.</b> ${esc(p.note || '')}</div>` : ''}${hist}<div class="card white udv-empty"><div><h2 class="sec" style="margin-top:0">${esc(name)}: ingen målinger gemt endnu</h2><p class="muted">Kunden er oprettet, men der er intet udgangspunkt at sammenligne med. Læs sitet under <a href="#/ny-kunde">Ny kunde</a> og gem det som udgangspunkt.</p></div></div>${missingHtml(missing)}`;
  }
  return `${picker}
  ${ex ? `<div class="note eks"><b>EKSEMPELDATA.</b> ${esc(p.note || 'Opfundne tal til preview.')}</div>` : ''}
  ${hist}
  <h2 class="sec">Målinger af sitet</h2>
  <p class="k udv-cust">${esc(name)}${ex ? ` ${EKS}` : ''} <span class="mono small">${esc(domain)}</span> <span class="small muted">· ${snaps.length} ${snaps.length === 1 ? 'måling' : 'målinger'}</span></p>
  <div class="grid g2">${custMetric('SEO-sundhed', 'seo_health', t.seo_health, base, last, snaps)}${custMetric('AI-parathed', 'ai_readiness', t.ai_readiness, base, last, snaps)}</div>
  ${rateMeasured ? `<div class="grid g2">${custMetric('Nævnt i AI-svar', 'ai_mention_rate', t.ai_mention_rate ?? null, base, last, snaps, (v) => `${num(v, Number.isInteger(v) ? 0 : 1)} %`)}</div>` : `<div class="card white udv-miss-one"><p class="k">Nævnt i AI-svar</p><p class="pipe-big muted" style="margin:0">Ikke målt endnu</p><p class="small muted" style="margin:6px 0 0">Vises først, når AI-svar faktisk er målt. Et tal, der ikke er målt, vises aldrig som 0.</p></div>`}
  <p class="small muted">SEO-sundhed og AI-parathed er VesterWorks' egne tal, ikke en officiel score fra Google. Målene er pejlemærker, ikke garantier.${base?.findings_total != null && last?.findings_total != null ? ` Fund i alt: ${esc(base.findings_total)} ved start, ${esc(last.findings_total)} nu.` : ''}</p>
  <div class="grid g2">
    <div class="card white"><p class="k">Rettet siden start (${(p.fixed || []).length})</p>${flist(p.fixed, 'ok', 'Intet rettet endnu.')}</div>
    <div class="card white"><p class="k">Nye fund (${(p.new || []).length})</p>${flist(p.new, 'high', 'Ingen nye fund.')}</div>
  </div>
  ${missingHtml(missing)}`;
}

function missingHtml(missing) {
  if (!missing.length) return '';
  return `<h2 class="sec">Ikke målt endnu</h2><div class="card white"><ul class="udv-miss">${missing.map((m) => `<li><b>${esc(m?.what || txt(m))}</b>${m?.how ? `<br><span class="small muted">Sådan tændes det: ${esc(m.how)}</span>` : ''}</li>`).join('')}</ul></div>`;
}

/* ---------- Historik siden start (lib/history.mjs) ---------- */
// Server: hentes pr. kunde fra /api/customers/:slug/history. Statisk preview: kun S.history_example (EKSEMPELDATA).
const histCache = {}; const histErr = {}; const histErrAt = {}; const histLoading = new Set();
let histTab = 'gsc';
const HIST_TABS = [['gsc', 'Klik (Search Console)'], ['labs', 'Trafik, estimat (DataForSEO)'], ['scores', 'SEO- og AI-score']];
const HIST_FOOT = 'Tallene viser udviklingen siden I startede. Sæson, Googles opdateringer og andre tiltag påvirker også resultatet.';
const safeHref = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);

async function loadHistory(slug) {
  if (histLoading.has(slug) || histCache[slug]) return;
  if (histErr[slug] && Date.now() - (histErrAt[slug] || 0) < 30000) return;
  histLoading.add(slug);
  try {
    const r = await fetch(`api/customers/${encodeURIComponent(slug)}/history`);
    const j = await r.json().catch(() => ({}));
    if (r.ok) { histCache[slug] = j; delete histErr[slug]; } else { histErr[slug] = j.error || `Kunne ikke hente historikken (${r.status}).`; histErrAt[slug] = Date.now(); }
  } catch { histErr[slug] = 'Kunne ikke nå serveren.'; histErrAt[slug] = Date.now(); }
  histLoading.delete(slug);
  if (currentPage === 'udvikling' || currentPage === 'overblik') rerender();
}

// Statisk preview viser kun eksemplet (og kun for eksempelkunden). Serveren viser aldrig eksemplet som rigtige tal.
function historyFor(slug, c) {
  if (MODE() !== 'server') return (c?.example || !c) && S.history_example ? S.history_example : null;
  if (histCache[slug]) return histCache[slug];
  if (!histErr[slug]) loadHistory(slug);
  return null;
}

// Datoer: "2026-09" (måned), "2026-09-15" eller ISO-tid.
const hDate = (s) => { if (!s) return null; const t = /^\d{4}-\d{2}$/.test(s) ? Date.parse(`${s}-15T12:00:00Z`) : Date.parse(s.length === 10 ? `${s}T12:00:00Z` : s); return Number.isNaN(t) ? null : t; };
const MONTHS_DA = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'];
const monthDa = (t, year = true) => { const d = new Date(t); return `${MONTHS_DA[d.getUTCMonth()]}${year ? ` ${d.getUTCFullYear()}` : ''}`; };
const periodDa = (p) => { const t = hDate(p); if (t == null) return String(p ?? ''); return /^\d{4}-\d{2}$/.test(p) ? monthDa(t) : dk(p); };

const nfmt = (v) => (typeof v === 'number' ? num(v, Number.isInteger(v) ? 0 : 1) : '–');
// Enheder fra lib/history.mjs: '%' = før/nu er antal, ændringen i procent; 'point' = point (AI nævner jer: procentpoint); 'antal' = antal.
// Hvert id kan vise tallene lidt forskelligt (fx "Rettede fund": antal rettet er det store tal).
function kpiView(k) {
  const sign = (v) => `${v > 0 ? '+' : ''}${nfmt(v)}`;
  const pct = k.id === 'ai_mention_rate';
  const val = (v) => (typeof v !== 'number' ? '–' : pct ? `${nfmt(v)} %` : nfmt(v));
  const deltaTxt = typeof k.delta !== 'number' ? '' : k.unit === '%' ? `${sign(k.delta)} %` : pct ? `${sign(k.delta)} procentpoint` : k.unit === 'point' ? `${sign(k.delta)} point` : sign(k.delta);
  if (k.id === 'findings_fixed') return { big: typeof k.delta === 'number' ? nfmt(k.delta) : '–', delta: '', fromTo: `${val(k.before)} → ${val(k.now)} fund i alt` };
  return { big: val(k.now), delta: deltaTxt, fromTo: `${val(k.before)} → ${val(k.now)}` };
}
const KPI_STATE = { up: ['up', 'Bedre'], down: ['down', 'Dårligere'], flat: ['flat', 'Uændret'], too_early: ['na', 'For tidligt at sige'], not_measured: ['na', 'Ikke målt endnu'] };

// Farven følger status fra scriptet, aldrig fortegnet (lavere placering er bedre). Ikke målt vises aldrig som 0.
function kpiCard(k, { compact = false } = {}) {
  const [cls, word] = KPI_STATE[k.status] || KPI_STATE.not_measured;
  const measured = k.status !== 'not_measured';
  const v = kpiView(k);
  const showDelta = measured && k.status !== 'too_early' && v.delta;
  const big = measured && (typeof k.now === 'number' || (k.id === 'findings_fixed' && typeof k.delta === 'number')) ? esc(v.big) : `<span class="hk-none">${k.status === 'too_early' ? 'For tidligt at sige' : 'Ikke målt endnu'}</span>`;
  const delta = showDelta ? `<span class="hk-d">${esc(v.delta)}</span>` : '';
  // Står status allerede som det store tekst (ikke målt / for tidligt uden tal), gentages den ikke.
  const badge = big.startsWith('<span class="hk-none">') ? '' : `<span class="hk-st">${esc(word)}</span>`;
  const period = k.period?.from || k.period?.to ? `${esc(dk(k.period.from))} – ${esc(dk(k.period.to))}` : '';
  const hasFromTo = measured && (typeof k.before === 'number' || typeof k.now === 'number');
  if (compact) return `<div class="hk hk-${cls} compact"><p class="k">${esc(k.label)}</p><div class="hk-big">${big}</div><p class="hk-meta">${delta}${badge}</p></div>`;
  return `<div class="hk hk-${cls}"><p class="k">${esc(k.label)}</p><div class="hk-big">${big}</div><p class="hk-meta">${delta}${badge}</p>
    ${hasFromTo ? `<p class="hk-small"><span class="sr">Før og nu: </span><span class="mono">${esc(v.fromTo)}</span></p>` : ''}
    ${period ? `<p class="hk-small">${period}</p>` : ''}
    ${k.source ? `<p class="hk-small">Kilde: ${esc(k.source)}</p>` : ''}
    ${k.note ? `<p class="hk-small">${esc(k.note)}</p>` : ''}</div>`;
}

// Pæne tal til y-aksen: 0 og 3-5 runde trin.
function niceTicks(max, n = 4) {
  if (!(max > 0)) return [0, 1];
  const raw = max / n; const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || 10 * mag;
  const out = []; for (let v = 0; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1e6) / 1e6);
  if (out.at(-1) < max) out.push(out.at(-1) + step);
  return out;
}

// Serien for den valgte visning: { ok, reason, lines:[{name, cls, pts:[{t, v, period}]}], unit, source, estimate }
function histSeries(h, tab) {
  const s = h?.series || {};
  if (tab === 'scores') {
    const pts = Array.isArray(s.scores?.points) ? s.scores.points : [];
    const line = (key, name, cls, f = (v) => v) => ({ name, cls, pts: pts.filter((p) => typeof p[key] === 'number').map((p) => ({ t: hDate(p.at), v: f(p[key]), period: p.at })).filter((p) => p.t != null) });
    const lines = [line('seo_health', 'SEO-sundhed', 'l1'), line('ai_readiness', 'AI-parathed', 'l2'), line('ai_mention_rate', 'Nævnt i AI-svar (%)', 'l3', (v) => Math.round(v * 1000) / 10)].filter((l) => l.pts.length);
    return { ok: lines.some((l) => l.pts.length), reason: 'Ingen gemte målinger af SEO-sundhed eller AI-parathed endnu.', lines, max: 100, source: 'VesterWorks\' egne målinger' };
  }
  const src = s[tab] || {};
  const ok = src.status !== 'ikke hentet';
  const key = tab === 'gsc' ? 'clicks' : 'etv';
  const months = Array.isArray(src.months) ? src.months : [];
  const weeks = Array.isArray(src.weeks) ? src.weeks : [];
  // Delvise perioder (complete=false) og huller tegnes ikke: de ville ligne fald. Under 2 hele måneder: hele uger.
  const whole = (r) => r.complete !== false && !r.gap;
  let rows = months.filter(whole);
  if (tab === 'gsc' && rows.length < 2) rows = weeks.filter(whole);
  const pts = rows.filter((r) => typeof r[key] === 'number').map((r) => ({ t: hDate(r.from || r.period), v: r[key], period: r.period })).filter((p) => p.t != null);
  const name = tab === 'gsc' ? 'Klik' : 'Trafik, estimat';
  return { ok: Boolean(ok) && pts.length > 0, fetched: ok && src.status === 'hentet', reason: (ok && !pts.length ? 'Kilden er hentet, men der er endnu ikke to hele perioder at tegne.' : null) || src.reason || (tab === 'gsc' ? 'Search Console er ikke hentet for kunden.' : 'DataForSEO-estimatet er ikke hentet for kunden.'), lines: [{ name, cls: 'l1', pts }], source: src.source || (tab === 'gsc' ? 'Search Console' : 'DataForSEO (estimat)'), estimate: tab === 'labs', available_from: src.available_from || null };
}

function historyChart(h, tab) {
  const ser = histSeries(h, tab);
  if (!ser.ok) return `<div class="hc-none" role="status"><p class="k">${ser.fetched ? 'Ingen data endnu' : 'Ikke hentet'}</p><p class="muted" style="margin:0">${esc(ser.reason)}</p>${ser.available_from ? `<p class="small muted" style="margin:6px 0 0">Data findes fra ${esc(dk(ser.available_from))}.</p>` : ''}</div>`;
  const main = document.getElementById('main');
  const W = Math.round(Math.max(300, Math.min(960, (main?.clientWidth || 800) - 72)));
  const narrow = W < 520;
  const H = narrow ? 230 : 280;
  const padL = narrow ? 40 : 52, padR = 14, padT = 30, padB = 40;
  const all = ser.lines.flatMap((l) => l.pts);
  const startT = hDate(h.start);
  const acts = (Array.isArray(h.actions) ? h.actions : []).map((a) => ({ ...a, t: hDate(a.at) })).filter((a) => a.t != null);
  const times = [...all.map((p) => p.t), ...(startT != null ? [startT] : [])];
  let t0 = Math.min(...times), t1 = Math.max(...times);
  if (t1 - t0 < 864e5 * 20) { t0 -= 864e5 * 15; t1 += 864e5 * 15; }
  const ticks = niceTicks(ser.max ?? Math.max(...all.map((p) => p.v)), narrow ? 3 : 4);
  const yMax = ser.max ?? ticks.at(-1);
  const x = (t) => padL + ((t - t0) / (t1 - t0)) * (W - padL - padR);
  const y = (v) => H - padB - (Math.max(0, v) / yMax) * (H - padT - padB);
  // x-akse: én etiket pr. måned (tyndes ud, så de ikke overlapper)
  const mStart = new Date(t0); const months = [];
  for (let d = Date.UTC(mStart.getUTCFullYear(), mStart.getUTCMonth(), 1); d <= t1; d = Date.UTC(new Date(d).getUTCFullYear(), new Date(d).getUTCMonth() + 1, 1)) if (d >= t0 - 864e5 * 16) months.push(d);
  const every = Math.max(1, Math.ceil(months.length / Math.floor((W - padL - padR) / (narrow ? 58 : 72))));
  const xAxis = months.filter((_, i) => i % every === 0).map((d) => `<text x="${x(Math.max(d, t0)).toFixed(1)}" y="${H - padB + 18}" text-anchor="middle" class="hc-ax">${esc(monthDa(d, months.length > 12 || new Date(d).getUTCMonth() === 0 || d === months[0]))}</text>`).join('');
  const yAxis = ticks.filter((v) => v <= yMax).map((v) => `<line x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="hc-grid"/><text x="${padL - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" class="hc-ax">${esc(num(v, Number.isInteger(v) ? 0 : 1))}</text>`).join('');
  const paths = ser.lines.map((l) => {
    const pts = [...l.pts].sort((a, b) => a.t - b.t);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
    return `<path d="${d}" class="hc-line ${l.cls}"/>${pts.length < 40 ? pts.map((p) => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" class="hc-pt ${l.cls}"/>`).join('') : ''}`;
  }).join('');
  const startMark = startT != null ? `<line x1="${x(startT).toFixed(1)}" x2="${x(startT).toFixed(1)}" y1="${padT - 12}" y2="${H - padB}" class="hc-start"/><text x="${Math.min(x(startT) + 6, W - padR - 4).toFixed(1)}" y="${padT - 16}" text-anchor="${x(startT) > W - 170 ? 'end' : 'start'}" class="hc-start-t">Start med VesterWorks</text>` : '';
  // Fald: rød prik på kurven med tilgængelig titel (ændring, sammenligning, årsag).
  const plotted = { gsc: 'clicks', labs: 'etv' }[tab];
  const drops = (Array.isArray(h.drops) ? h.drops : []).filter((dp) => dp.source === tab && dp.metric === plotted);
  const dropMarks = drops.map((dp) => {
    const line = ser.lines[0];
    const hit = line.pts.find((p) => p.period === dp.period) || null;
    const t = hit?.t ?? hDate(dp.period);
    if (t == null || t < t0 || t > t1) return '';
    const v = hit?.v ?? (typeof dp.value === 'number' ? dp.value : null);
    if (v == null) return '';
    const label = dropText(dp);
    return `<g class="hc-drop" tabindex="0" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><circle cx="${x(t).toFixed(1)}" cy="${y(v).toFixed(1)}" r="6.5"/></g>`;
  }).join('');
  const actMarks = acts.filter((a) => a.t >= t0 && a.t <= t1).map((a) => `<g class="hc-act" tabindex="0" role="img" aria-label="${esc(`Tiltag ${dk(a.at)}: ${a.title || ''}`)}"><title>${esc(`Tiltag ${dk(a.at)}: ${a.title || ''}`)}</title><path d="M${x(a.t).toFixed(1)} ${H - padB - 1} l-5 -8 h10 z"/></g>`).join('');
  const legend = ser.lines.length > 1 ? `<div class="hc-legend" aria-hidden="true">${ser.lines.map((l) => `<span><i class="${l.cls}"></i>${esc(l.name)}</span>`).join('')}</div>` : '';
  const caption = `${HIST_TABS.find(([id]) => id === tab)?.[1] || ''} siden start. Kilde: ${ser.source}${ser.estimate ? ' (estimat, ikke målte besøg)' : ''}.`;
  const table = `<div class="sr"><table><caption>${esc(caption)}</caption><thead><tr><th scope="col">Periode</th>${ser.lines.map((l) => `<th scope="col">${esc(l.name)}</th>`).join('')}</tr></thead><tbody>${[...new Set(all.map((p) => p.period))].map((per) => `<tr><th scope="row">${esc(periodDa(per))}</th>${ser.lines.map((l) => { const p = l.pts.find((q) => q.period === per); return `<td>${p ? esc(num(p.v, Number.isInteger(p.v) ? 0 : 1)) : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `${legend}<svg class="hc" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(caption)} Tallene står i tabellen herunder."><title>${esc(caption)}</title>${yAxis}<line x1="${padL}" x2="${W - padR}" y1="${H - padB}" y2="${H - padB}" class="hc-base"/>${xAxis}${startMark}<g class="hc-lines">${paths}</g>${actMarks}${dropMarks}</svg>${ser.estimate ? '<p class="small muted" style="margin:6px 0 0">DataForSEO-trafik er et estimat ud fra placeringer og søgevolumen, ikke målte besøg.</p>' : ''}${table}`;
}

const METRIC_DA = { clicks: 'Klik', impressions: 'Visninger', position: 'Gns. placering', etv: 'Trafik, estimat', keywords: 'Søgeord', top10: 'Søgninger i top 10' };
const HSRC_DA = { gsc: 'Search Console', labs: 'DataForSEO (estimat)' };
const dropChange = (dp) => (typeof dp.change_pct === 'number' ? `${dp.change_pct > 0 ? '+' : ''}${nfmt(dp.change_pct)} %` : typeof dp.change === 'number' ? `${dp.change > 0 ? '+' : ''}${nfmt(dp.change)} pladser` : '–');
function dropText(dp) {
  const ch = dropChange(dp);
  const causes = Array.isArray(dp.causes) && dp.causes.length ? dp.causes.map((c) => `${c.name}${c.date ? ` (${dk(c.date)})` : ''}`).join('; ') : 'årsag ukendt';
  return `Fald i ${(METRIC_DA[dp.metric] || dp.metric || 'målingen').toLowerCase()} ${periodDa(dp.period)}: ${ch}${dp.compared_to ? ` mod ${dp.compared_to}` : ''}. Mulig årsag: ${causes}.`;
}

function dropsList(h) {
  const drops = Array.isArray(h.drops) ? h.drops : [];
  if (!drops.length) return '<p class="small muted">Ingen fald registreret i perioden.</p>';
  const startM = h.start ? String(h.start).slice(0, 7) : null;
  const when = (dp) => (startM && dp.period ? (dp.period < startM ? 'Før start' : 'Efter start') : '');
  const cause = (dp) => (Array.isArray(dp.causes) && dp.causes.length ? dp.causes.map((c) => { const u = safeHref(c.url); const nm = esc(c.name || 'Kendt hændelse'); return `${u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${nm}</a>` : nm}${c.date ? ` <span class="small muted">(${esc(dk(c.date))})</span>` : ''}`; }).join('<br>') : '<span class="muted">Årsag ukendt</span>');
  return `<div class="table-wrap"><table class="hd-tbl"><caption class="sr">Fald i søgesynlighed, før og efter start</caption><thead><tr><th scope="col">Måned</th><th scope="col">Måling</th><th scope="col">Ændring</th><th scope="col">Sammenlignet med</th><th scope="col">Mulig årsag</th></tr></thead><tbody>${drops.map((dp) => `<tr><td data-l="Måned">${esc(periodDa(dp.period))}${when(dp) ? `<br><span class="small muted">${esc(when(dp))}</span>` : ''}</td><td data-l="Måling">${esc(METRIC_DA[dp.metric] || dp.metric || '')}${dp.source ? `<br><span class="small muted">${esc(HSRC_DA[dp.source] || dp.source)}</span>` : ''}</td><td class="hd-ch" data-l="Ændring"><span class="hd-down">${esc(dropChange(dp))}</span>${dp.metric === 'position' ? '<br><span class="small muted">højere tal er dårligere</span>' : ''}${typeof dp.value === 'number' && typeof dp.prev === 'number' ? `<br><span class="small muted">${esc(nfmt(dp.prev))} → ${esc(nfmt(dp.value))}</span>` : ''}</td><td data-l="Sammenlignet med">${esc(dp.compared_to || '–')}</td><td data-l="Mulig årsag">${cause(dp)}${dp.note ? `<br><span class="small muted">${esc(dp.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

function historyBlock(slug, c) {
  const h = historyFor(slug, c);
  if (!h) {
    if (MODE() !== 'server') return '';
    if (histErr[slug]) return `<h2 class="sec">Siden I startede med VesterWorks</h2><div class="result bad" role="alert">${esc(histErr[slug])}</div>`;
    return `<h2 class="sec">Siden I startede med VesterWorks</h2><div class="card white" role="status"><p class="muted" style="margin:0">Henter historikken …</p></div>`;
  }
  const ex = Boolean(h.example);
  const kpis = Array.isArray(h.kpis) ? h.kpis : [];
  return `<h2 class="sec">Siden I startede med VesterWorks ${ex ? EKS : ''}</h2>
  ${h.start ? `<p class="small muted" style="margin-top:-6px">Startdato: ${esc(dk(h.start))}</p>` : ''}
  ${kpis.length ? `<div class="hk-row">${kpis.map((k) => kpiCard(k)).join('')}</div>` : '<p class="small muted">Ingen nøgletal endnu.</p>'}
  <div class="card white hc-card">
    <div class="hc-toggle" role="group" aria-label="Vælg kurve">${HIST_TABS.map(([id, label]) => `<button type="button" data-act="hist-tab" data-v="${id}" aria-pressed="${histTab === id}">${esc(label)}</button>`).join('')}</div>
    ${historyChart(h, histTab)}
  </div>
  <h3 class="sec hd-h">Fald i søgesynlighed (før og efter start)</h3>
  ${dropsList(h)}
  <p class="small muted hd-foot">${esc(HIST_FOOT)}</p>`;
}

// Overblik: kompakt "Siden start" med højst 4 nøgletal.
function sinceStartRow() {
  let slug, c;
  if (MODE() === 'server') {
    // Den kunde, siden handler om (S.customer), hvis den findes i kundelisten; ellers den første.
    const list = (Array.isArray(S.customers) ? S.customers : []).filter((x) => x && x.slug);
    c = list.find((x) => x.slug === S.customer?.id) || list[0];
    if (!c) return '';
    slug = c.slug;
  } else { c = (S.customers || []).find((x) => x?.example) || null; slug = c?.slug || 'eksempel'; }
  const h = historyFor(slug, c);
  if (!h) return MODE() === 'server' && !histErr[slug] ? `<h2 class="sec">Siden start: ${esc(c?.name || slug)}</h2><div class="card white" role="status"><p class="muted small" style="margin:0">Henter historikken …</p></div>` : '';
  const kpis = (Array.isArray(h.kpis) ? h.kpis : []).slice(0, 4);
  if (!kpis.length) return '';
  const who = c?.name || slug;
  return `<h2 class="sec">Siden start: ${esc(who)} ${h.example ? EKS : ''}</h2><div class="hk-row compact">${kpis.map((k) => kpiCard(k, { compact: true })).join('')}</div><p class="small"><a href="#/udvikling${slug ? `?kunde=${encodeURIComponent(slug)}` : ''}">Se hele udviklingen →</a></p>`;
}

function pageudvikling() {
  const list = Array.isArray(S.customers) ? S.customers.filter((c) => c && c.slug) : [];
  // Demo-kunden har samme id som en rigtig pipeline-kunde (storgaard): vis den så kun én gang.
  const hasDemo = MODE() === 'server' && (S.progress?.snapshots || 0) > 0 && !list.some((c) => c.slug === (S.progress?.slug || S.customer?.id));
  if (!list.length) return pageudviklingDemo();
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  const opts = [...list.map((c) => ({ slug: c.slug, label: `${c.name || c.slug}${c.domain ? ` (${c.domain})` : ''}` })), ...(hasDemo ? [{ slug: DEMO_SLUG, label: `${S.customer?.name || 'Demo-kunde'} (gemte snapshots)` }] : [])];
  let slug = q.get('kunde');
  if (!opts.some((o) => o.slug === slug)) slug = opts[0].slug;
  const picker = opts.length > 1 ? `<div class="cust-pick"><label class="f" for="custPick">Kunde</label><select class="in" id="custPick">${opts.map((o) => `<option value="${esc(o.slug)}" ${o.slug === slug ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>` : '';
  if (slug === DEMO_SLUG) return pageudviklingDemo(picker);
  const intro = head('Målinger · udvikling', 'Hvor startede vi, og hvor er vi <mark>på vej hen</mark>', 'Start → nu → mål for hver kunde. Kun gemte målinger; det, der ikke er målt, står som "ikke målt endnu".');
  const c = list.find((x) => x.slug === slug);
  const p = S.customer_progress?.[slug] || custCache[slug];
  const hist = historyBlock(slug, c);
  if (p) return `${intro}${custView(c, p, picker, hist)}`;
  if (custErr[slug]) return `${intro}${picker}${hist}<div class="result bad" role="alert">${esc(custErr[slug])}</div>`;
  if (MODE() === 'server') loadCustProgress(slug);
  return `${intro}${picker}${hist}<div class="card white" role="status"><p class="muted" style="margin:0">Henter udviklingen for ${esc(c?.name || slug)} …</p></div>`;
}

function pageudviklingDemo(picker = '') {
  const p = S.progress || { snapshots: 0, actions: [], trend: [] };
  const t = p.targets || {};
  const intro = head('Målinger · udvikling', 'Hvor startede vi, og hvor er vi <mark>på vej hen</mark>', 'Udgangspunktet er den første gemte læsning af sitet. Hver ny læsning sammenlignes med den, og alle tiltag logges med, hvem der foreslog og godkendte dem.') + picker;
  if (p.load_error) return `${intro}<div class="card white"><p style="color:var(--warn);margin:0"><b>En snapshot-fil kunne ikke læses:</b> ${esc(p.load_error)}. Intet er ændret; ret eller flyt filen i data/customers/${esc(p.slug)}/snapshots.</p></div>`;
  if (!p.snapshots) {
    return `${intro}
    <div class="card white udv-empty"><span class="udv-empty-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 19.5h16"/><path d="M5 15l4.5-4.5 3.5 3L19 7"/><path d="M15 7h4v4"/></svg></span><div><h2 class="sec" style="margin-top:0">Intet udgangspunkt gemt endnu</h2><p class="muted">Kør en læsning under <a href="#/ny-kunde">Ny kunde</a> og tryk <b>Gem som udgangspunkt og følg løbende</b>. Gem-funktionen er slukket, indtil du har sagt ja (<span class="mono">customer_pipeline</span> og <span class="mono">onboarding_save_baseline</span> i <span class="mono">config/features.json</span>). <b>Vis udgangspunkt uden at gemme</b> virker altid på den lokale server. Derefter kan sitet læses igen med <span class="mono">npm run scan -- ${esc(p.slug || 'kunde')} --save</span>.</p><p class="small muted">Siden viser aldrig eksempeltal: kun rigtige, gemte målinger.</p></div></div>
    <h2 class="sec">Tiltag</h2><div class="card white"><p class="muted" style="margin:0">Ingen tiltag logget endnu. Systemet udfører intet af sig selv ud over små, godkendte rettelser (T2), og alt logges her.</p></div>`;
  }
  const c = p.compare;
  const delta = (v) => (v == null ? '' : `<span class="udv-d ${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v > 0 ? '+' : ''}${v}</span>`);
  const scoreCard = (k, key) => `<div class="card white udv-score"><p class="k">${k}</p><div class="udv-row"><div><span class="udv-lbl">Start</span><b>${p.baseline.scores?.[key] ?? '–'}</b><span class="udv-date">${esc(dk(p.baseline.taken_at))}</span></div><span class="udv-arrow" aria-hidden="true">→</span><div><span class="udv-lbl">Nu</span><b>${p.latest.scores?.[key] ?? '–'}</b>${delta(c?.delta?.[key])}<span class="udv-date">${esc(dk(p.latest.taken_at))}</span></div><span class="udv-arrow" aria-hidden="true">→</span><div><span class="udv-lbl">Mål</span><b>${t[key] ?? '–'}</b><span class="udv-date">pejlemærke</span></div></div>${trendSvg(p.trend, key, t[key])}</div>`;
  const list = (ids, cls, empty) => (ids?.length ? `<ul class="udv-rules">${ids.map((id) => `<li><span class="tag ${cls}">${esc(ruleName(id))}</span></li>`).join('')}</ul>` : `<p class="small muted">${empty}</p>`);
  const sevCls = { 'høj': 'high', middel: 'medium', lav: 'low' };
  return `${intro}
  <div class="grid g2">${scoreCard('SEO-sundhed', 'seo')}${scoreCard('AI-parathed', 'geo')}</div>
  <p class="small muted">SEO-sundhed og AI-parathed er VesterWorks' egne tal (vægte i config/scan.json, delvise point efter andel ramte sider), ikke en officiel score fra Google. Målene er pejlemærker, ikke garantier. ${p.snapshots} ${p.snapshots === 1 ? 'måling' : 'målinger'} gemt.</p>
  ${c ? `<div class="grid g2">
    <div class="card white"><p class="k">Rettet siden start (${c.rules.fixed.length})</p>${list(c.rules.fixed, 'ok', 'Intet rettet endnu.')}<p class="k" style="margin-top:14px">Bedre (${c.rules.better.length})</p>${list(c.rules.better, 'ok', 'Ingen.')}</div>
    <div class="card white"><p class="k">Nye fund (${c.rules.new.length})</p>${list(c.rules.new, 'high', 'Ingen nye fund.')}<p class="k" style="margin-top:14px">Værre (${c.rules.worse.length})</p>${list(c.rules.worse, 'high', 'Ingen.')}</div>
  </div>
  <h2 class="sec">Hvor er vi på vej hen</h2>
  <div class="card white"><ol class="udv-next">${c.next.slice(0, 10).map((n) => `<li><span class="tag ${sevCls[n.severity] || 'low'}">${esc(n.severity)}</span><span>${esc(ruleName(n.rule))} <span class="small muted">· ${esc(n.area.toUpperCase())}${n.count > 1 ? ` · ${nf.format(n.count)} steder` : ''}</span></span></li>`).join('') || '<li class="muted">Ingen åbne fund.</li>'}</ol></div>` : ''}
  <h2 class="sec">Tiltag</h2>
  ${p.actions.length ? `<ol class="udv-time">${p.actions.map((a) => { const [cls, word] = ACT_DA[a.status] || ['neutral', a.status]; const who = a.history.map((h) => `${h.event} af ${h.by === 'system' ? 'systemet' : h.who || 'et menneske'} ${dk(h.at)}`).join(' · '); return `<li><span class="udv-dot ${cls}" aria-hidden="true"></span><div class="card white"><div class="row" style="gap:8px;flex-wrap:wrap"><span class="tag ${cls}">${esc(word)}</span><span class="tag neutral">${esc(LEVEL_DA[a.level] || a.level)}</span>${a.rule ? `<span class="small muted">${esc(ruleName(a.rule))}</span>` : ''}</div><p style="margin:8px 0 4px"><b>${esc(a.what)}</b></p><p class="small muted" style="margin:0">${esc(who)}</p></div></li>`; }).join('')}</ol>` : '<div class="card white"><p class="muted" style="margin:0">Ingen tiltag logget endnu. Systemet udfører intet af sig selv ud over små, godkendte rettelser (T2), og alt logges her med, hvem der foreslog og godkendte.</p></div>'}
  ${p.corrupt_lines ? `<p class="small" style="color:var(--warn)">${p.corrupt_lines} linjer i handlingsloggen kunne ikke læses og er sprunget over.</p>` : ''}`;
}


/* ---------- Autopilot: undtagelser (det eneste Lasse skal se) og kundens godkendelse ---------- */
// Server: /api/exceptions. Statisk preview: kun S.exceptions_example (EKSEMPELDATA). Ingen SEO-valg til Lasse.
let excData = null; let excErr = null; let excLoading = false; let excAt = 0;
const EXC_KIND = { failed_run: ['high', 'Kørsel fejlede'], publish_failed: ['high', 'Ikke udgivet'], publish_unknown: ['high', 'Uvis udgivelse'], stopped_field: ['high', 'Stoppet felt'], rollback: ['high', 'Rullet tilbage'], budget: ['medium', 'Budgetstop'], competitor_blocked: ['medium', 'Konkurrent afviste'], no_reply: ['low', 'Venter på kunden'], rulebook: ['neutral', 'Regelbog'] };

async function loadExceptions() {
  if (excLoading || (excErr && Date.now() - excAt < 30000)) return;
  excLoading = true;
  try {
    const r = await fetch('api/exceptions');
    const j = await r.json().catch(() => ({}));
    if (r.ok) { excData = j; excErr = null; } else { excErr = j.error || `Kunne ikke hente undtagelserne (${r.status}).`; excAt = Date.now(); }
  } catch { excErr = 'Kunne ikke nå serveren.'; excAt = Date.now(); }
  excLoading = false;
  if (currentPage === 'undtagelser') rerender(); else renderNav(currentPage);
}

function pageundtagelser() {
  const intro = head('Autopilot · undtagelser', 'Det eneste, du <mark>skal se</mark>', 'Autopiloten kører selv hver uge: små, sikre rettelser med en gemt kopi og automatisk tilbagerulning, og kladder som kunden selv godkender. Her står kun det, der gik anderledes end planlagt, og hvad systemet gør nu. Du skal ikke tage stilling til SEO.');
  const d = MODE() === 'server' ? excData : S.exceptions_example;
  if (MODE() === 'server' && !d) {
    if (excErr) return `${intro}<div class="result bad" role="alert">${esc(excErr)}</div>`;
    loadExceptions();
    return `${intro}<div class="card white" role="status"><p class="muted" style="margin:0">Henter undtagelser …</p></div>`;
  }
  if (!d) return `${intro}<div class="card white"><p class="muted" style="margin:0">Ingen data om undtagelser i denne visning.</p></div>`;
  const items = Array.isArray(d.items) ? d.items : [];
  const ex = Boolean(d.example);
  const note = ex ? `<div class="note eks"><b>EKSEMPELDATA.</b> ${esc(d.note || 'Opfundne undtagelser til preview.')}</div>` : '';
  if (!items.length) return `${intro}${note}<div class="card white exc-empty"><p class="k">Ingen undtagelser</p><p style="margin:0">Alt kører som planlagt. Du behøver ikke gøre noget.</p></div>`;
  return `${intro}${note}
  <p class="small muted">${items.length} ${items.length === 1 ? 'undtagelse' : 'undtagelser'} de seneste 30 dage. Hentet ${esc(dk(d.generated_at))}.</p>
  <ol class="exc-list">${items.map((i) => { const [cls, word] = EXC_KIND[i.kind] || ['neutral', i.kind]; return `<li class="card white exc"><div class="row exc-top"><span class="tag ${cls}">${esc(word)}</span>${i.customer ? `<span class="small">${esc(i.customer)}${ex ? ` ${EKS}` : ''}</span>` : '<span class="small muted">Alle kunder</span>'}<span class="spacer"></span>${i.at ? `<span class="small muted mono">${esc(dk(i.at))}</span>` : ''}</div><h3 class="exc-t">${esc(i.title)}</h3><p class="exc-p">${esc(i.explanation)}</p><p class="exc-next"><b>Det gør systemet nu:</b> ${esc(i.next)}</p></li>`; }).join('')}</ol>`;
}

// Kundens godkendelse: #/godkend?id=…&token=… (tokenet står kun i adressens #-del og sendes i kroppen, aldrig i en URL til serveren).
const gk = { key: null, data: null, err: null, loading: false, busy: false, msg: '', removed: [] };

async function loadApprovalView(id, token) {
  gk.loading = true;
  try {
    const r = await fetch(`api/approvals/${encodeURIComponent(id)}/view`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) gk.data = j.approval; else gk.err = j.error || `Kunne ikke hente kladden (${r.status}).`;
  } catch { gk.err = 'Kunne ikke nå serveren.'; }
  gk.loading = false;
  if (currentPage === 'godkend') rerender();
}

function gkParams() { const q = new URLSearchParams(location.hash.split('?')[1] || ''); return { id: q.get('id') || '', token: q.get('token') || '' }; }

function pagegodkend() {
  const intro = head('Til godkendelse', 'Godkend før det <mark>udgives</mark>', 'Læs kladden. Intet udgives, før du trykker Godkend. Afviser du, bliver den ikke brugt.');
  const { id, token } = gkParams();
  let a; let ex = false;
  if (MODE() !== 'server') { a = S.approval_example; ex = true; }
  else {
    if (!id || !token) return `${intro}<div class="result bad" role="alert">Linket mangler id eller kode. Brug hele linket, du fik tilsendt.</div>`;
    if (gk.key !== `${id}|${token}`) { Object.assign(gk, { key: `${id}|${token}`, data: null, err: null, busy: false, msg: '', removed: [] }); loadApprovalView(id, token); }
    if (gk.err && !gk.data) return `${intro}<div class="result bad" role="alert">${esc(gk.err)}</div>`;
    if (!gk.data) return `${intro}<div class="card white" role="status"><p class="muted" style="margin:0">Henter kladden …</p></div>`;
    a = gk.data;
  }
  if (!a) return `${intro}<div class="card white"><p class="muted" style="margin:0">Ingen kladde i denne visning.</p></div>`;
  const fc = a.fact_check;
  const fcTag = fc ? (fc.passed ? '<span class="tag ok">Faktatjek bestået</span>' : '<span class="tag high">Faktatjek ikke bestået</span>') : '<span class="tag neutral">Intet faktatjek</span>';
  const decided = a.status !== 'venter';
  const statusTxt = { venter: 'Venter på dit svar', godkendt: 'Godkendt', afvist: 'Afvist' }[a.status] || a.status;
  const canAct = MODE() === 'server' && !decided && !gk.busy && !ex;
  const btns = ex
    ? `<div class="row gk-btns"><button class="btn" type="button" disabled aria-describedby="gk-why">Godkend</button><button class="btn ghost" type="button" disabled aria-describedby="gk-why">Afvis</button></div><p class="why-off" id="gk-why">EKSEMPELDATA: knapperne virker kun med et rigtigt link på den lokale server.</p>`
    : decided ? '' : a.waiting
      // Linkforslag med gættet adresse (lib/autopilot.mjs AWAITING_REAL_URL): kan ikke godkendes, men gerne afvises.
      ? `<div class="row gk-btns"><button class="btn" type="button" disabled aria-describedby="gk-wait">Godkend</button><button class="btn ghost" type="button" data-act="gk-decide" data-v="reject" ${canAct ? '' : 'disabled'}>Afvis</button></div><p class="why-off" id="gk-wait">Afventer rigtig adresse: linket kan godkendes, når den nye artikel er udgivet og har sin endelige adresse.</p>`
      : `<div class="row gk-btns"><button class="btn" type="button" data-act="gk-decide" data-v="approve" ${canAct ? '' : 'disabled'}>Godkend</button><button class="btn ghost" type="button" data-act="gk-decide" data-v="reject" ${canAct ? '' : 'disabled'}>Afvis</button></div>`;
  return `${intro}
  ${ex ? '<div class="note eks"><b>EKSEMPELDATA.</b> Sådan ser kundens godkendelse ud. Opfundet kladde; ingen rigtig kunde.</div>' : ''}
  <div class="card white gk">
    <div class="row exc-top"><span class="tag ${decided ? (a.status === 'godkendt' ? 'ok' : 'high') : 'medium'}">${esc(statusTxt)}</span>${fcTag}<span class="spacer"></span><span class="small muted mono">${esc(dk(a.created_at))}</span></div>
    <h2 class="gk-t">${esc(a.title)}</h2>
    ${fc && !fc.passed ? '<p class="small" style="color:var(--warn)">Faktatjekket er ikke bestået. Kladden bør ikke godkendes.</p>' : ''}
    ${a.kind === 'internal_link' ? gkBacklinkHtml(a.draft) : `<div class="gk-draft" tabindex="0" aria-label="Kladdens tekst">${esc(a.draft?.markdown ?? (a.draft ? JSON.stringify(a.draft, null, 2) : ''))}</div>`}
    ${gkLinksHtml(a, ex)}
    ${gkQualityHtml(a.quality)}
    ${btns}
    ${a.draft?.markdown ? (() => {
      // Pakken er til at sætte artiklen ind selv (= udgive), så den kræver kundens godkendelse OG bestået faktatjek.
      const canExport = !ex && a.status === 'godkendt' && fc?.passed === true;
      const why = ex ? 'EKSEMPELDATA: virker kun med en godkendt kladde på den lokale server.' : a.status !== 'godkendt' ? 'Kan hentes, når kladden er godkendt.' : 'Kan ikke hentes: faktatjekket er ikke bestået.';
      return `<div class="row" style="margin-top:10px"><button class="btn ghost sm" type="button" data-act="gk-export" ${canExport ? '' : 'disabled aria-describedby="gk-exp-why"'}>Hent pakke (.zip)</button><span class="small muted">HTML, Markdown, meta/JSON-LD og en dansk vejledning til at sætte den ind selv. Laves i browseren; intet sendes.</span></div>${canExport ? '' : `<p class="why-off" id="gk-exp-why">${esc(why)}</p>`}`;
    })() : ''}
    <div aria-live="polite">${gk.msg}</div>
  </div>
  <p class="small muted">${a.kind === 'internal_link' ? 'Godkender du, betyder det kun, at I gerne vil have linket. Intet ændres på jeres site af sig selv; linket sættes ind i hånden.' : 'Godkender du, udgives teksten ved næste ugentlige kørsel, hvis udgivelse er slået til.'} Spørgsmål? Kontakt jeres kontaktperson hos VesterWorks.</p>`;
}

// Eksport-pakken bygges i browseren af lib/publishers/export.mjs (samme kode som serveren). Intet sendes nogen steder.
async function gkExport() {
  const a = MODE() === 'server' ? gk.data : null;
  if (!a?.draft?.markdown || a.status !== 'godkendt' || a.fact_check?.passed !== true) return;
  try {
    const m = await import('./lib/publishers/export.mjs');
    const pkg = m.buildExportPackage({ title: a.title, markdown: a.draft.markdown, date: String(a.created_at || '').slice(0, 10) || null });
    if (!pkg.ok) throw new Error(pkg.error);
    const url = URL.createObjectURL(new Blob([m.zipFiles(pkg.files)], { type: 'application/zip' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `${pkg.slug || 'artikel'}.zip` });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    gk.msg = '<div class="result good" role="status">Pakken er hentet.</div>';
  } catch (e) { gk.msg = `<div class="result bad" role="alert">Pakken kunne ikke laves: ${esc(String(e?.message || e).slice(0, 150))}</div>`; }
  rerender();
}

// Foreslåede interne links: kunden kan fjerne hvert link med ét klik. Serveren bygger teksten igen med applyLinks
// (POST /view med remove_links; intet gemmes). Valget gemmes først sammen med godkendelsen.
const GK_SEV = { 'høj': ['high', 'skal rettes'], middel: ['medium', 'bør rettes'], lav: ['neutral', 'råd'] };
function gkVal(v) {
  if (v == null) return '–';
  if (Array.isArray(v)) return v.length ? v.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(', ').slice(0, 200) : 'ingen';
  if (typeof v === 'object') {
    if ('form' in v) return v.form ? `${v.form}-form` : 'ikke målt';
    if ('median' in v) return `${v.median == null ? '–' : num(v.median, 1)} ord${v.min != null ? ` (tilladt ${num(v.min, 1)}-${num(v.max, 1)})` : ''}`;
    if ('longest' in v) return `${v.longest} ord i træk`;
    if ('max' in v) return `højst ${v.max}`;
    return JSON.stringify(v).slice(0, 160);
  }
  return typeof v === 'number' ? num(v, Number.isInteger(v) ? 0 : 1) : String(v);
}
function gkLinksHtml(a, ex) {
  const links = Array.isArray(a.draft?.links) ? a.draft.links : null;
  if (!links) return '';
  const open = a.status === 'venter';
  const can = open && !ex && MODE() === 'server' && !gk.busy;
  const why = ex ? 'EKSEMPELDATA: "Fjern link" virker kun med et rigtigt link på den lokale server.' : !open ? 'Kladden er besvaret; links kan ikke længere ændres.' : '';
  const rows = links.map((l) => {
    const gone = gk.removed.includes(l.id);
    const btn = gone
      ? `<button class="btn ghost sm" type="button" data-act="gk-relink" data-id="${esc(l.id)}" ${can ? '' : 'disabled'}>Sæt link tilbage</button>`
      : `<button class="btn ghost sm" type="button" data-act="gk-unlink" data-id="${esc(l.id)}" ${can ? '' : 'disabled'} aria-label="Fjern linket ${esc(l.anchor)}">Fjern link</button>`;
    return `<li class="gk-link"><div class="row" style="gap:8px;flex-wrap:wrap"><b>"${esc(l.anchor)}"</b><span class="small muted">→</span><span class="mono small">${esc(l.url)}</span>${gone ? '<span class="tag high">Fjernet</span>' : ''}<span class="spacer"></span>${btn}</div><p class="small muted" style="margin:4px 0 0">${esc(l.reason_da || '')}</p></li>`;
  }).join('');
  const warn = (a.draft.link_warnings || []).map((w) => `<p class="small" style="margin:4px 0">${esc(w)}</p>`).join('');
  return `<div class="gk-links" style="margin-top:14px"><h3 class="sec" style="margin:0 0 6px">Links til jeres egne sider (${links.length - gk.removed.length} af ${links.length})</h3>
    <p class="small muted" style="margin:0 0 8px">Systemet har kun sat links ind, hvor afsnittet handler om den side, der linkes til. Fjern dem, I ikke vil have.</p>
    ${links.length ? `<ul class="gk-linklist" style="list-style:none;padding:0;margin:0;display:grid;gap:10px">${rows}</ul>` : '<p class="small muted">Ingen links foreslået.</p>'}
    ${warn}${why ? `<p class="why-off">${esc(why)}</p>` : ''}</div>`;
}
// Forslag om et link FRA en eksisterende side TIL den nye artikel (internal_backlink_suggestions). Intet skrives på sitet.
function gkBacklinkHtml(d) {
  if (!d) return '';
  const row = (k, v) => `<dt>${esc(k)}</dt><dd>${v}</dd>`;
  return `<dl class="kv" style="margin:10px 0">${row('Fra jeres side', `${esc(d.from_title || '')}<br><span class="mono small">${esc(d.from_url || '')}</span>`)}${row('Til den nye artikel', `<span class="mono small">${esc(d.to_url || '')}</span>${d.to_url_provisional ? ' <span class="tag neutral">afventer rigtig adresse</span>' : ''}`)}${row('Foreslået linktekst', d.anchor_suggestion ? `"${esc(d.anchor_suggestion)}"` : '<span class="muted">Ingen forslag; vælg selv en beskrivende tekst</span>')}${row('Hvorfor', esc(d.reason_da || ''))}</dl>`;
}
function gkQualityHtml(q) {
  if (!q || (!q.voice && !q.template && !q.blocking)) return '';
  const tick = (ok) => (ok ? '<span class="tag ok">OK</span>' : '<span class="tag high">Ikke OK</span>');
  let voice = '';
  if (q.voice) {
    voice = q.voice.skipped
      ? `<p class="small muted">${esc(q.voice.reason || 'Ikke målt: ingen stemmeprofil for jeres site endnu.')}</p>`
      : `<ul style="list-style:none;padding:0;margin:0;display:grid;gap:6px">${q.voice.checks.map((c) => { const [cls, w] = GK_SEV[c.severity] || ['neutral', c.severity]; return `<li class="small">${tick(c.ok)} ${esc(c.label)} ${c.ok ? '' : `<span class="tag ${cls}">${esc(w)}</span>`}<br><span class="muted">Kladden: ${esc(gkVal(c.measured))} · Jeres site: ${esc(gkVal(c.site))}</span></li>`; }).join('')}</ul>`;
  }
  let tpl = '';
  if (q.template) {
    const bad = q.template.checks.filter((c) => !c.ok);
    tpl = `<p class="small" style="margin:0">${q.template.ok ? 'Teksten bruger kun almindelig opbygning (overskrifter, afsnit, lister, tabeller) og ingen egne farver, skrifttyper eller klasser.' : 'Teksten bruger opsætning, der ikke findes på jeres site:'}${q.template.template_found ? '' : ' Ingen skabelon fundet hos jer, så kun ren opbygning er tilladt.'}</p>${bad.length ? `<ul class="small">${bad.map((c) => `<li>${esc(c.label)}: ${esc(gkVal(c.measured))}</li>`).join('')}</ul>` : ''}`;
  }
  const list = (xs, cls) => (xs && xs.length ? `<ul class="small" style="margin:4px 0">${xs.map((b) => `<li><span class="tag ${cls}">${cls === 'high' ? 'Stopper' : 'Bemærk'}</span> ${esc(b.label)}${b.detail ? `: ${esc(b.detail)}` : ''}</li>`).join('')}</ul>` : '');
  return `<details class="gk-q" style="margin-top:14px"${q.blocking?.length ? ' open' : ''}><summary><b>Tjek af stemme, opsætning og links</b> ${q.blocking ? (q.blocking.length ? `<span class="tag high">${q.blocking.length} skal rettes</span>` : '<span class="tag ok">Intet stopper kladden</span>') : ''}</summary>
    ${q.note ? `<p class="small muted">${esc(q.note)}</p>` : ''}
    ${q.voice ? `<p class="k" style="margin-top:10px">Lyder den som jer?</p>${voice}` : ''}
    ${q.template ? `<p class="k" style="margin-top:10px">Ser den ud som jeres site?</p>${tpl}` : ''}
    ${list(q.blocking, 'high')}${list(q.warnings, 'medium')}
  </details>`;
}
async function gkToggleLink(linkId, remove) {
  const { id, token } = gkParams();
  if (MODE() !== 'server' || gk.busy || !id || !token || !linkId) return;
  const next = remove ? [...new Set([...gk.removed, linkId])] : gk.removed.filter((x) => x !== linkId);
  gk.busy = true; gk.msg = ''; rerender();
  try {
    const r = await fetch(`api/approvals/${encodeURIComponent(id)}/view`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, remove_links: next }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { gk.removed = next; gk.data = j.approval; gk.msg = next.length ? `<div class="result good" role="status">${next.length === 1 ? '1 link er' : `${next.length} links er`} fjernet i visningen. Det gemmes, når I trykker Godkend.</div>` : ''; }
    else gk.msg = `<div class="result bad" role="alert">${esc(j.error || 'Linket kunne ikke fjernes.')}</div>`;
  } catch { gk.msg = '<div class="result bad" role="alert">Kunne ikke nå serveren.</div>'; }
  gk.busy = false; rerender();
}

async function gkDecide(decision) {
  const { id, token } = gkParams();
  if (MODE() !== 'server' || gk.busy || !id || !token) return;
  gk.busy = true; gk.msg = ''; rerender();
  try {
    const r = await fetch(`api/approvals/${encodeURIComponent(id)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision, token, ...(decision === 'approve' && gk.removed.length ? { remove_links: gk.removed } : {}) }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) { gk.data = j.approval; gk.removed = []; gk.msg = `<div class="result good" role="status">${decision === 'approve' ? 'Tak. Kladden er godkendt.' : 'Tak. Kladden er afvist og bliver ikke brugt.'}</div>`; }
    else gk.msg = `<div class="result bad" role="alert">${esc(j.error || 'Svaret blev ikke gemt.')}</div>`;
  } catch { gk.msg = '<div class="result bad" role="alert">Kunne ikke nå serveren. Svaret er ikke gemt.</div>'; }
  gk.busy = false; rerender();
}

/* ---------- Kunder (admin): forbindelser pr. kunde ---------- */
// Server: /api/admin/*. Statisk preview: S.admin_example (EKSEMPELDATA bagt ind af serveren) eller pladsholderen herunder.
// Intet sendes til kunden herfra: "Kopiér besked" lægger kun teksten i udklipsholderen. Application passwords holdes aldrig i JS-tilstand.
const ADMIN_PLACEHOLDER = {
  example: true,
  note: 'Pladsholder i app.js: serveren har endnu ikke bagt et admin-eksempel ind. Opfundet kunde; ingen rigtige forbindelser.',
  save_enabled: false,
  customers: [{
    slug: 'eksempel-auto', name: 'EKSEMPEL: Eksempel Auto Østby', domain: 'eksempel-auto.invalid', city: 'Østby', branch: 'Bilforhandler',
    connections: {
      gsc: { state: 'connected', property_id: 'sc-domain:eksempel-auto.invalid', label: 'sc-domain:eksempel-auto.invalid', checked_at: '2026-12-14T07:00:00.000Z' },
      ga4: { state: 'missing', reason: 'EKSEMPEL: kunden har ikke givet adgang endnu.' },
      gbp: { state: 'error', reason: 'EKSEMPEL: Google svarede 403. Adgangen er måske trukket tilbage.', checked_at: '2026-12-14T07:00:00.000Z' },
      wordpress: { state: 'connected', username: 'eksempel-redaktor', role: 'editor', wp_version: '6.7', yoast: true, checked_at: '2026-12-13T09:00:00.000Z' },
      ai_prompts: { state: 'connected', count: 3 },
      competitors: { state: 'missing', count: 0, reason: 'EKSEMPEL: ingen konkurrenter valgt endnu.' },
    },
    prompts: ['EKSEMPEL: Hvor kan jeg få bilen synet i Østby?', 'EKSEMPEL: Hvad koster et serviceeftersyn?', 'EKSEMPEL: Hvilket værksted i Østby er bedst til elbiler?'],
    competitors: [],
  }],
};
const ADM_SVC = [['gsc', 'Search Console'], ['ga4', 'GA4'], ['gbp', 'Google Business Profile'], ['wordpress', 'WordPress'], ['ai_prompts', 'AI-testspørgsmål'], ['competitors', 'Konkurrenter']];
const ADM_STATE = { connected: ['ok', '✓', 'Koblet på'], missing: ['medium', '○', 'Mangler'], error: ['high', '!', 'Fejl ved læsning'], not_relevant: ['neutral', '–', 'Ikke relevant'] };
// Grænserne kommer fra serveren/eksemplet (ADMIN_LIMITS i lib/admin_example.mjs); 10 og 5 er kun reserve, hvis de mangler.
const admLimit = (svc) => admData()?.limits?.[svc] ?? ADM_LIST[svc].max;
const ADM_LIST = { ai_prompts: { kind: 'prompts', field: 'prompts', max: 10, unit: 'spørgsmål', ph: 'Fx: Hvor kan jeg få bilen synet i Roskilde?' }, competitors: { kind: 'competitors', field: 'domains', max: 5, unit: 'domæner', ph: 'Fx: konkurrent.dk' } };
const ADM_STEPS = {
  gsc: ['Bed kunden åbne Search Console → Indstillinger → Brugere og tilladelser og tilføje din Google-konto med tilladelsen "Fuld". Fuld giver læseadgang til data (fx URL-inspektion og sitemaps), ikke ejerskab.', 'Tryk "Kopiér besked til kunden", og send beskeden selv fra din egen mail.', 'Når kunden har svaret, tryk "Tjek adgang", vælg ejendommen og tryk "Brug denne".'],
  ga4: ['Bed kunden åbne Google Analytics → Administrator → Adgangsstyring for ejendom og tilføje din Google-konto som "Seer".', 'Tryk "Kopiér besked til kunden", og send beskeden selv.', 'Tryk "Tjek adgang", vælg ejendommen og tryk "Brug denne".'],
  gbp: ['Bed kunden åbne sin virksomhedsprofil på Google → Profilindstillinger → Personer og adgang og tilføje din Google-konto som administrator.', 'Tryk "Kopiér besked til kunden", og send beskeden selv.', 'Tryk "Tjek adgang", vælg profilen og tryk "Brug denne".'],
};
const ADM_WP_STEPS = ['Log ind i kundens WordPress som administrator (eller bed kunden gøre det).', 'Gå til Brugere → Profil og rul ned til "Adgangskoder til programmer" (Application Passwords).', 'Skriv navnet "VesterWorks Search", og tryk "Tilføj ny adgangskode til program".', 'Kopiér adgangskoden og sæt den ind herunder. WordPress viser den kun én gang.'];

const adm = { data: null, err: null, loading: false, at: 0, chip: null, newOpen: false, newBusy: false, newMsg: null, newDraft: { domain: '', name: '', city: '', branch: '' }, allBusy: false, allMsg: null };
// Samtykke pr. type: search = Search Console + GA4 (kun læsning), gbp = Business Profile (separat, se notice).
// Hvert link virker én gang: når det er åbnet, skjules det, og et nyt hentes, når fanen får fokus igen eller ved "Opdatér".
const admConsent = { search: { data: null, err: null, loading: false, at: 0, used: false }, gbp: { data: null, err: null, loading: false, at: 0, used: false } };
function admConsentReset() { for (const k of Object.keys(admConsent)) Object.assign(admConsent[k], { data: null, err: null, at: 0, used: false }); }
const admC = {}; // pr. kunde: Google-ejendomme, beskeder, lister. Aldrig adgangskoder.
let routeSub = '';

const admStatic = () => MODE() !== 'server';
// Statisk preview: eksemplet bages ind i S.admin_example eller hentes fra lib/admin_example.mjs (EXAMPLE_ADMIN). Ellers pladsholderen.
const admEx = { data: null, tried: false };
function admLoadExample() {
  if (admEx.tried) return;
  admEx.tried = true;
  import('./lib/admin_example.mjs').then((m) => { if (m.EXAMPLE_ADMIN?.customers) admEx.data = m.EXAMPLE_ADMIN; }).catch(() => { /* ikke kopieret til dist/: brug pladsholderen */ }).finally(() => { if (currentPage === 'admin') rerender(); else if (S) renderNav(currentPage); });
}
const admData = () => {
  if (!admStatic()) return adm.data;
  if (S.admin_example) return S.admin_example;
  admLoadExample();
  return admEx.data || ADMIN_PLACEHOLDER;
};
const admSlugUrl = (slug) => `api/admin/customers/${encodeURIComponent(slug)}`;
function admCust(slug) {
  if (!admC[slug]) admC[slug] = { props: {}, msg: {}, copy: {}, wpUser: null, wpSite: null, wpBusy: false, wpMsg: null, refreshBusy: false, refreshMsg: null, lists: {} };
  return admC[slug];
}
const admMsg = (m) => (m ? `<div class="result ${m.info ? 'info' : m.ok ? 'good' : 'bad'}" role="${m.ok ? 'status' : 'alert'}">${m.html || esc(m.text)}</div>` : '');
const admWhy = 'Virker kun på den lokale server (npm start). Preview-siden sender og gemmer intet.';
// Knap: i statisk preview slået fra med begrundelse, der kan nås med tastatur (aria-describedby) og mus (title).
function admBtn(label, act, { cls = '', data = '', disabled = false, type = 'button' } = {}) {
  if (admStatic()) return `<button class="btn ${cls}" type="button" disabled title="${esc(admWhy)}" aria-describedby="adm-why">${esc(label)}</button>`;
  return `<button class="btn ${cls}" type="${type}" ${act ? `data-act="${act}"` : ''} ${data} ${disabled ? 'disabled' : ''}>${esc(label)}</button>`;
}

async function admFetchJson(url, { method = 'GET', body } = {}) {
  try {
    const r = await fetch(url, method === 'GET' ? {} : { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? '{}' : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j?.ok === false) return { ok: false, reason: j?.reason || j?.error || `Serveren afviste kaldet (${r.status}).`, j };
    return { ok: true, j };
  } catch { return { ok: false, reason: 'Kunne ikke nå den lokale server. Tjek at npm start kører, og prøv igen.' }; }
}

async function admLoad(force = false) {
  if (admStatic() || adm.loading || (!force && adm.err && Date.now() - adm.at < 30000)) return;
  adm.loading = true;
  const r = await admFetchJson('api/admin/customers');
  if (r.ok && Array.isArray(r.j.customers)) { adm.data = r.j; adm.err = null; }
  else { adm.err = r.ok ? 'Serveren sendte et uventet svar uden kundeliste.' : r.reason; adm.at = Date.now(); }
  adm.loading = false;
  if (currentPage === 'admin') rerender(); else renderNav(currentPage);
}

async function admLoadConsent(kind = 'search') {
  const K = admConsent[kind];
  if (admStatic() || K.loading || K.data || K.used || (K.err && Date.now() - K.at < 30000)) return;
  K.loading = true;
  const r = await admFetchJson(`api/admin/google/consent-url?kind=${encodeURIComponent(kind)}`);
  if (r.ok) { K.data = r.j; K.err = null; } else { K.err = r.reason; K.at = Date.now(); }
  K.loading = false;
  if (currentPage === 'admin') rerender();
}
// Tilbage fra Google-fanen: brugte links er døde, så hent nye og opdatér kundelisten.
window.addEventListener('focus', () => {
  if (admStatic() || currentPage !== 'admin' || !Object.values(admConsent).some((k) => k.used)) return;
  admConsentReset();
  admLoad(true);
});

const admItemText = (x) => (typeof x === 'string' ? x : x?.text ?? x?.question ?? x?.prompt ?? x?.domain ?? '');
function admParseList(j, svc) {
  const { kind, field } = ADM_LIST[svc];
  const arr = Array.isArray(j) ? j : j?.[field] ?? j?.[kind] ?? j?.items ?? [];
  return Array.isArray(arr) ? arr.map(admItemText).filter(Boolean) : [];
}

async function admLoadList(slug, svc) {
  const L = admCust(slug).lists[svc] ||= { items: null, err: null, loading: false, at: 0, dirty: false, draft: '', busy: false, msg: null };
  if (admStatic() || L.loading || L.items || (L.err && Date.now() - L.at < 30000)) return;
  L.loading = true;
  const { kind } = ADM_LIST[svc];
  const r = await admFetchJson(`${admSlugUrl(slug)}/${kind}`);
  if (r.ok) { L.items = admParseList(r.j, svc); if (Number.isFinite(r.j?.max)) L.max = r.j.max; L.err = null; } else { L.err = r.reason; L.at = Date.now(); }
  L.loading = false;
  if (currentPage === 'admin') rerender();
}

function admChip(slug, svc, label, conn) {
  const st = conn?.state && ADM_STATE[conn.state] ? conn.state : 'missing';
  const [cls, sym, word] = ADM_STATE[st];
  const count = conn?.count != null && (svc === 'ai_prompts' || svc === 'competitors') ? ` (${nf.format(conn.count)})` : '';
  const reason = conn?.reason || (st === 'connected' ? (conn?.label || 'Forbindelsen virker.') : '');
  const key = `${slug}|${svc}`;
  const open = adm.chip === key;
  const rid = `adm-r-${esc(slug)}-${svc}`;
  return `<li><button type="button" class="tag ${cls} achip" data-act="adm-chip" data-key="${esc(key)}" ${reason ? `title="${esc(reason)}" aria-expanded="${open}" aria-controls="${rid}"` : 'aria-disabled="true"'}><span aria-hidden="true" class="achip-s">${sym}</span> ${esc(label)}: ${esc(word)}${esc(count)}</button>${reason && open ? `<p class="adm-reason small" id="${rid}">${esc(reason)}</p>` : ''}</li>`;
}

function pageadmin() {
  if (routeSub) return admDetail(routeSub);
  const st = admStatic();
  const d = admData();
  const right = `<div class="row">${admBtn(adm.newOpen ? 'Luk formularen' : 'Ny kunde', 'adm-new', { cls: adm.newOpen ? 'ghost' : '' })}${admBtn(adm.allBusy ? 'Opdaterer …' : 'Opdatér alle', 'adm-refresh-all', { cls: 'ghost', disabled: adm.allBusy || !d?.customers?.length })}</div>`;
  const intro = head('Opsætning · kunder (admin)', 'Kunder og <mark>forbindelser</mark>', 'Her ser du for hver kunde, hvad der er koblet på, og hvad der mangler. Tryk på en kunde for at koble resten på. Intet sendes til kunden herfra.', right);
  const ex = st ? `<div class="note eks"><b>EKSEMPELDATA.</b> ${esc(d?.note || 'Opfundne kunder til preview.')} <span id="adm-why">${esc(admWhy)}</span></div>` : '';
  if (!st && !d) {
    if (adm.err) return `${intro}<div class="result bad" role="alert"><b>Kundelisten kunne ikke hentes.</b> ${esc(adm.err)}<br><span class="small">Næste skridt: tjek at den lokale server kører (npm start), og genindlæs siden.</span></div>`;
    admLoad();
    return `${intro}<div class="card white" role="status"><p class="muted" style="margin:0">Henter kunder …</p></div>`;
  }
  const custs = Array.isArray(d?.customers) ? d.customers : [];
  const saveNote = !st && d && d.save_enabled === false ? '<p class="note"><strong>Gemning er slået fra.</strong> Du kan se og tjekke alt. Prøver du at gemme, svarer serveren med begrundelsen. Det tændes i <span class="mono">config/features.json</span>, når Lasse har sagt ja.</p>' : '';
  const nd = adm.newDraft;
  const form = adm.newOpen && !st ? `<form class="card white form adm-new" id="admNewForm" novalidate aria-labelledby="adm-new-h">
    <h2 class="adm-h" id="adm-new-h">Ny kunde</h2>
    <div class="grid g2 adm-fields">
      <label class="f" for="admNewDomain">Domæne <span class="hint">Uden https://, fx kunde.dk</span><input class="in" id="admNewDomain" name="domain" inputmode="url" autocomplete="off" spellcheck="false" required value="${esc(nd.domain)}"></label>
      <label class="f" for="admNewName">Navn<input class="in" id="admNewName" name="name" autocomplete="off" required value="${esc(nd.name)}"></label>
      <label class="f" for="admNewCity">By<input class="in" id="admNewCity" name="city" autocomplete="off" value="${esc(nd.city)}"></label>
      <label class="f" for="admNewBranch">Branche <span class="hint">Fx bilforhandler, autoværksted</span><input class="in" id="admNewBranch" name="branch" autocomplete="off" value="${esc(nd.branch)}"></label>
    </div>
    <div class="row"><button class="btn" type="submit" ${adm.newBusy ? 'disabled' : ''}>${adm.newBusy ? 'Opretter …' : 'Opret kunde'}</button><button class="btn quiet" type="button" data-act="adm-new">Annullér</button></div>
    <div aria-live="polite">${admMsg(adm.newMsg)}</div></form>` : '';
  const list = custs.length
    ? `<ul class="adm-list">${custs.map((c) => `<li class="card white adm-row"><div class="adm-row-top"><h2 class="adm-h"><a href="#/admin/${esc(encodeURIComponent(c.slug))}">${esc(c.name || c.domain)}</a>${d.example ? ` ${EKS}` : ''}</h2><span class="adm-dom mono small">${esc(c.domain)}${c.city ? ` · ${esc(c.city)}` : ''}</span></div><ul class="adm-chips" aria-label="Forbindelser for ${esc(c.name || c.domain)}">${ADM_SVC.map(([svc, label]) => admChip(c.slug, svc, label, c.connections?.[svc])).join('')}</ul></li>`).join('')}</ul>`
    : `<div class="card white exc-empty" role="status"><p class="k">Ingen kunder</p><p style="margin:0">Ingen kunder endnu. Tryk Ny kunde for at koble den første på.</p></div>`;
  return `${intro}${ex}${saveNote}${form}<div aria-live="polite">${admMsg(adm.allMsg)}</div>${list}`;
}

function admStatusLine(conn) {
  const st = conn?.state && ADM_STATE[conn.state] ? conn.state : 'missing';
  const [cls, sym, word] = ADM_STATE[st];
  const bits = [];
  if (conn?.label || conn?.property_id) bits.push(`<span class="mono">${esc(conn.label || conn.property_id)}</span>`);
  if (conn?.checked_at) bits.push(`tjekket ${esc(dk(conn.checked_at))}`);
  return `<div class="row"><span class="tag ${cls}"><span aria-hidden="true">${sym}</span> ${esc(word)}</span>${bits.length ? `<span class="small muted adm-dom">${bits.join(' · ')}</span>` : ''}</div>${conn?.reason ? `<p class="small adm-reason">${esc(conn.reason)}</p>` : ''}`;
}

function admGoogleCard(c, svc, label) {
  const conn = c.connections?.[svc];
  const C = admCust(c.slug);
  const P = C.props[svc];
  const kind = svc === 'gbp' ? 'gbp' : 'search';
  const K = admConsent[kind];
  const cs = K.data;
  const missing = !admStatic() && cs && Array.isArray(cs.missing_scopes) && cs.missing_scopes.length;
  const lead = kind === 'gbp'
    ? '<strong>Business Profile er ikke forbundet.</strong> Det skal du (Lasse) gøre selv én gang med din egen Google-konto. Det er et separat samtykke, fordi Google ikke har en ren læseadgang til Business Profile.'
    : '<strong>Google mangler adgang.</strong> Det skal du (Lasse) gøre selv én gang: log ind med din egen Google-konto og godkend. Kun læseadgang til Search Console og Analytics.';
  const btn = kind === 'gbp' ? 'Forbind Business Profile' : 'Giv adgang i Google';
  const consent = !admStatic() && K.used
    ? `<div class="note info" role="status"><p style="margin:0">Linket er brugt. Gå tilbage hertil, når du har godkendt (eller annulleret) i Google; siden henter så et nyt link og tjekker adgangen.</p></div>`
    : missing
      ? `<div class="note warn"><p style="margin:0 0 8px">${lead}</p>${cs.notice ? `<p class="small" style="margin:0 0 8px">${esc(cs.notice)}</p>` : ''}${cs.url ? `<a class="btn sm" href="${esc(cs.url)}" target="_blank" rel="noopener noreferrer" data-act="adm-consent-open" data-kind="${kind}">${btn}</a>` : ''}${cs.reason ? `<p class="small" style="margin:8px 0 0">${esc(cs.reason)}</p>` : ''}</div>` : '';
  let props = '';
  if (P?.loading) props = '<p class="small muted" role="status">Henter ejendomme fra Google …</p>';
  else if (P?.err) props = `<div class="result bad" role="alert">${esc(P.err)}<br><span class="small">Næste skridt: tjek at kunden har givet adgang, og tryk Tjek adgang igen.</span></div>`;
  else if (P?.items && !P.items.length) props = `<div class="result info" role="status">${esc(P.reason || 'Google viser ingen ejendomme for dette domæne endnu. Kunden har måske ikke givet adgang.')} Send beskeden, og tjek igen senere.</div>`;
  else if (P?.items) {
    const sel = P.sel ?? P.items.find((i) => i.match)?.id ?? null;
    props = `<fieldset class="adm-props"><legend class="small"><b>Vælg ${esc(label)}-ejendom</b></legend>${P.items.map((i, n) => `<label class="adm-radio"><input type="radio" name="adm-prop-${svc}" value="${esc(i.id)}" data-i="${n}" ${String(i.id) === String(sel) ? 'checked' : ''}> <span>${esc(i.label || i.id)}${i.match ? ' <span class="tag ok">Passer til domænet</span>' : ''}</span></label>`).join('')}</fieldset>
      <div class="row">${admBtn(P.busy ? 'Gemmer …' : 'Brug denne', 'adm-use', { data: `data-svc="${svc}"`, disabled: P.busy })}</div>`;
  }
  const copy = C.copy[svc];
  const copyFb = copy?.text != null ? `<label class="f small">Kopiér teksten selv (markér og kopiér)<textarea class="in" readonly rows="5">${esc(copy.text)}</textarea></label>` : copy?.err ? `<div class="result bad" role="alert">${esc(copy.err)}</div>` : copy?.ok ? '<p class="small adm-ok" role="status"><span aria-hidden="true">✓</span> Kopieret. Indsæt beskeden i din egen mail til kunden.</p>' : '';
  return `<section class="card white adm-card" aria-labelledby="adm-h-${svc}"><h2 class="adm-h" id="adm-h-${svc}">${esc(label)}</h2>${admStatusLine(conn)}
    <ol class="steps">${ADM_STEPS[svc].map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    ${consent}
    <div class="row">${admBtn('Kopiér besked til kunden', 'adm-copy', { cls: 'ghost sm', data: `data-svc="${svc}"` })}${admBtn(P?.loading ? 'Tjekker …' : 'Tjek adgang', 'adm-props', { cls: 'sm', data: `data-svc="${svc}"`, disabled: P?.loading })}</div>
    <div aria-live="polite">${copyFb}${props}${admMsg(C.msg[svc])}</div></section>`;
}

// Platform og leveringsmåde (lib/platform_detect.mjs + lib/publishers/index.mjs deliveryFor). Findes ved "Opdatér".
function admPlatformCard(c) {
  const p = c.platform || { state: 'missing', reason: 'Ikke tjekket endnu. Tryk "Opdatér" for at læse forsiden én gang.' };
  const d = c.delivery || { mode: 'export', label: 'Pakke til download', reason: 'Platformen er ikke fundet endnu.' };
  const found = p.state === 'connected' ? `<p class="small" style="margin:0"><b>${esc(p.name || p.platform)}</b> · sikkerhed ${Math.round((Number(p.confidence) || 0) * 100)} %${p.headless ? ` · tegn på ${esc(p.headless)}` : ''}</p>${(p.evidence || []).length ? `<ul class="small adm-reason">${p.evidence.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}` : '';
  return `<section class="card white adm-card" aria-labelledby="adm-h-platform"><h2 class="adm-h" id="adm-h-platform">Platform og levering</h2>${admStatusLine({ ...p, label: undefined, property_id: undefined })}${found}
    <p class="small" style="margin:8px 0 0">Levering: <span class="tag ${d.mode === 'draft' ? 'ok' : 'neutral'}">${esc(d.label)}</span></p>${d.reason ? `<p class="small adm-reason">${esc(d.reason)}</p>` : ''}</section>`;
}

function admWpCard(c) {
  const conn = c.connections?.wordpress || {};
  const C = admCust(c.slug);
  const st = admStatic();
  const yn = (v) => (v == null ? 'ukendt' : v ? 'ja' : 'nej');
  const known = conn.username || conn.role || conn.wp_version || conn.yoast != null
    ? `<p class="small" style="margin:0">Bruger: ${esc(conn.username || 'ukendt')} · rolle: ${esc(conn.role || 'ukendt')} · WordPress ${esc(conn.wp_version || 'ukendt')} · Yoast: ${yn(conn.yoast)}</p>` : '';
  const user = C.wpUser ?? conn.username ?? '';
  const site = C.wpSite ?? '';
  return `<section class="card white adm-card" aria-labelledby="adm-h-wordpress"><h2 class="adm-h" id="adm-h-wordpress">WordPress</h2>${admStatusLine(conn)}${known}
    <p class="small" style="margin:4px 0 0"><b>Sådan laver du et application password:</b></p>
    <ol class="steps">${ADM_WP_STEPS.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <form class="form" id="admWpForm" data-slug="${esc(c.slug)}" autocomplete="off" novalidate>
      <label class="f" for="admWpSite">Site-adresse <span class="hint">Valgfri. Tom = https://${esc(c.domain)}</span><input class="in" id="admWpSite" name="site_url" type="url" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(site)}" ${st ? 'readonly aria-readonly="true"' : ''}></label>
      <label class="f" for="admWpUser">Brugernavn<input class="in" id="admWpUser" name="username" autocomplete="off" spellcheck="false" required value="${esc(user)}" ${st ? 'readonly aria-readonly="true"' : ''}></label>
      <label class="f" for="admWpPw">Application password <span class="hint">Sendes kun til den lokale server til dette ene tjek. Feltet tømmes med det samme.</span><input class="in" id="admWpPw" name="app_password" type="password" autocomplete="new-password" spellcheck="false" required ${st ? 'readonly aria-readonly="true"' : ''}></label>
      <div class="row">${admBtn(C.wpBusy ? 'Tjekker …' : 'Tjek forbindelse', '', { type: 'submit', disabled: C.wpBusy })}</div>
    </form><div aria-live="polite">${admMsg(C.wpMsg)}</div></section>`;
}

function admListCard(c, svc, label) {
  const { unit, ph } = ADM_LIST[svc];
  const conn = c.connections?.[svc];
  const st = admStatic();
  const C = admCust(c.slug);
  const L = C.lists[svc] ||= { items: null, err: null, loading: false, at: 0, dirty: false, draft: '', busy: false, msg: null };
  const max = L.max ?? admLimit(svc);
  const exArr = st ? c[ADM_LIST[svc].kind] ?? c[ADM_LIST[svc].field] : null;
  if (st && !L.items && Array.isArray(exArr)) L.items = exArr.map(admItemText).filter(Boolean);
  if (st && !L.items) return `<section class="card white adm-card" aria-labelledby="adm-h-${svc}"><h2 class="adm-h" id="adm-h-${svc}">${esc(label)}</h2>${admStatusLine(conn)}<p class="small" style="margin:0">EKSEMPELDATA: ${nf.format(conn?.count ?? 0)} ${unit} er valgt (højst ${max}). Selve listen kan ses og rettes på den lokale server.</p><div class="row">${admBtn('Tilføj', '')}${admBtn('Gem listen', '')}</div></section>`;
  const head2 = `<h2 class="adm-h" id="adm-h-${svc}">${esc(label)}</h2>${admStatusLine(conn)}`;
  if (!st && !L.items) {
    if (L.err) return `<section class="card white adm-card" aria-labelledby="adm-h-${svc}">${head2}<div class="result bad" role="alert">${esc(L.err)}<br><span class="small">Næste skridt: genindlæs siden om lidt.</span></div></section>`;
    return `<section class="card white adm-card" aria-labelledby="adm-h-${svc}">${head2}<p class="small muted" role="status">Henter listen …</p></section>`;
  }
  const items = L.items;
  const full = items.length >= max;
  const what = svc === 'competitors' ? 'Konkurrenternes offentlige sider læses høfligt én gang om ugen. Skriv kun domænet.' : 'Spørgsmål, som kunderne kunne stille en AI. Vi tester, om kunden bliver nævnt i svaret.';
  return `<section class="card white adm-card" aria-labelledby="adm-h-${svc}">${head2}
    <p class="small" style="margin:0">${esc(what)} <b>${nf.format(items.length)}/${max} ${unit}</b> (højst ${max}).</p>
    ${items.length ? `<ul class="adm-items">${items.map((x, i) => `<li><span>${esc(x)}</span>${st ? '' : `<button class="btn quiet sm" type="button" data-act="adm-list-del" data-svc="${svc}" data-i="${i}" aria-label="Fjern: ${esc(x)}">Fjern</button>`}</li>`).join('')}</ul>` : `<p class="small muted" style="margin:0">Ingen ${unit} endnu. Tilføj ${svc === 'competitors' ? 'det første domæne' : 'det første spørgsmål'} herunder.</p>`}
    <form class="adm-add" id="admAdd-${svc}" data-svc="${svc}" novalidate><label class="f" for="admIn-${svc}">${svc === 'competitors' ? 'Nyt domæne' : 'Nyt spørgsmål'}</label><div class="obrow"><input class="in" id="admIn-${svc}" name="v" autocomplete="off" ${svc === 'competitors' ? 'inputmode="url" spellcheck="false"' : ''} placeholder="${esc(ph)}" value="${esc(L.draft)}" ${st || full ? 'disabled' : ''}>${st ? admBtn('Tilføj', '') : `<button class="btn ghost" type="submit" ${full ? 'disabled aria-describedby="admFull-' + svc + '"' : ''}>Tilføj</button>`}</div>${full && !st ? `<p class="why-off" id="admFull-${svc}">Grænsen er nået (${max}). Fjern et punkt for at tilføje et nyt.</p>` : ''}</form>
    <div class="row">${admBtn(L.busy ? 'Gemmer …' : 'Gem listen', 'adm-list-save', { data: `data-svc="${svc}"`, disabled: L.busy || !L.dirty })}${L.dirty && !st ? '<span class="small muted">Ikke gemt endnu.</span>' : ''}</div>
    <div aria-live="polite">${admMsg(L.msg)}</div></section>`;
}

/* ---------- Mål for samarbejdet (lib/goals.mjs): kort på #/admin/<kunde> og kundens side #/maal ---------- */
// Server: GET/PUT api/admin/customers/<kunde>/goals, POST …/goals/link; kunden: POST api/goals/<kunde>/view|answers med
// tokenet i kroppen (det står kun i adressens #-del). Vægte regnes af serveren. Statisk preview: S.goals_example (EKSEMPELDATA).
// Forslag til AI-testspørgsmål lægges kun i listen på AI-kortet; Lasse gemmer selv. Intet gemmes, mens goals_save er slukket.
const gl = { admin: {}, cust: { key: null, data: null, err: null, loading: false, draft: null, busy: false, msg: null, more: false } };
const glA = (slug) => (gl.admin[slug] ||= { data: null, err: null, loading: false, at: 0, draft: null, busy: false, msg: null, more: false, linkBusy: false, linkMsg: null, sugMsg: null });
const glDraft = (answers) => JSON.parse(JSON.stringify(answers || {}));
const glState = (scope) => (scope === 'cust' ? gl.cust : routeSub ? glA(routeSub) : null);
const glPct = (w) => `${Math.round((w || 0) * 100)} %`;

async function admLoadGoals(slug, force = false) {
  const G = glA(slug);
  if (admStatic() || G.loading || (!force && (G.data || (G.err && Date.now() - G.at < 30000)))) return;
  G.loading = true;
  const r = await admFetchJson(`${admSlugUrl(slug)}/goals`);
  if (r.ok && Array.isArray(r.j.questions)) { G.data = r.j; G.err = null; if (!G.draft || force) G.draft = glDraft(r.j.answers); } else { G.err = r.ok ? 'Serveren sendte et uventet svar.' : r.reason; G.at = Date.now(); }
  G.loading = false;
  if (currentPage === 'admin') rerender();
}

// Fælles formular. Hvert spørgsmål er et fieldset med flere valg, "Lidt af hvert", "Ved ikke" og fritekst.
function glForm(view, st, scope, { saveBtn }) {
  const sp = view.special || { all: { id: '_alt', label: 'Lidt af hvert' }, unknown: { id: '_vedikke', label: 'Ved ikke' } };
  const qs = [...(view.questions || []), ...(st.more ? view.more || [] : [])];
  const d = st.draft || {};
  const box = (q, id, label) => { const on = (d[q.id]?.options || []).includes(id); return `<label class="gq-opt${id.startsWith('_') ? ' gq-sp' : ''}"><input type="checkbox" data-scope="${scope}" data-gq="${esc(q.id)}" value="${esc(id)}" ${on ? 'checked' : ''}> <span>${esc(label)}</span></label>`; };
  const fs = qs.map((q, n) => {
    const hid = `${scope}-gq-h-${n}`;
    const opts = [...q.options.map((o) => box(q, o.id, o.label)), ...(q.all_option ? [box(q, sp.all.id, sp.all.label)] : []), box(q, sp.unknown.id, sp.unknown.label)].join('');
    return `<fieldset class="gq"${q.help ? ` aria-describedby="${hid}"` : ''}><legend>${esc(q.text)}</legend>${q.help ? `<p class="small muted gq-help" id="${hid}">${esc(q.help)}</p>` : ''}<div class="gq-opts">${opts}</div>
      <label class="f gq-text" for="${scope}-gq-t-${n}">Andet eller jeres egne ord <span class="hint">Valgfrit, højst ${q.text_max || 300} tegn.</span><input class="in" id="${scope}-gq-t-${n}" data-scope="${scope}" data-gq-text="${esc(q.id)}" maxlength="${q.text_max || 300}" autocomplete="off" value="${esc(d[q.id]?.text || '')}"></label></fieldset>`;
  }).join('');
  const moreN = (view.more || []).length;
  const more = moreN ? `<button class="btn ghost sm" type="button" data-act="goal-more" data-scope="${scope}" aria-expanded="${st.more}">${st.more ? 'Vis færre spørgsmål' : `Vis ${moreN} spørgsmål mere`}</button>` : '';
  return `<form class="gq-form" id="goalsForm-${scope}" data-scope="${scope}" novalidate><p class="small muted" style="margin:0">Alle spørgsmål er valgfrie. Sæt gerne flere krydser.</p>${fs}<div class="row">${more}${saveBtn}</div></form>`;
}

const glWeights = (ws) => (ws?.length ? `<ul class="gq-w" aria-label="Vægt pr. mål">${ws.map((w) => `<li><span class="gq-wl">${esc(w.label)}</span><span class="bar" aria-hidden="true"><i style="width:${Math.round(w.weight * 100)}%"></i></span><span class="mono small">${glPct(w.weight)}</span></li>`).join('')}</ul>` : '<p class="small muted" style="margin:0">Ingen mål valgt endnu. Uden mål rangeres opgaverne som hidtil.</p>');

function admGoalsCard(c) {
  const st = admStatic();
  const G = glA(c.slug);
  const h = '<h2 class="adm-h" id="adm-h-goals">Mål for samarbejdet</h2>';
  const wrap = (body) => `<section class="card white adm-card adm-goals" aria-labelledby="adm-h-goals">${h}${body}</section>`;
  let v;
  if (st) {
    v = S.goals_example && S.goals_example.slug === c.slug ? S.goals_example : null;
    if (!v) return wrap('<p class="small" style="margin:0">EKSEMPELDATA: målene vises kun for Eksempel Auto i preview. På den lokale server stiller kortet spørgsmål ud fra kundens branche og hjemmeside.</p>');
  } else {
    admLoadGoals(c.slug);
    if (G.err && !G.data) return wrap(`<div class="result bad" role="alert">${esc(G.err)}<br><span class="small">Næste skridt: genindlæs siden om lidt.</span></div>`);
    if (!G.data) return wrap('<p class="small muted" role="status">Henter spørgsmål …</p>');
    v = G.data;
  }
  if (!G.draft) G.draft = glDraft(v.answers);
  const branch = (v.branches || []).filter((b) => b.id !== 'generic' || v.branches.length === 1).map((b) => b.label).join(', ');
  const basis = v.evidence?.pages ? `ud fra branchen og ${nf.format(v.evidence.pages)} sider i seneste scanning` : 'ud fra branchen (ingen scanning endnu)';
  const saved = v.revision ? `Gemt ${esc(dk(v.saved_at))} af ${v.saved_by === 'kunden' ? 'kunden' : 'dig'} · udgave ${nf.format(v.revision)}${v.history?.length ? ` · ${nf.format(v.history.length)} tidligere i historikken` : ''}` : 'Ikke gemt endnu.';
  const excl = v.excluded?.length ? `<p class="small" style="margin:0"><b>Ikke mere af:</b> ${v.excluded.map((x) => esc(x.label)).join(', ')}. Systemet laver ikke indhold om det.</p>` : '';
  const off = !st && v.save_enabled === false ? `<p class="note small" style="margin:0"><strong>Gemning er slået fra</strong> (goals_save). Tryk "Gem mål" for at se, hvordan vægtene bliver; intet gemmes.</p>` : '';
  const L = admCust(c.slug).lists.ai_prompts;
  const sug = (v.ai_prompt_suggestions || []);
  const sugHtml = sug.length ? `<div><p class="small" style="margin:0 0 6px"><b>Forslag til AI-testspørgsmål ud fra målene</b> (gemmes ikke af sig selv):</p><ul class="adm-items">${sug.map((s, i) => `<li><span>${esc(s.text)} <span class="tag neutral">${esc(s.label)}</span></span>${st ? '' : `<button class="btn quiet sm" type="button" data-act="goal-sug" data-i="${i}" ${L?.items && !L.items.includes(s.text) ? '' : 'disabled'} aria-label="Læg i AI-testspørgsmål: ${esc(s.text)}">Læg i listen</button>`}</li>`).join('')}</ul><div aria-live="polite">${admMsg(G.sugMsg)}</div></div>` : '';
  const link = st ? '' : `<div class="row">${admBtn(G.linkBusy ? 'Laver link …' : 'Lav link til kunden', 'goal-link', { cls: 'ghost sm', disabled: G.linkBusy })}<span class="small muted">Kunden kan selv svare. Virker kun på denne computer, indtil der er hosting.</span></div><div aria-live="polite">${admMsg(G.linkMsg)}</div>`;
  const saveBtn = admBtn(G.busy ? 'Gemmer …' : 'Gem mål', '', { type: 'submit', disabled: G.busy });
  return wrap(`<p class="small" style="margin:0">Spørgsmålene er valgt ${esc(basis)}${branch ? ` (${esc(branch)})` : ''}. Svarene vægter planlæggeren, rådgiveren og autopiloten.${st ? ` ${EKS}` : ''}</p>
    ${glWeights(v.weights)}${excl}<p class="small muted" style="margin:0">${saved}</p>${off}
    <details class="gq-d" ${v.revision ? '' : 'open'}><summary>Svar på spørgsmålene</summary>${glForm(v, G, 'admin', { saveBtn })}</details>
    <div aria-live="polite">${admMsg(G.msg)}</div>${sugHtml}${link}`);
}

async function glSubmit(scope) {
  const st = glState(scope);
  if (!st || st.busy || MODE() !== 'server') return;
  const answers = {};
  for (const [q, a] of Object.entries(st.draft || {})) if (a?.options?.length || (a?.text || '').trim()) answers[q] = { options: a.options || [], ...(a.text?.trim() ? { text: a.text.trim() } : {}) };
  st.busy = true; st.msg = null; rerender();
  let r;
  if (scope === 'cust') {
    const { slug, token } = glParams();
    try {
      const res = await fetch(`api/goals/${encodeURIComponent(slug)}/answers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, answers, revision: st.data?.revision ?? 0 }) });
      const j = await res.json().catch(() => ({}));
      r = res.ok && j.ok !== false ? { ok: true, j } : { ok: false, reason: j.reason || j.error || `Serveren afviste svaret (${res.status}).` };
    } catch { r = { ok: false, reason: 'Kunne ikke nå serveren.' }; }
    st.busy = false;
    st.msg = r.ok ? { ok: true, text: 'Tak. Jeres svar er gemt. I kan altid ændre dem via samme link.' } : { ok: false, text: r.reason };
    if (r.ok && st.data) st.data.revision = r.j.revision;
  } else {
    const slug = routeSub;
    r = await admFetchJson(`${admSlugUrl(slug)}/goals`, { method: 'PUT', body: { answers, revision: st.data?.revision ?? 0 } });
    st.busy = false;
    const pv = r.j?.preview?.weights;
    if (r.ok) { st.msg = { ok: true, text: `Målene er gemt (udgave ${r.j.revision}).` }; await admLoadGoals(slug, true); }
    else st.msg = pv ? { ok: true, info: true, text: `${r.reason} Sådan ville vægtene blive: ${pv.length ? pv.map((w) => `${w.label} ${glPct(w.weight)}`).join(', ') : 'ingen mål valgt'}.` } : { ok: false, text: r.reason };
  }
  rerender();
  document.querySelector(`#goalsForm-${scope} [type="submit"]`)?.focus();
}

document.addEventListener('change', (e) => {
  const el = e.target;
  if (!el.dataset?.gq) return;
  const st = glState(el.dataset.scope);
  if (!st) return;
  st.draft ||= {};
  const a = (st.draft[el.dataset.gq] ||= { options: [], text: '' });
  let o = a.options.filter((x) => x !== el.value);
  if (el.checked) {
    // "Ved ikke" udelukker de andre valg og omvendt (rettes direkte i DOM, så fokus bliver, hvor det er).
    const others = [...el.closest('fieldset').querySelectorAll('input[type="checkbox"]')].filter((x) => x !== el);
    if (el.value === '_vedikke') { o = []; others.forEach((x) => { x.checked = false; }); }
    else { o = o.filter((x) => x !== '_vedikke'); others.forEach((x) => { if (x.value === '_vedikke') x.checked = false; }); }
    o.push(el.value);
  }
  a.options = o;
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (!el.dataset?.gqText) return;
  const st = glState(el.dataset.scope);
  if (!st) return;
  st.draft ||= {};
  (st.draft[el.dataset.gqText] ||= { options: [], text: '' }).text = el.value;
});
document.addEventListener('submit', (e) => {
  if (!e.target.classList?.contains('gq-form')) return;
  e.preventDefault();
  glSubmit(e.target.dataset.scope);
});
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act^="goal-"]');
  if (!t || t.disabled) return;
  const act = t.dataset.act;
  if (act === 'goal-more') { const st = glState(t.dataset.scope); if (!st) return; st.more = !st.more; rerender(); document.querySelector(`[data-act="goal-more"][data-scope="${t.dataset.scope}"]`)?.focus(); return; }
  if (admStatic() || !routeSub) return;
  const slug = routeSub;
  const G = glA(slug);
  if (act === 'goal-sug') {
    const s = G.data?.ai_prompt_suggestions?.[+t.dataset.i];
    const L = admCust(slug).lists.ai_prompts;
    if (!s || !L?.items) return;
    const max = L.max ?? admLimit('ai_prompts');
    if (L.items.length >= max) G.sugMsg = { ok: false, text: `Listen er fuld (højst ${max}). Fjern et spørgsmål først.` };
    else { L.items = [...L.items, s.text]; L.dirty = true; G.sugMsg = { ok: true, text: 'Lagt i listen på kortet AI-testspørgsmål. Tryk "Gem listen" dér for at gemme.' }; }
    rerender(); return;
  }
  if (act === 'goal-link') {
    if (G.linkBusy) return;
    G.linkBusy = true; G.linkMsg = null; rerender();
    const r = await admFetchJson(`${admSlugUrl(slug)}/goals/link`, { method: 'POST' });
    G.linkBusy = false;
    if (r.ok && typeof r.j.link === 'string') {
      const url = `${location.origin}${location.pathname}${r.j.link}`;
      G.linkMsg = { ok: true, html: `<b>Link til kunden</b> (virker til ${esc(dk(r.j.expires_at))}, kun på denne computer): <span class="mono small" style="overflow-wrap:anywhere">${esc(url)}</span><br><span class="small">Send det selv. Et nyt link gør det gamle ugyldigt.</span>` };
    } else G.linkMsg = { ok: false, text: r.reason || 'Linket kunne ikke laves.' };
    rerender();
  }
});

// Kundens side: #/maal?kunde=…&token=… (tokenet sendes kun i kroppen, aldrig i en adresse til serveren).
function glParams() { const q = new URLSearchParams(location.hash.split('?')[1] || ''); return { slug: q.get('kunde') || '', token: q.get('token') || '' }; }
async function glLoadCust(slug, token) {
  const C = gl.cust;
  C.loading = true;
  try {
    const r = await fetch(`api/goals/${encodeURIComponent(slug)}/view`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && Array.isArray(j.questions)) { C.data = j; C.draft = glDraft(j.answers); } else C.err = j.reason || j.error || `Kunne ikke hente spørgsmålene (${r.status}).`;
  } catch { C.err = 'Kunne ikke nå serveren.'; }
  C.loading = false;
  if (currentPage === 'maal') rerender();
}

function pagemaal() {
  const intro = head('Mål for samarbejdet', 'Hvad skal vi <mark>hjælpe jer med</mark>?', 'Sæt kryds ved det, der passer. Alle spørgsmål er valgfrie, og "Lidt af hvert" er et fint svar. I kan altid ændre svarene senere.');
  const C = gl.cust;
  let v; let ex = false;
  if (MODE() !== 'server') { v = S.goals_example; ex = true; if (!v) return `${intro}<div class="card white"><p class="muted" style="margin:0">Ingen spørgsmål i denne visning.</p></div>`; }
  else {
    const { slug, token } = glParams();
    if (!slug || !token) return `${intro}<div class="result bad" role="alert">Linket mangler kunde eller kode. Brug hele linket, I fik tilsendt.</div>`;
    if (C.key !== `${slug}|${token}`) { Object.assign(C, { key: `${slug}|${token}`, data: null, err: null, draft: null, busy: false, msg: null, more: false }); glLoadCust(slug, token); }
    if (C.err && !C.data) return `${intro}<div class="result bad" role="alert">${esc(C.err)}</div>`;
    if (!C.data) return `${intro}<div class="card white" role="status"><p class="muted" style="margin:0">Henter spørgsmålene …</p></div>`;
    v = C.data;
  }
  if (!C.draft) C.draft = glDraft(v.answers);
  const saveBtn = ex ? `<button class="btn" type="button" disabled aria-describedby="gq-why">Send svar</button><span class="small muted" id="gq-why">EKSEMPELDATA: virker kun via kundens link på den lokale server.</span>`
    : v.save_enabled === false ? `<button class="btn" type="button" disabled aria-describedby="gq-why">Send svar</button><span class="small muted" id="gq-why">Svar kan ikke gemmes endnu. Kontakt os, så tager vi dem sammen.</span>`
    : `<button class="btn" type="submit" ${C.busy ? 'disabled' : ''}>${C.busy ? 'Sender …' : 'Send svar'}</button>`;
  return `${intro}${ex ? '<div class="note eks"><b>EKSEMPELDATA.</b> Sådan ser kundens side ud. Opfundet kunde; intet sendes.</div>' : ''}
  <section class="card white adm-goals" aria-label="Spørgsmål til ${esc(v.customer?.name || 'jer')}">${glForm(v, C, 'cust', { saveBtn })}<div aria-live="polite">${admMsg(C.msg)}</div></section>`;
}

function admDetail(slug) {
  const st = admStatic();
  const d = admData();
  const back = '<a class="btn quiet sm" href="#/admin"><span aria-hidden="true">←</span> Alle kunder</a>';
  if (!st && !d) {
    const intro = head('Opsætning · kunder (admin)', 'Kunde', '', back);
    if (adm.err) return `${intro}<div class="result bad" role="alert"><b>Kunden kunne ikke hentes.</b> ${esc(adm.err)}<br><span class="small">Næste skridt: tjek at den lokale server kører (npm start), og genindlæs siden.</span></div>`;
    admLoad();
    return `${intro}<div class="card white" role="status"><p class="muted" style="margin:0">Henter kunden …</p></div>`;
  }
  const c = (d?.customers || []).find((x) => x.slug === slug);
  if (!c) return `${head('Opsætning · kunder (admin)', 'Kunden findes ikke', '', back)}<div class="result bad" role="alert">Der er ingen kunde med navnet "${esc(slug)}". <a href="#/admin">Gå tilbage til kundelisten</a> og vælg en kunde derfra.</div>`;
  if (!st) { admLoadConsent('search'); admLoadConsent('gbp'); admLoadList(slug, 'ai_prompts'); admLoadList(slug, 'competitors'); }
  const C = admCust(slug);
  const right = `<div class="row">${back}${admBtn(C.refreshBusy ? 'Opdaterer …' : 'Opdatér', 'adm-refresh', { cls: 'ghost sm', disabled: C.refreshBusy })}</div>`;
  const lede = [c.domain && `<span class="mono">${esc(c.domain)}</span>`, c.city && esc(c.city), c.branch && esc(c.branch)].filter(Boolean).join(' · ');
  const ex = st ? `<div class="note eks"><b>EKSEMPELDATA.</b> ${esc(d?.note || 'Opfundet kunde til preview.')} <span id="adm-why">${esc(admWhy)}</span></div>` : '';
  const cErr = admConsent.search.err || admConsent.gbp.err;
  const consentErr = !st && cErr ? `<p class="note warn small">Kunne ikke spørge Google om adgangen: ${esc(cErr)} Tjek adgang virker måske ikke, før det er løst.</p>` : '';
  const cards = ADM_SVC.map(([svc, label]) => (ADM_STEPS[svc] ? admGoogleCard(c, svc, label) : svc === 'wordpress' ? admWpCard(c) : admListCard(c, svc, label))).join('');
  return `${head(`Kunder (admin) · ${c.city || 'kunde'}`, esc(c.name || c.domain) + (d.example ? ` ${EKS}` : ''), lede, right)}${ex}${consentErr}
  <div aria-live="polite">${admMsg(C.refreshMsg)}</div>
  <div class="grid g2 adm-cards">${admPlatformCard(c)}${cards}</div>
  ${admGoalsCard(c)}
  <p class="small"><a href="#/udvikling?kunde=${esc(encodeURIComponent(slug))}">Se kundens udvikling over tid →</a></p>`;
}

const admFocus = (sel) => document.querySelector(sel)?.focus();

async function admClick(t) {
  const act = t.dataset.act;
  const slug = routeSub;
  if (act === 'adm-consent-open') {
    // Linket åbnes i en ny fane af browseren (intet preventDefault). Herefter er det brugt og skjules.
    const K = admConsent[t.dataset.kind]; if (!K) return;
    K.used = true; K.data = null;
    setTimeout(() => { if (currentPage === 'admin') rerender(); }, 0);
    return;
  }
  if (act === 'adm-chip') { if (t.getAttribute('aria-disabled') === 'true') return; adm.chip = adm.chip === t.dataset.key ? null : t.dataset.key; rerender(); admFocus(`[data-act="adm-chip"][data-key="${CSS.escape(t.dataset.key)}"]`); return; }
  if (admStatic()) return;
  if (act === 'adm-new') { adm.newOpen = !adm.newOpen; adm.newMsg = null; rerender(); admFocus(adm.newOpen ? '#admNewDomain' : '[data-act="adm-new"]'); return; }
  if (act === 'adm-refresh-all') {
    if (adm.allBusy) return;
    admConsentReset();
    adm.allBusy = true; adm.allMsg = null; rerender();
    const r = await admFetchJson('api/admin/refresh-all', { method: 'POST' });
    adm.allBusy = false;
    // Serveren sender de tjekkede forbindelser med; med gem slukket er de vist, men ikke gemt, så listen hentes ikke igen.
    if (r.ok && Array.isArray(r.j.customers) && adm.data) adm.data = { ...adm.data, customers: r.j.customers };
    adm.allMsg = r.ok ? (r.j.reason ? { ok: true, info: true, text: `Alle kunder er tjekket. ${r.j.reason}` } : { ok: true, text: 'Alle kunder er tjekket igen.' }) : { ok: false, text: r.reason };
    rerender(); return;
  }
  if (!slug) return;
  const C = admCust(slug);
  if (act === 'adm-refresh') {
    if (C.refreshBusy) return;
    admConsentReset(); // nyt samtykke-link ved "Opdatér"
    C.refreshBusy = true; C.refreshMsg = null; rerender();
    const r = await admFetchJson(`${admSlugUrl(slug)}/refresh`, { method: 'POST' });
    C.refreshBusy = false;
    if (r.ok && r.j.customer?.slug === slug && adm.data) adm.data = { ...adm.data, customers: adm.data.customers.map((x) => (x.slug === slug ? r.j.customer : x)) };
    C.refreshMsg = r.ok ? (r.j.reason ? { ok: true, info: true, text: `Forbindelserne er tjekket. ${r.j.reason}` } : { ok: true, text: 'Forbindelserne er tjekket igen.' }) : { ok: false, text: r.reason };
    rerender(); return;
  }
  const svc = t.dataset.svc;
  if (act === 'adm-copy') {
    C.copy[svc] = null;
    const r = await admFetchJson(`${admSlugUrl(slug)}/message/${encodeURIComponent(svc)}`);
    if (!r.ok || typeof r.j.text !== 'string') C.copy[svc] = { err: r.ok ? 'Serveren sendte ingen tekst.' : r.reason };
    else {
      try { await navigator.clipboard.writeText(r.j.text); C.copy[svc] = { ok: true }; setTimeout(() => { if (C.copy[svc]?.ok) { C.copy[svc] = null; if (currentPage === 'admin') rerender(); } }, 4000); }
      catch { C.copy[svc] = { text: r.j.text }; }
    }
    rerender(); admFocus(`[data-act="adm-copy"][data-svc="${svc}"]`); return;
  }
  if (act === 'adm-props') {
    const d = admData(); const c = d?.customers?.find((x) => x.slug === slug);
    C.props[svc] = { loading: true }; C.msg[svc] = null; rerender();
    const r = await admFetchJson(`api/admin/google/properties?service=${encodeURIComponent(svc)}&domain=${encodeURIComponent(c?.domain || '')}`);
    C.props[svc] = r.ok ? { items: Array.isArray(r.j.items) ? r.j.items : [], reason: r.j.reason || '' } : { err: r.reason };
    rerender(); admFocus(`input[name="adm-prop-${svc}"]:checked`) ; if (!document.querySelector(`input[name="adm-prop-${svc}"]:checked`)) admFocus(`[data-act="adm-props"][data-svc="${svc}"]`);
    return;
  }
  if (act === 'adm-use') {
    const P = C.props[svc]; if (!P?.items || P.busy) return;
    const el = document.querySelector(`input[name="adm-prop-${svc}"]:checked`);
    if (!el) { C.msg[svc] = { ok: false, text: 'Vælg først en ejendom på listen.' }; rerender(); return; }
    const item = P.items[+el.dataset.i];
    P.sel = item.id; P.busy = true; C.msg[svc] = null; rerender();
    const r = await admFetchJson(`${admSlugUrl(slug)}/connections/${encodeURIComponent(svc)}`, { method: 'POST', body: { property_id: item.id, label: item.label || String(item.id) } });
    P.busy = false;
    C.msg[svc] = r.ok ? { ok: true, text: `Gemt: ${item.label || item.id}.` } : { ok: false, text: r.reason };
    if (r.ok) await admLoad(true);
    rerender(); admFocus(`[data-act="adm-use"][data-svc="${svc}"]`); return;
  }
  if (act === 'adm-list-del') {
    const L = C.lists[svc]; if (!L?.items) return;
    L.items = L.items.filter((_, i) => i !== +t.dataset.i); L.dirty = true; L.msg = null;
    rerender(); admFocus(`#admIn-${svc}`); return;
  }
  if (act === 'adm-list-save') {
    const L = C.lists[svc]; if (!L?.items || L.busy) return;
    const { kind, field } = ADM_LIST[svc];
    L.busy = true; L.msg = null; rerender();
    const r = await admFetchJson(`${admSlugUrl(slug)}/${kind}`, { method: 'PUT', body: { [field]: L.items } });
    L.busy = false;
    if (r.ok) { L.dirty = false; if (Array.isArray(r.j?.[field])) L.items = admParseList(r.j, svc); L.msg = { ok: true, text: 'Listen er gemt.' }; await admLoad(true); }
    else L.msg = { ok: false, text: r.reason };
    rerender(); admFocus(`[data-act="adm-list-save"][data-svc="${svc}"]`);
  }
}

function admAdd(form) {
  const svc = form.dataset.svc; const slug = routeSub;
  const L = admCust(slug).lists[svc]; if (!L?.items) return;
  const max = L.max ?? admLimit(svc);
  let v = String(new FormData(form).get('v') || '').trim().replace(/\s+/g, ' ');
  if (svc === 'competitors') v = v.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '');
  if (!v) L.msg = { ok: false, text: svc === 'competitors' ? 'Skriv et domæne, fx konkurrent.dk.' : 'Skriv et spørgsmål først.' };
  else if (svc === 'competitors' && !/^[a-z0-9æøå-]+(\.[a-z0-9æøå-]+)+$/.test(v)) L.msg = { ok: false, text: `"${v}" ligner ikke et domæne. Skriv fx konkurrent.dk.` };
  else if (L.items.length >= max) L.msg = { ok: false, text: `Grænsen er ${max}. Fjern et punkt først.` };
  else if (L.items.some((x) => x.toLowerCase() === v.toLowerCase())) L.msg = { ok: false, text: 'Den står allerede på listen.' };
  else { L.items = [...L.items, v]; L.draft = ''; L.dirty = true; L.msg = null; }
  rerender(); admFocus(`#admIn-${svc}`);
}

async function admNewSubmit(form) {
  if (admStatic() || adm.newBusy) return;
  const fd = new FormData(form);
  const body = { domain: String(fd.get('domain') || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, ''), name: String(fd.get('name') || '').trim(), city: String(fd.get('city') || '').trim(), branch: String(fd.get('branch') || '').trim() };
  Object.assign(adm.newDraft, body);
  if (!body.domain || !body.name) { adm.newMsg = { ok: false, text: 'Udfyld mindst domæne og navn.' }; rerender(); admFocus(body.domain ? '#admNewName' : '#admNewDomain'); return; }
  adm.newBusy = true; adm.newMsg = null; rerender();
  const r = await admFetchJson('api/admin/customers', { method: 'POST', body });
  adm.newBusy = false;
  if (r.ok && r.j.slug) {
    adm.newOpen = false; adm.newDraft = { domain: '', name: '', city: '', branch: '' };
    await admLoad(true);
    location.hash = `#/admin/${encodeURIComponent(r.j.slug)}`;
    return;
  }
  adm.newMsg = { ok: false, text: r.ok ? 'Serveren svarede uden kundens navn i adressen. Genindlæs listen.' : r.reason };
  rerender(); admFocus('#admNewDomain');
}

async function admWpSubmit(form) {
  const slug = form.dataset.slug;
  if (admStatic() || !slug) return;
  const C = admCust(slug);
  if (C.wpBusy) return;
  const fd = new FormData(form);
  const pw = form.querySelector('[name="app_password"]');
  let body = { username: String(fd.get('username') || '').trim(), app_password: String(fd.get('app_password') || '') };
  const site = String(fd.get('site_url') || '').trim();
  if (site) body.site_url = site;
  pw.value = ''; // ryd feltet med det samme; adgangskoden lever kun i dette ene kald
  C.wpUser = body.username; C.wpSite = site;
  if (!body.username || !body.app_password) { body = null; C.wpMsg = { ok: false, text: 'Udfyld brugernavn og application password.' }; rerender(); admFocus('#admWpUser'); return; }
  C.wpBusy = true; C.wpMsg = null; rerender();
  const r = await admFetchJson(`${admSlugUrl(slug)}/wordpress/check`, { method: 'POST', body });
  body = null;
  C.wpBusy = false;
  const yn = (v) => (v == null ? 'ukendt' : v ? 'ja' : 'nej');
  if (r.ok) {
    const j = r.j;
    C.wpMsg = { ok: true, html: `<b>Forbindelsen virker.</b><br>Rolle: ${esc(j.role || 'ukendt')} · WordPress ${esc(j.wp_version || 'ukendt')} · Yoast: ${yn(j.yoast)}<br>Må redigere indlæg: ${yn(j.can_edit_posts)} · Må uploade billeder: ${yn(j.can_upload)}${j.reason ? `<br><span class="small">${esc(j.reason)}</span>` : ''}${j.saved === false ? `<br><span class="small">Resultatet er ikke gemt${j.save_error ? `: ${esc(j.save_error)}` : '.'}</span>` : ''}` };
    await admLoad(true);
  } else C.wpMsg = { ok: false, html: `<b>Forbindelsen virker ikke.</b><br>${esc(r.reason)}<br><span class="small">Næste skridt: tjek brugernavnet, lav et nyt application password, og prøv igen.</span>` };
  rerender(); admFocus('#admWpPw');
}

const PAGES = { admin: pageadmin, maal: pagemaal, undtagelser: pageundtagelser, godkend: pagegodkend,raadgiver: pageraadgiver, social: pagesocial, overblik: pageOverblik, planlaegger: pageplanlaegger, artikler: pageartikler, billeder: pagebilleder, trafik: pagetrafik, soegeord: pagesoegeord, 'ai-synlighed': pageaisynlighed, 'site-health': pagesitehealth, backlinks: pagebacklinks, forbindelser: pageforbindelser, abonnement: pageabonnement, indstillinger: pageindstillinger, 'kom-i-gang': pagekomigang, 'ny-kunde': pagenykunde, udvikling: pageudvikling };
const TITLES = { admin: 'Kunder (admin)', maal: 'Mål for samarbejdet', undtagelser:'Undtagelser', godkend: 'Til godkendelse', raadgiver: 'Vækst-rådgiver', social: 'Social & lokal', overblik: 'Overblik', planlaegger: 'Planlægger', artikler: 'Artikler', billeder: 'Billeder & brand', trafik: 'Trafik', soegeord: 'Søgeord', 'ai-synlighed': 'AI-synlighed', 'site-health': 'Site health', backlinks: 'Backlinks', forbindelser: 'Forbindelser', abonnement: 'Abonnement & forbrug', indstillinger: 'Indstillinger', 'kom-i-gang': 'Kom i gang', 'ny-kunde': 'Ny kunde', udvikling: 'Udvikling' };

let currentPage = null; let currentSub = '';

// #/side/underside?x=y → { p, sub, q }. Kun #/admin/<kunde> bruger en underside i dag.
function parseHash() {
  const [path, q] = (location.hash.replace(/^#\/?/, '') || 'overblik').split('?');
  const [p, ...rest] = path.split('/');
  let sub = rest.join('/');
  try { sub = decodeURIComponent(sub); } catch { /* ugyldig kodning: brug teksten som den er */ }
  return { p, sub, q };
}

function route({ focus = true } = {}) {
  const { p, sub } = parseHash();
  const page = PAGES[p] ? p : 'overblik';
  const changed = currentPage !== null && (page !== currentPage || (page === 'admin' ? sub : '') !== currentSub);
  const first = currentPage === null;
  // Sideskift: den gamle side toner ud (View Transitions), den nye glider ind trinvis.
  if (changed && document.startViewTransition && !reduceMotion()) {
    const vt = document.startViewTransition(() => renderPage({ focus, animate: true }));
    // Et hurtigt nyt sideskift afbryder det forrige. Det er forventet, ikke en fejl.
    for (const p of [vt.ready, vt.finished, vt.updateCallbackDone]) p.catch(() => {});
  }
  else renderPage({ focus, animate: (changed || first) && !reduceMotion() });
}

function renderPage({ focus, animate }) {
  const { p, sub, q } = parseHash();
  const page = PAGES[p] ? p : 'overblik';
  routeSub = page === 'admin' ? sub : '';
  const params = new URLSearchParams(q || '');
  if (page === 'forbindelser' && params.get('c')) connOpen = params.get('c');
  const prevTab = document.querySelector('.tabs [aria-selected="true"]');
  const prevTabRect = prevTab?.getBoundingClientRect();
  const prevCard = document.querySelector('.acard[aria-pressed="true"]')?.dataset.id;
  renderNav(page);
  const main = document.getElementById('main');
  main.innerHTML = PAGES[page]() + `<footer class="foot">VesterWorks Search · preview · <span class="mono">noindex</span> · data: ${MODE() === 'server' ? 'lokal server (data/demo, fixtures)' : 'bagt ind fra data/demo'} · i dag 14. dec. 2026</footer>`;
  document.title = `${TITLES[page]} · VesterWorks Search (preview)`;
  if (page === 'billeder') drawGraphic();
  if (animate) stagger(main);
  else if (page === currentPage) { slideTab(prevTabRect); popCard(prevCard); }
  currentPage = page; currentSub = routeSub;
  if (focus) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
  if (document.getElementById('side').classList.contains('open')) setDrawer(false);
}

// Fanen glider fra den gamle til den nye plads (FLIP med en midlertidig markør).
function slideTab(from) {
  const now = document.querySelector('.tabs [aria-selected="true"]');
  if (!from || !now || reduceMotion()) return;
  const to = now.getBoundingClientRect();
  if (Math.abs(to.left - from.left) < 1) return;
  const box = now.parentElement.getBoundingClientRect();
  const g = document.createElement('span');
  g.className = 'tab-ghost';
  Object.assign(g.style, { left: `${from.left - box.left}px`, top: `${from.top - box.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  now.parentElement.appendChild(g);
  now.classList.add('flip-hide');
  g.animate([{ transform: 'translateX(0)', width: `${from.width}px` }, { transform: `translateX(${to.left - from.left}px)`, width: `${to.width}px` }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' })
    .finished.then(() => { g.remove(); now.classList.remove('flip-hide'); });
}

function popCard(prevId) {
  const now = document.querySelector('.acard[aria-pressed="true"]');
  if (now && now.dataset.id !== prevId && !reduceMotion()) now.classList.add('just-selected');
}

function rerender() { route({ focus: false }); }

/* ---------------- Hændelser ---------------- */

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;
  if (act.startsWith('adm-')) { if (!t.disabled) admClick(t); return; }
  if (act === 'gk-export' && !t.disabled) { gkExport(); return; }
  if (act === 'gk-decide' && !t.disabled) { gkDecide(t.dataset.v === 'approve' ? 'approve' : 'reject'); return; }
  if ((act === 'gk-unlink' || act === 'gk-relink') && !t.disabled) { gkToggleLink(t.dataset.id, act === 'gk-unlink'); return; }
  if (act === 'plan-view') { planView = t.dataset.v; rerender(); }
  if (act === 'hist-tab') { histTab = t.dataset.v; rerender(); document.querySelector(`[data-act="hist-tab"][data-v="${histTab}"]`)?.focus(); return; }
  if ((act === 'pipe-dry' || act === 'pipe-save') && !t.disabled) { pipeRun(act === 'pipe-save'); return; }
  if (act === 'plan-del') { removedPlan.add(t.dataset.id); rerender(); }
  if (act === 'plan-undo') { removedPlan.clear(); rerender(); }
  if (act === 'plan-change') openDialog('Skift emne', '<p>Her foreslår systemet et andet emne fra samme søgeordsklynge, sorteret efter forretningsværdi.</p><p class="small muted">I preview er der ingen søgeordskilde forbundet, så der er ingen forslag. Intet er ændret.</p>');
  if (act === 'plan-instr') { const it = S.plan.items.find((i) => i.id === t.dataset.id); openDialog('Instruktioner til skribenten', `<p class="small">Emne: <b>${esc(it.topic)}</b></p><label class="f">Instruktioner<textarea class="in" placeholder="Fx: nævn kun ydelser fra faktafilen, svar kort først"></textarea></label><p class="small muted">Gemmes ikke i preview.</p>`); }
  if (act === 'plan-src') { planSource = t.dataset.v; rerender(); }
  if (act === 'social-tab') { socialTab = t.dataset.v; rerender(); document.getElementById(`st-${socialTab}`)?.focus(); }
  if (act === 'copy') { try { await navigator.clipboard.writeText(t.dataset.text || ''); t.textContent = 'Kopieret'; } catch { t.textContent = 'Kunne ikke kopiere'; } setTimeout(() => { t.textContent = 'Kopiér'; }, 1600); }
  if (act === 'art-sel') { selectedArticle = t.dataset.id; rerender(); }
  if (act === 'traffic-tab') { trafficTab = t.dataset.v; rerender(); document.getElementById(`tab-${trafficTab}`)?.focus(); }
  if (act === 'outreach') { const i = S.backlinks.items[+t.dataset.i]; openDialog(`Udkast: ${i.target}`, `<p class="small muted">Et menneske tilpasser og sender. Ingen masseudsendelse. Ingen signatur, ingen tomme linjer mellem afsnit.</p><pre class="ev">${esc(S.backlinks.outreach_template)}</pre>`); }
  if (act === 'conn-toggle') { connOpen = connOpen === t.dataset.id ? null : t.dataset.id; wpResult = ''; gResult = ''; history.replaceState(null, '', '#/forbindelser'); rerender(); document.querySelector(`#conn-${t.dataset.id} [data-act="conn-toggle"]`)?.focus(); }
  if (act === 'g-connect') {
    try {
      const r = await fetch('api/connect/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      const j = await r.json();
      gResult = `<div class="result info" role="status"><b>${esc(j.message)}</b><br><span class="small">${esc(j.note || '')}</span></div>`;
    } catch { gResult = '<div class="result bad" role="alert">Serveren svarede ikke.</div>'; }
    rerender();
  }
  if (act === 'fact') { factChoice[t.dataset.id] = t.dataset.v; rerender(); document.querySelector(`[data-act="fact"][data-id="${t.dataset.id}"][data-v="${t.dataset.v}"]`)?.focus(); }
  if (act === 'wstep') { wStep = +t.dataset.i; rerender(); document.querySelector(`[data-act="wstep"][data-i="${wStep}"]`)?.focus(); }
});

document.addEventListener('submit', async (e) => {
  if (e.target.id === 'advForm') {
    e.preventDefault();
    if (MODE() !== 'server' || advBusy) return;
    advQ = String(new FormData(e.target).get('q') || '').trim();
    if (!advQ) return;
    advBusy = true; advAnswer = ''; rerender();
    try {
      const r = await fetch('api/advisor/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: advQ }) });
      const j = await r.json();
      advAnswer = r.ok ? `<div class="card white" role="status"><p class="k">Svar ${j.mode === 'mock' ? '<span class="tag medium">mock: ingen AI</span>' : prov('udledt', 'Formuleret af Claude ud fra jeres data')}${j.example ? ' ' + EKS : ''}</p>${j.example ? '<p class="note eks"><strong>EKSEMPELDATA.</strong> Search Console er ikke forbundet, så svaret bygger på eksempeltal, ikke jeres egne.</p>' : ''}<div class="adv-answer">${esc(j.answer).replace(/\n/g, '<br>')}</div>${(j.actions || []).length ? `<p class="k" style="margin-top:12px">Det bygger på</p><ol class="adv-list">${j.actions.map(actionRow).join('')}</ol>` : ''}</div>` : `<div class="result bad" role="alert">${esc(j.error || 'Rådgiveren svarede ikke.')}</div>`;
    } catch { advAnswer = '<div class="result bad" role="alert">Serveren svarede ikke.</div>'; }
    advBusy = false; rerender();
    return;
  }
  if (e.target.id === 'obForm') {
    e.preventDefault();
    if (ob.running) return;
    if (MODE() === 'server') ob.url = String(new FormData(e.target).get('url') || '').trim();
    obStart();
    return;
  }
  if (e.target.id === 'admNewForm') { e.preventDefault(); admNewSubmit(e.target); return; }
  if (e.target.id === 'admWpForm') { e.preventDefault(); admWpSubmit(e.target); return; }
  if (e.target.classList.contains('adm-add')) { e.preventDefault(); if (!admStatic()) admAdd(e.target); return; }
  if (e.target.id !== 'wpForm') return;
  e.preventDefault();
  if (MODE() !== 'server') return;
  const fd = new FormData(e.target);
  const body = { siteUrl: fd.get('siteUrl'), username: fd.get('username'), appPassword: fd.get('appPassword') };
  wpDraft.siteUrl = body.siteUrl; wpDraft.username = body.username;
  e.target.querySelector('[name="appPassword"]').value = ''; // ryd feltet med det samme
  try {
    const r = await fetch('api/connect/wordpress/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    wpResult = j.ok ? `<div class="result good" role="status"><b>Forbindelsen virker (kun læst).</b><br>Bruger: ${esc(j.user.name)} · roller: ${esc(j.user.roles.join(', ') || 'ikke oplyst')}<br><span class="small">${esc(j.note)}</span></div>` : `<div class="result bad" role="alert"><b>Forbindelsen virker ikke.</b><br>${(j.errors || []).map(esc).join('<br>')}</div>`;
  } catch { wpResult = '<div class="result bad" role="alert">Serveren svarede ikke.</div>'; }
  body.appPassword = null;
  rerender();
});

document.addEventListener('change', (e) => {
  if (e.target.name?.startsWith('adm-prop-') && routeSub) { const P = admCust(routeSub).props[e.target.name.slice(9)]; const it = P?.items?.[+e.target.dataset.i]; if (it) P.sel = it.id; return; }
  if (e.target.id === 'custPick') { location.hash = `#/udvikling?kunde=${encodeURIComponent(e.target.value)}`; return; }
  if (e.target.id === 'planSort') { planSort = e.target.value; rerender(); document.getElementById('planSort')?.focus(); }
  if (e.target.id === 'gfxTpl') { gfxTemplate = e.target.value; gfxData = JSON.parse(JSON.stringify(GFX_DEFAULT[gfxTemplate])); rerender(); document.getElementById('gfxTpl')?.focus(); }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  // Kladder (aldrig adgangskoder) overlever, når siden tegnes igen.
  if (el.form?.id === 'admNewForm' && el.name in adm.newDraft) adm.newDraft[el.name] = el.value;
  if (el.form?.classList.contains('adm-add') && routeSub) { const L = admCust(routeSub).lists[el.form.dataset.svc]; if (L) L.draft = el.value; }
  if (el.form?.id === 'admWpForm' && routeSub && el.name === 'username') admCust(routeSub).wpUser = el.value;
  if (el.form?.id === 'admWpForm' && routeSub && el.name === 'site_url') admCust(routeSub).wpSite = el.value;
  if (el.dataset.gfx) { gfxData[el.dataset.gfx] = el.value; drawGraphic(); }
  if (el.dataset.gfxRow) { const r = gfxData.rows[+el.dataset.gfxRow]; r[el.dataset.k] = el.dataset.k === 'value' ? Math.max(0, +el.value || 0) : el.value; if (el.dataset.k === 'value') r.display = `${r.value} min`; drawGraphic(); }
  if (el.id === 'gfxColor') drawGraphic();
});

document.getElementById('dlgClose').addEventListener('click', () => document.getElementById('dlg').close());
document.getElementById('menuBtn').addEventListener('click', () => {
  const open = !document.getElementById('side').classList.contains('open');
  setDrawer(open);
  if (open) document.querySelector('#side a')?.focus();
});
document.getElementById('scrim').addEventListener('click', () => setDrawer(false));
document.getElementById('collapseBtn').addEventListener('click', () => setCollapsed(!document.body.classList.contains('side-collapsed')));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('side').classList.contains('open')) { setDrawer(false); document.getElementById('menuBtn').focus(); }
  const typing = e.target.closest?.('input,textarea,select,[contenteditable="true"]');
  if (e.key === '[' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !isMobile() && !document.getElementById('dlg').open) { e.preventDefault(); setCollapsed(!document.body.classList.contains('side-collapsed')); }
});
// Stryg mod venstre for at lukke mobilmenuen.
{
  let x0 = null;
  const side = document.getElementById('side');
  side.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  side.addEventListener('touchend', (e) => { if (x0 != null && e.changedTouches[0].clientX - x0 < -50) setDrawer(false); x0 = null; });
}
const nav = document.getElementById('nav');
nav.addEventListener('mouseover', (e) => { const a = e.target.closest('a'); if (a) showTip(a); });
nav.addEventListener('mouseleave', hideTip);
nav.addEventListener('focusin', (e) => { const a = e.target.closest('a'); if (a) showTip(a); });
nav.addEventListener('focusout', hideTip);
document.getElementById('side').addEventListener('scroll', hideTip, { passive: true });
// Historik-kurven tegnes i hovedfeltets bredde (så teksten ikke skaleres ned på mobil): tegn igen ved ny bredde.
let lastMainW = 0; let resizeT = null;
window.addEventListener('resize', () => {
  placeIndicator(); hideTip();
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { const w = document.getElementById('main')?.clientWidth || 0; if (currentPage === 'udvikling' && Math.abs(w - lastMainW) > 40) { lastMainW = w; rerender(); } }, 200);
});
window.addEventListener('hashchange', () => { if (S) route(); }); // før data er hentet, klarer init() ruten

async function init() {
  S = window.__KILDE_STATE__;
  if (!S) {
    try { S = await (await fetch('api/state')).json(); } catch {
      document.getElementById('main').innerHTML = '<div class="result bad" role="alert"><b>Ingen data.</b> Start den lokale server med <span class="mono">npm start</span>, eller byg preview med <span class="mono">npm run build:preview</span>.</div>';
      return;
    }
  }
  try { setCollapsed(localStorage.getItem('vws.sidebar') === 'rail', { save: false }); } catch { /* privat tilstand */ }
  document.getElementById('custName').textContent = S.customer.name;
  document.getElementById('modeNote').innerHTML = MODE() === 'server' ? 'Lokal server · AI_MODE styres i <code>.env</code> (standard: mock)' : 'Statisk preview · forbind-knapper virker kun lokalt';
  route({ focus: false });
  if (MODE() === 'server' && currentPage !== 'undtagelser' && currentPage !== 'godkend') loadExceptions(); // tal i menuen
}
init();
