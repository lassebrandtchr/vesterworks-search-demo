// Eksport: den universelle reserve (content_spec A.2). En pakke med ren HTML, Markdown, billeder, meta/JSON-LD og
// en kort dansk "sådan sætter du den ind"-vejledning. Hentes som .zip i #/godkend.
// Valgfrit: POST til kundens egen webhook (kun offentlige https-værter via netværksværnet, flag export_webhook).
//
// Ingen statiske node:-imports: buildExportPackage() og zipFiles() kører også i browseren.
import { esc, fileNameOf, frontmatterText, normalizeArticle, toHtml, toMarkdown } from './render.mjs';

export const GUIDE_FILE = 'SAADAN-SAETTER-DU-DEN-IND.md';
const WEBHOOK_FLAG = 'export_webhook';

const PLATFORM_STEPS = {
  wordpress: ['Opret et nyt indlæg i WordPress (Indlæg → Tilføj nyt).', 'Skift til kodeeditoren (⋮ → Kodeeditor) og indsæt indholdet af artikel.html.', 'Upload billederne fra mappen billeder/ til mediebiblioteket, og sæt dem ind, hvor der står billeder i teksten.'],
  webflow: ['Åbn blog-collection i Webflow CMS og opret et nyt item.', 'Indsæt titel og slug fra meta.json.', 'Kopiér teksten fra artikel.html ind i Rich Text-feltet (åbn filen i en browser, markér alt og kopiér).'],
  shopify: ['Gå til Webshop → Blogindlæg → Opret blogindlæg i Shopify.', 'Klik på <> (Vis HTML) i editoren og indsæt indholdet af artikel.html.', 'Sæt synligheden til Skjult, indtil I har læst den igennem.'],
  wix: ['Åbn Wix-blogget og opret et nyt indlæg.', 'Kopiér teksten fra artikel.html (åbn filen i en browser, markér alt og kopiér) og indsæt i editoren; Wix beholder overskrifter, lister og links.', 'Tilføj billederne fra mappen billeder/ med editorens billedknap.'],
  squarespace: ['Åbn bloggen i Squarespace og tilføj et nyt indlæg.', 'Kopiér teksten fra artikel.html (åbn i en browser, markér alt og kopiér) og indsæt i en tekstblok.', 'Tilføj billederne fra mappen billeder/ som billedblokke.'],
  git: ['Læg artikel.md i jeres indholdsmappe (samme sted som de andre indlæg).', 'Kopiér frontmatter-felterne fra et af jeres eksisterende indlæg, hvis de afviger.', 'Læg billederne fra billeder/ i jeres billedmappe.'],
  html: ['Opret en ny side på samme måde som jeres andre artikler.', 'Indsæt indholdet af artikel.html i sidens indholdsområde. Det er ren HTML uden egne farver eller skrifttyper, så siden får jeres eget design.', 'Læg billederne fra billeder/ på serveren.'],
};

/** Article JSON-LD ud fra kladden (kun felter, der findes). */
export function articleJsonLd(a, { url } = {}) {
  return {
    '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description,
    ...(a.date ? { datePublished: a.date } : {}), ...(a.author ? { author: { '@type': 'Person', name: a.author } } : {}),
    ...(url ? { mainEntityOfPage: url } : {}), inLanguage: 'da-DK',
  };
}

