// Fælles omsætning af kladdens markdown til målformatets egen struktur (content_spec B.4).
// Ingen egen CSS, skrifttyper, farver, style-attributter eller fremmede klasser: en klasse skrives KUN, hvis den
// er fundet i kundens egne indlæg (template.classes / template.class_list fra readTemplate()).
// Ingen imports: filen kan også indlæses i browseren (eksport-pakken i #/godkend).

const MARKER_RE = /[ \t]*\[\[[fs]:[a-z0-9_-]+\]\]/gi;

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Dansk slug: æ→ae, ø→oe, å→aa, kun a-z, 0-9 og bindestreg. */
export function slugify(s, max = 80) {
  return String(s ?? '').toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/, '');
}

/** Sikre links: https, http eller rod-relative stier. Alt andet (javascript:, data: …) droppes. */
export function safeHref(u) {
  const s = String(u ?? '').trim();
  if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return s;
  if (/^\/(?!\/)[^\s"'<>]*$/.test(s)) return s;
  if (/^#[\w-]+$/.test(s)) return s;
  return null;
}

// ---------- markdown → blokke ----------

/**
 * Deler markdown i blokke: heading, paragraph, list, table, image, quote. Kodeblokke springes over
 * (JSON-LD leveres separat). Fakta-markører ([[f:id]], [[s:id]]) fjernes.
 */
export function parseMarkdown(md) {
  const lines = String(md ?? '').replace(/```[\s\S]*?```/g, '').replace(MARKER_RE, '').replace(/[ \t]+$/gm, '').split(/\r?\n/);
  const blocks = [];
  let para = [];
  let list = null;
  let quote = null;
  const flush = () => {
    if (para.length) { blocks.push({ type: 'paragraph', text: para.join(' ').replace(/\s+/g, ' ').trim() }); para = []; }
    if (list) { blocks.push(list); list = null; }
    if (quote) { blocks.push({ type: 'quote', text: quote.join(' ').trim() }); quote = null; }
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) { flush(); continue; }
    if (/^(-{3,}|\*{3,})$/.test(l)) { flush(); continue; }
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (h) { flush(); blocks.push({ type: 'heading', level: h[1].length, text: h[2].replace(/\s+#+$/, '').trim() }); continue; }
    const img = l.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (img) { flush(); blocks.push({ type: 'image', alt: img[1], src: img[2], caption: img[3] || '' }); continue; }
    if (/^\|.*\|$/.test(l) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())) {
      flush();
      const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const header = cells(l);
      const rows = [];
      i += 2;
      while (i < lines.length && /^\|.*\|$/.test(lines[i].trim())) { rows.push(cells(lines[i])); i++; }
      i--;
      blocks.push({ type: 'table', header, rows });
      continue;
    }
    const q = l.match(/^>\s?(.*)$/);
    if (q) { if (para.length || list) flush(); (quote ??= []).push(q[1]); continue; }
    const ul = l.match(/^[-*+]\s+(.*)$/);
    const ol = l.match(/^\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      if (para.length || quote) { const keep = list; list = null; flush(); list = keep; }
      const ordered = Boolean(ol);
      if (list && list.ordered !== ordered) { blocks.push(list); list = null; }
      (list ??= { type: 'list', ordered, items: [] }).items.push((ul || ol)[1]);
      continue;
    }
    if (list || quote) flush();
    para.push(l);
  }
  flush();
  return blocks;
}

/** Inline markdown → HTML: **fed**, *kursiv*, [tekst](link). Alt andet escapes. */
export function inlineHtml(s) {
  const out = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0; let m;
  const fmt = (t) => esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  while ((m = re.exec(s))) {
    out.push(fmt(s.slice(last, m.index)));
    const href = safeHref(m[2]);
    out.push(href ? `<a href="${esc(href)}">${fmt(m[1])}</a>` : fmt(m[1]));
    last = m.index + m[0].length;
  }
  out.push(fmt(s.slice(last)));
  return out.join('');
}

/** Inline markdown → [{text, marks:['strong'|'em'], href?}] (til Contentful og Sanity). */
export function inlineSpans(s) {
  const spans = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;
  let last = 0; let m;
  while ((m = re.exec(s))) {
    if (m.index > last) spans.push({ text: s.slice(last, m.index), marks: [] });
    if (m[1] !== undefined) { const href = safeHref(m[2]); spans.push({ text: m[1].replace(/\*\*?/g, ''), marks: [], ...(href ? { href } : {}) }); }
    else if (m[3] !== undefined) spans.push({ text: m[3], marks: ['strong'] });
    else spans.push({ text: m[4], marks: ['em'] });
    last = m.index + m[0].length;
  }
  if (last < s.length) spans.push({ text: s.slice(last), marks: [] });
  return spans.filter((x) => x.text);
}

const cls = (template, role) => {
  const c = template?.classes?.[role];
  return typeof c === 'string' && /^[\w -]{1,200}$/.test(c) && c.trim() ? ` class="${esc(c.trim())}"` : '';
};
const hasClass = (template, c) => Array.isArray(template?.class_list) && template.class_list.includes(c);

// ---------- HTML (rich text, Shopify body_html, Webflow RichText, eksport) ----------

export function toHtml(blocks, template = null) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'heading') { const n = Math.min(6, Math.max(2, b.level)); out.push(`<h${n}>${inlineHtml(b.text)}</h${n}>`); }
    else if (b.type === 'paragraph') out.push(`<p>${inlineHtml(b.text)}</p>`);
    else if (b.type === 'list') { const t = b.ordered ? 'ol' : 'ul'; out.push(`<${t}>${b.items.map((x) => `<li>${inlineHtml(x)}</li>`).join('')}</${t}>`); }
    else if (b.type === 'quote') out.push(`<blockquote${cls(template, 'quote')}><p>${inlineHtml(b.text)}</p></blockquote>`);
    else if (b.type === 'table') out.push(`<table${cls(template, 'table')}><thead><tr>${b.header.map((c) => `<th>${inlineHtml(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${inlineHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    else if (b.type === 'image') {
      const src = safeHref(b.src) ?? (/^[\w./-]+$/.test(b.src) ? b.src : null);
      if (!src) continue;
      out.push(`<figure${cls(template, 'image')}><img src="${esc(src)}" alt="${esc(b.alt)}">${b.caption ? `<figcaption${cls(template, 'caption')}>${inlineHtml(b.caption)}</figcaption>` : ''}</figure>`);
    }
  }
  return out.join('\n');
}

// ---------- WordPress-blokke (Gutenberg) ----------

/** Gutenberg-blokke. Blokkernes egne klasser (wp-block-*) skrives kun, hvis de findes i kundens indlæg. */
export function toWpBlocks(blocks, template = null) {
  const c = (name) => (hasClass(template, name) ? ` class="${name}"` : '');
  const out = [];
  for (const b of blocks) {
    if (b.type === 'heading') {
      const n = Math.min(6, Math.max(2, b.level));
      out.push(`<!-- wp:heading${n === 2 ? '' : ` {"level":${n}}`} -->\n<h${n}${c('wp-block-heading')}>${inlineHtml(b.text)}</h${n}>\n<!-- /wp:heading -->`);
    } else if (b.type === 'paragraph') out.push(`<!-- wp:paragraph -->\n<p>${inlineHtml(b.text)}</p>\n<!-- /wp:paragraph -->`);
    else if (b.type === 'list') {
      const t = b.ordered ? 'ol' : 'ul';
      out.push(`<!-- wp:list${b.ordered ? ' {"ordered":true}' : ''} -->\n<${t}${c('wp-block-list')}>${b.items.map((x) => `<!-- wp:list-item -->\n<li>${inlineHtml(x)}</li>\n<!-- /wp:list-item -->`).join('\n')}</${t}>\n<!-- /wp:list -->`);
    } else if (b.type === 'quote') out.push(`<!-- wp:quote -->\n<blockquote${c('wp-block-quote')}><!-- wp:paragraph -->\n<p>${inlineHtml(b.text)}</p>\n<!-- /wp:paragraph --></blockquote>\n<!-- /wp:quote -->`);
    else if (b.type === 'table') out.push(`<!-- wp:table -->\n<figure${c('wp-block-table')}><table><thead><tr>${b.header.map((x) => `<th>${inlineHtml(x)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((x) => `<td>${inlineHtml(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></figure>\n<!-- /wp:table -->`);
    else if (b.type === 'image') {
      const src = safeHref(b.src);
      if (!src) continue;
      out.push(`<!-- wp:image -->\n<figure${c('wp-block-image')}><img src="${esc(src)}" alt="${esc(b.alt)}"/>${b.caption ? `<figcaption${c('wp-element-caption')}>${inlineHtml(b.caption)}</figcaption>` : ''}</figure>\n<!-- /wp:image -->`);
    }
  }
  return out.join('\n\n');
}

// ---------- Markdown / MDX ----------

/** Filnavn til et billede (bogstaver inkl. æøå, tal, . _ -). Samme navn i pakken, i repoet og i teksten. */
export const fileNameOf = (img) => String(img?.filename || String(img?.src ?? '').split(/[?#]/)[0].split('/').pop() || 'billede').replace(/[^\p{L}\p{N}._-]/gu, '-').slice(0, 100);

export function toMarkdown(blocks, { imageDir = null } = {}) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'heading') out.push(`${'#'.repeat(Math.min(6, Math.max(2, b.level)))} ${b.text}`);
    else if (b.type === 'paragraph') out.push(b.text);
    else if (b.type === 'list') out.push(b.items.map((x, i) => `${b.ordered ? `${i + 1}.` : '-'} ${x}`).join('\n'));
    else if (b.type === 'quote') out.push(`> ${b.text}`);
    else if (b.type === 'table') out.push([`| ${b.header.join(' | ')} |`, `| ${b.header.map(() => '---').join(' | ')} |`, ...b.rows.map((r) => `| ${r.join(' | ')} |`)].join('\n'));
    else if (b.type === 'image') {
      const file = fileNameOf(b);
      const src = imageDir && !/^https?:/i.test(b.src) ? `${imageDir.replace(/\/+$/, '')}/${file}` : b.src;
      out.push(`![${b.alt}](${src}${b.caption ? ` "${b.caption.replace(/"/g, "'")}"` : ''})`);
    }
  }
  return `${out.join('\n\n')}\n`;
}

/** Simpel YAML-værdi (tekst, tal, bool, dato, liste af tekster). */
export function yamlValue(v) {
  if (v === null || v === undefined) return '""';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return `[${v.map((x) => yamlValue(String(x))).join(', ')}]`;
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return JSON.stringify(s);
}

export function frontmatterText(obj) {
  return `---\n${Object.entries(obj).map(([k, v]) => `${k}: ${yamlValue(v)}`).join('\n')}\n---\n`;
}

// ---------- Contentful Rich Text ----------

const cfText = (span) => ({ nodeType: 'text', value: span.text, marks: span.marks.map((m) => ({ type: m === 'strong' ? 'bold' : 'italic' })), data: {} });
const cfInline = (s) => {
  const nodes = inlineSpans(s).map((sp) => (sp.href ? { nodeType: 'hyperlink', data: { uri: sp.href }, content: [cfText({ ...sp, marks: [] })] } : cfText(sp)));
  return nodes.length ? nodes : [cfText({ text: '', marks: [] })];
};

export function toContentfulRichText(blocks) {
  const content = [];
  for (const b of blocks) {
    if (b.type === 'heading') content.push({ nodeType: `heading-${Math.min(6, Math.max(2, b.level))}`, data: {}, content: cfInline(b.text) });
    else if (b.type === 'paragraph') content.push({ nodeType: 'paragraph', data: {}, content: cfInline(b.text) });
    else if (b.type === 'list') content.push({ nodeType: b.ordered ? 'ordered-list' : 'unordered-list', data: {}, content: b.items.map((x) => ({ nodeType: 'list-item', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: cfInline(x) }] })) });
    else if (b.type === 'quote') content.push({ nodeType: 'blockquote', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: cfInline(b.text) }] });
    else if (b.type === 'table') {
      const row = (cells, head) => ({ nodeType: 'table-row', data: {}, content: cells.map((c) => ({ nodeType: head ? 'table-header-cell' : 'table-cell', data: {}, content: [{ nodeType: 'paragraph', data: {}, content: cfInline(c) }] })) });
      content.push({ nodeType: 'table', data: {}, content: [row(b.header, true), ...b.rows.map((r) => row(r, false))] });
    }
    // Billeder kræver et uploadet asset i Contentful; de står i kladdens note i stedet.
  }
  return { nodeType: 'document', data: {}, content };
}

// ---------- Sanity Portable Text ----------

export function toPortableText(blocks, { key = (i) => `k${i}` } = {}) {
  let n = 0;
  const k = () => key(n++);
  const block = (text, style = 'normal', extra = {}) => {
    const markDefs = [];
    const children = inlineSpans(text).map((sp) => {
      const marks = [...sp.marks];
      if (sp.href) { const id = k(); markDefs.push({ _key: id, _type: 'link', href: sp.href }); marks.push(id); }
      return { _type: 'span', _key: k(), text: sp.text, marks };
    });
    return { _type: 'block', _key: k(), style, markDefs, children: children.length ? children : [{ _type: 'span', _key: k(), text: '', marks: [] }], ...extra };
  };
  const out = [];
  for (const b of blocks) {
    if (b.type === 'heading') out.push(block(b.text, `h${Math.min(6, Math.max(2, b.level))}`));
    else if (b.type === 'paragraph') out.push(block(b.text));
    else if (b.type === 'quote') out.push(block(b.text, 'blockquote'));
    else if (b.type === 'list') for (const it of b.items) out.push(block(it, 'normal', { listItem: b.ordered ? 'number' : 'bullet', level: 1 }));
    else if (b.type === 'table') for (const r of [b.header, ...b.rows]) out.push(block(r.join(' · ')));
  }
  return out;
}

// ---------- artikel ----------

/**
 * Ensretter en kladde. Felter: title, markdown, slug?, description?, date? (YYYY-MM-DD), author?, tags?, image?{src,alt},
 * images?[{src,alt,caption?,filename?,bytes?}], jsonld?, cta?{text,href}. Datoen skal komme fra kalderen (systemdatoen).
 */
export function normalizeArticle(a = {}) {
  const title = String(a.title ?? '').trim().slice(0, 200);
  const markdown = String(a.markdown ?? '');
  if (!title || !markdown.trim()) return { ok: false, error: 'Kladden mangler titel eller tekst.' };
  const body = markdown.replace(/^#\s+.*\n+/, '');
  const firstPara = parseMarkdown(body).find((b) => b.type === 'paragraph')?.text ?? '';
  const plain = (s) => String(s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').trim();
  const date = typeof a.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(a.date) ? a.date.slice(0, 10) : null;
  return {
    ok: true,
    article: {
      title,
      slug: slugify(a.slug || title),
      markdown: body,
      blocks: parseMarkdown(body),
      description: String(a.description ?? plain(firstPara)).slice(0, 300),
      date,
      author: typeof a.author === 'string' ? a.author : null,
      tags: Array.isArray(a.tags) ? a.tags.filter((t) => typeof t === 'string').slice(0, 20) : [],
      image: a.image && typeof a.image.src === 'string' ? { src: a.image.src, alt: String(a.image.alt ?? '') } : null,
      images: Array.isArray(a.images) ? a.images.filter((i) => i && typeof i.src === 'string') : [],
      jsonld: a.jsonld ?? null,
      cta: a.cta && typeof a.cta.text === 'string' && safeHref(a.cta.href) ? { text: a.cta.text, href: safeHref(a.cta.href) } : null,
      frontmatter: a.frontmatter && typeof a.frontmatter === 'object' ? a.frontmatter : {},
    },
  };
}