/** Dansk vejledning. platform = adapter/platform-navn fra lib/platform_detect.mjs (ukendt → html). */
export function guideText({ title, platform = 'html', platformName = null, reason = null } = {}) {
  const key = PLATFORM_STEPS[platform] ? platform : ['next', 'astro', 'nuxt', 'hugo', 'eleventy', 'jekyll', 'gatsby'].includes(platform) ? 'git' : 'html';
  const steps = PLATFORM_STEPS[key];
  return [
    `# Sådan sætter du artiklen ind${platformName ? ` (${platformName})` : ''}`,
    '',
    `Artikel: ${title}`,
    '',
    'Pakken indeholder:',
    '- artikel.html: ren tekst med overskrifter, lister, tabeller og links. Ingen egne farver, skrifttyper eller stilarter.',
    '- artikel.md: samme tekst som Markdown.',
    '- meta.json: titel, adresse (slug), beskrivelse og dato.',
    '- jsonld.json: strukturerede data (Article) til sidens <head>.',
    '- billeder/ og billeder.json: billeder og alt-tekster.',
    '',
    'Sådan gør du:',
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    `${steps.length + 1}. Brug titel, adresse og beskrivelse fra meta.json i SEO-felterne.`,
    `${steps.length + 2}. Indsæt jsonld.json i et <script type="application/ld+json">-felt, hvis jeres system har et (ellers spring over).`,
    `${steps.length + 3}. Læs teksten igennem, og udgiv først, når I er tilfredse.`,
    ...(reason ? ['', `Hvorfor en pakke og ikke en direkte kladde: ${reason}`] : []),
    '',
  ].join('\n');
}

/**
 * Bygger pakken. Returnerer {ok, files:[{path, content:string|Uint8Array}], meta}.
 * @param {object} input  kladden (title, markdown, slug?, description?, date?, author?, images?[{src,alt,caption?,filename?,bytes?}], jsonld?)
 * @param {{template?:object, platform?:string, platformName?:string, reason?:string, url?:string}} o
 */
export function buildExportPackage(input, { template = null, platform = 'html', platformName = null, reason = null, url = null } = {}) {
  const n = normalizeArticle(input);
  if (!n.ok) return n;
  const a = n.article;
  const html = toHtml(a.blocks, template?.found ? template : null);
  const meta = { title: a.title, slug: a.slug, description: a.description, date: a.date, author: a.author, tags: a.tags };
  const fm = Object.fromEntries(Object.entries({ title: a.title, slug: a.slug, description: a.description, date: a.date }).filter(([, v]) => v));
  const files = [
    { path: 'artikel.html', content: `${html}\n` },
    { path: 'artikel.md', content: `${frontmatterText(fm)}\n${toMarkdown(a.blocks, { imageDir: a.images.length ? 'billeder' : null })}` },
    { path: 'meta.json', content: `${JSON.stringify(meta, null, 2)}\n` },
    { path: 'jsonld.json', content: `${JSON.stringify(a.jsonld ?? articleJsonLd(a, { url }), null, 2)}\n` },
  ];
  const imgList = [];
  for (const img of a.images) {
    const name = fileNameOf(img);
    if (img.bytes) files.push({ path: `billeder/${name}`, content: img.bytes instanceof Uint8Array ? img.bytes : new Uint8Array(img.bytes) });
    imgList.push({ file: img.bytes ? `billeder/${name}` : null, src: img.src, alt: String(img.alt ?? ''), caption: img.caption ?? null });
  }
  files.push({ path: 'billeder.json', content: `${JSON.stringify(imgList, null, 2)}\n` });
  files.push({ path: GUIDE_FILE, content: guideText({ title: a.title, platform, platformName, reason }) });
  return { ok: true, files, meta, slug: a.slug };
}

// ---------- zip (ingen afhængigheder; "stored", ingen komprimering) ----------

let CRC_TABLE = null;
export function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[i] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Pakker filer i en .zip (UTF-8-filnavne, ingen komprimering). Returnerer Uint8Array. */
export function zipFiles(files, { date = new Date(Date.UTC(2026, 0, 1)) } = {}) {
  const enc = new TextEncoder();
  const dosTime = ((date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1)) & 0xffff;
  const dosDate = (((date.getUTCFullYear() - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate()) & 0xffff;
  const parts = []; const central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.path);
    const data = typeof f.content === 'string' ? enc.encode(f.content) : f.content;
    const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}

/** Forhåndsvisning af HTML-filen som tekst (til UI). */
export const previewHtml = (pkg) => esc(pkg.files.find((f) => f.path === 'artikel.html')?.content ?? '');

// ---------- udgiver-grænsefladen ----------

/**
 * Eksport-udgiveren. Skriver intet hos kunden. webhookUrl er valgfri og kræver export_webhook (slukket).
 * @param {{features?:object, fetch?:Function, webhookUrl?:string, hostGuard?:Function, pages?:string[], platform?:string, platformName?:string, reason?:string}} o
 */
export function createExportPublisher({ features, fetch, webhookUrl, hostGuard, pages = [], platform = 'html', platformName = null, reason = null } = {}) {
  return {
    name: 'export',
    async capabilities() {
      const { loadFeaturesSafe, flagOn } = await import('./common.mjs');
      const f = await loadFeaturesSafe(features);
      return { name: 'export', draft: true, publish: false, flag: null, flag_on: true, webhook: Boolean(webhookUrl), webhook_flag: WEBHOOK_FLAG, webhook_on: flagOn(f, WEBHOOK_FLAG), formats: ['html', 'md'], needs: 'Ingen adgang. Kunden sætter selv pakken ind.' };
    },
    async checkConnection() { return { ok: true, can_write: false, note: 'Eksport kræver ingen forbindelse.' }; },
    async readTemplate() {
      const { learnHtmlTemplate } = await import('./common.mjs');
      return learnHtmlTemplate(pages, 'html');
    },
    async findDraft() { return { ok: true, found: false, note: 'Eksport gemmer intet hos kunden.' }; },
    /** Bygger pakken (+ zip). Sender kun til webhook, hvis den er sat OG export_webhook er tændt. */
    async createDraft(input, { template } = {}) {
      const pkg = buildExportPackage(input, { template, platform, platformName, reason });
      if (!pkg.ok) return pkg;
      const zip = zipFiles(pkg.files);
      const out = { ok: true, platform: 'export', format: 'html', template_found: Boolean(template?.found), files: pkg.files.map((f) => f.path), zip, zip_name: `${pkg.slug}.zip`, meta: pkg.meta };
      if (!webhookUrl) return out;
      out.webhook = await sendWebhook(webhookUrl, pkg, { features, fetch, hostGuard });
      return out;
    },
    async publish() { return { ok: false, refused: true, error: 'Eksport udgiver ikke. Kunden sætter selv pakken ind og udgiver.' }; },
  };
}

/**
 * Sender pakken (uden billedbytes) som JSON til kundens webhook. ÉT forsøg; ved ukendt udfald sendes der ikke igen.
 * Kun https, kun offentlige værter (netværksværnet), ingen redirects. Kræver export_webhook.
 */
export async function sendWebhook(url, pkg, { features, fetch, hostGuard } = {}) {
  const { loadFeaturesSafe, flagOn, apiCall } = await import('./common.mjs');
  const f = await loadFeaturesSafe(features);
  if (!flagOn(f, WEBHOOK_FLAG)) return { ok: false, refused: true, error: `Slukket: ${WEBHOOK_FLAG} i config/features.json. Intet er sendt.` };
  let u;
  try { u = new URL(url); } catch { return { ok: false, error: 'Ugyldig webhook-adresse.' }; }
  if (u.protocol !== 'https:' || u.username || u.password) return { ok: false, error: 'Webhooken skal være https uden login i adressen.' };
  const { resolvePublic } = await import('../netguard.mjs');
  const g = await (hostGuard ?? resolvePublic)(u.hostname);
  if (!g?.ok) return { ok: false, error: g?.error || 'Webhookens vært er ikke offentlig.' };
  if (u.port && !['443'].includes(u.port)) return { ok: false, error: 'Kun standardport 443.' };
  const text = (p) => pkg.files.find((x) => x.path === p)?.content ?? null;
  const body = { kind: 'vesterworks.article.export', version: 1, meta: pkg.meta, html: text('artikel.html'), markdown: text('artikel.md'), jsonld: JSON.parse(text('jsonld.json') || 'null'), images: JSON.parse(text('billeder.json') || '[]'), guide: text(GUIDE_FILE) };
  const r = await apiCall(u.toString(), { method: 'POST', body, fetch, timeoutMs: 15000 });
  if (r.network) return { ok: false, unknown: true, error: 'Ukendt udfald: webhooken svarede ikke. Sendes ikke igen automatisk; spørg kunden, om pakken kom frem.' };
  return r.ok ? { ok: true, status: r.status } : { ok: false, status: r.status, error: r.error };
}
