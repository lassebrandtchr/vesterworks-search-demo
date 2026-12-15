// SVG-skabeloner i kundens brand. Ren kode, ingen AI i selve tegningen.
// Virker både i Node (scripts/render_graphics.mjs) og i browseren (live forhåndsvisning i dashboardet).
import { bestTextOn, contrastRatio, normalizeHex } from './color.mjs';

export const SAFE_FALLBACK = "'Schibsted Grotesk', 'Helvetica Neue', Arial, sans-serif";

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class ContrastError extends Error {
  constructor(problems) {
    super('For lav kontrast (WCAG AA): ' + problems.map((p) => `${p.label} ${p.fg} på ${p.bg} = ${p.ratio.toFixed(2)}:1 (kræver ${p.need}:1)`).join('; '));
    this.code = 'CONTRAST_FAIL';
    this.problems = problems;
  }
}

export function themeFromBrand(brand) {
  const v = (f) => (f && typeof f === 'object' ? f.value : f);
  const primary = normalizeHex(v(brand?.colors?.primary)) || '#2F5F98';
  const secondary = normalizeHex(v(brand?.colors?.secondary)) || '#55657A';
  const bg = normalizeHex(v(brand?.colors?.background)) || '#FFFFFF';
  const text = normalizeHex(v(brand?.colors?.text)) || '#000000';
  const font = v(brand?.fonts?.heading);
  return {
    primary, secondary, bg, text,
    onPrimary: bestTextOn(primary),
    font: font ? `'${String(font).replace(/'/g, '')}', ${SAFE_FALLBACK}` : SAFE_FALLBACK,
    radius: Number(v(brand?.radius?.general)) || 10,
    buttonRadius: Number(v(brand?.radius?.button)) || 20,
    name: brand?.name || '',
  };
}

// Tjekker hvert tekst/baggrund-par, som skabelonen faktisk bruger. Fejler hårdt.
export function assertContrast(pairs) {
  const problems = [];
  for (const p of pairs) {
    const ratio = contrastRatio(p.fg, p.bg);
    const need = p.large ? 3 : 4.5;
    if (ratio < need) problems.push({ ...p, ratio, need });
  }
  if (problems.length) throw new ContrastError(problems);
  return pairs.map((p) => ({ ...p, ratio: Math.round(contrastRatio(p.fg, p.bg) * 100) / 100 }));
}

// Simpel ombrydning efter et skøn over tegnbredde (0,55 x skriftstørrelse). SVG har ingen automatisk ombrydning.
export function wrap(text, maxWidth, fontSize) {
  const maxChars = Math.max(6, Math.floor(maxWidth / (fontSize * 0.55)));
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > maxChars && line) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) lines.push(line);
  return lines;
}

const tspans = (lines, x, lh) => lines.map((l, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lh}">${esc(l)}</tspan>`).join('');

function exampleStamp(t, x, y, show) {
  if (!show) return '';
  // Gul stempel med sort tekst: kontrast 15+:1
  return `<g aria-label="EKSEMPEL"><rect x="${x}" y="${y}" width="150" height="34" rx="6" fill="#FFE14D"/><text x="${x + 75}" y="${y + 23}" text-anchor="middle" font-family="${esc(SAFE_FALLBACK)}" font-size="16" font-weight="700" fill="#0E1A2B" letter-spacing="1.5">EKSEMPEL</text></g>`;
}

function svgOpen(w, h, title, desc) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="t d"><title id="t">${esc(title)}</title><desc id="d">${esc(desc)}</desc>`;
}

/** (a) Infografik: vandrette søjler ud fra en datablok */
export function infographic(brand, data, { example = true } = {}) {
  const t = themeFromBrand(brand);
  const W = 1200, H = 100 + wrap(data.title, W - 340, 40).length * 50 + data.rows.length * 86 + 90;
  const contrast = assertContrast([
    { label: 'overskrift', fg: t.text, bg: t.bg, large: true },
    { label: 'søjletal', fg: t.onPrimary, bg: t.primary, large: true },
    { label: 'kildetekst', fg: t.secondary, bg: t.bg },
  ]);
  const max = Math.max(...data.rows.map((r) => r.value), 1);
  const barMax = W - 420;
  const titleLines = wrap(data.title, W - 340, 40);
  const top = 100 + titleLines.length * 50;
  const rows = data.rows.map((r, i) => {
    const y = top + i * 86;
    const w = Math.max(70, (r.value / max) * barMax);
    return `<text x="60" y="${y + 34}" font-family="${esc(t.font)}" font-size="24" fill="${t.text}">${esc(r.label)}</text>
<rect x="340" y="${y}" width="${w}" height="52" rx="${Math.min(t.radius, 26)}" fill="${t.primary}"/>
<text x="${340 + w - 16}" y="${y + 35}" text-anchor="end" font-family="${esc(t.font)}" font-size="24" font-weight="700" fill="${t.onPrimary}">${esc(r.display ?? r.value)}</text>`;
  }).join('\n');
  const svg = `${svgOpen(W, H, data.title, `Søjlediagram. ${data.rows.map((r) => `${r.label}: ${r.display ?? r.value}`).join('. ')}. Kilde: ${data.source}`)}
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<rect x="0" y="0" width="12" height="${H}" fill="${t.primary}"/>
<text x="60" y="84" font-family="${esc(t.font)}" font-size="40" font-weight="800" fill="${t.text}">${tspans(titleLines, 60, 50)}</text>
${exampleStamp(t, W - 210, 52, example)}
${rows}
<text x="60" y="${H - 40}" font-family="${esc(t.font)}" font-size="18" fill="${t.secondary}">Kilde: ${esc(data.source)}</text>
</svg>`;
  return { svg, contrast };
}

/** (b) CTA-kort: overskrift, linjer (adresse/telefon/åbningstid), knap */
export function ctaCard(brand, data, { example = true } = {}) {
  const t = themeFromBrand(brand);
  const W = 1200, H = 520;
  const contrast = assertContrast([
    { label: 'overskrift', fg: t.onPrimary, bg: t.primary, large: true },
    { label: 'brødtekst', fg: t.onPrimary, bg: t.primary },
    { label: 'knaptekst', fg: t.primary, bg: t.bg, large: true },
  ]);
  const head = wrap(data.heading, 760, 52);
  const lines = (data.lines || []).map((l, i) => `<text x="72" y="${250 + head.length * 10 + i * 40}" font-family="${esc(t.font)}" font-size="26" fill="${t.onPrimary}">${esc(l)}</text>`).join('\n');
  const svg = `${svgOpen(W, H, data.heading, `Kontaktkort. ${(data.lines || []).join('. ')}. Knap: ${data.button}`)}
<rect width="${W}" height="${H}" rx="${t.radius * 2}" fill="${t.primary}"/>
<text x="72" y="130" font-family="${esc(t.font)}" font-size="52" font-weight="800" fill="${t.onPrimary}">${tspans(head, 72, 60)}</text>
${lines}
<rect x="72" y="${H - 120}" width="${Math.max(260, data.button.length * 16 + 80)}" height="64" rx="${t.buttonRadius}" fill="${t.bg}"/>
<text x="${72 + Math.max(260, data.button.length * 16 + 80) / 2}" y="${H - 79}" text-anchor="middle" font-family="${esc(t.font)}" font-size="26" font-weight="700" fill="${t.primary}">${esc(data.button)}</text>
${exampleStamp(t, W - 210, 40, example)}
</svg>`;
  return { svg, contrast };
}

/** (c) Cover: plads til kundens eget foto + farveflade + overskrift */
export function cover(brand, data, { example = true } = {}) {
  const t = themeFromBrand(brand);
  const W = 1200, H = 630;
  const contrast = assertContrast([
    { label: 'overskrift', fg: t.onPrimary, bg: t.primary, large: true },
    { label: 'eyebrow', fg: t.onPrimary, bg: t.primary },
  ]);
  const head = wrap(data.heading, 520, 54);
  const photo = data.photoUrl
    ? `<image href="${esc(data.photoUrl)}" x="600" y="0" width="600" height="${H}" preserveAspectRatio="xMidYMid slice"/>`
    : `<rect x="600" y="0" width="600" height="${H}" fill="#DDE3EA"/>
<path d="M600 0 L1200 ${H} M1200 0 L600 ${H}" stroke="#B8C3D0" stroke-width="2"/>
<rect x="760" y="279" width="280" height="72" rx="10" fill="#FFFFFF"/>
<text x="900" y="323" text-anchor="middle" font-family="${esc(SAFE_FALLBACK)}" font-size="22" fill="#0E1A2B">Kundens eget foto</text>`;
  const svg = `${svgOpen(W, H, data.heading, `Coverbillede. ${data.eyebrow || ''} ${data.heading}. ${data.photoUrl ? 'Med kundens foto.' : 'Plads til kundens eget foto.'}`)}
<rect width="${W}" height="${H}" fill="${t.bg}"/>
${photo}
<rect x="0" y="0" width="600" height="${H}" fill="${t.primary}"/>
<text x="64" y="120" font-family="${esc(t.font)}" font-size="22" font-weight="600" letter-spacing="2" fill="${t.onPrimary}">${esc((data.eyebrow || '').toUpperCase())}</text>
<text x="64" y="210" font-family="${esc(t.font)}" font-size="54" font-weight="800" fill="${t.onPrimary}">${tspans(head, 64, 64)}</text>
${data.brandName ? `<text x="64" y="${H - 60}" font-family="${esc(t.font)}" font-size="24" font-weight="700" fill="${t.onPrimary}">${esc(data.brandName)}</text>` : ''}
${exampleStamp(t, W - 190, 30, example)}
</svg>`;
  return { svg, contrast };
}

/** (d) Fakta-/citatkort */
export function factCard(brand, data, { example = true } = {}) {
  const t = themeFromBrand(brand);
  const W = 1080, H = 1080;
  const contrast = assertContrast([
    { label: 'citat', fg: t.text, bg: t.bg, large: true },
    { label: 'kilde', fg: t.secondary, bg: t.bg },
    { label: 'mærkat', fg: t.onPrimary, bg: t.primary },
  ]);
  const q = wrap(data.quote, 860, 56);
  const svg = `${svgOpen(W, H, data.label || 'Faktakort', `${data.quote}. Kilde: ${data.source}`)}
<rect width="${W}" height="${H}" fill="${t.bg}"/>
<rect x="80" y="110" width="${Math.max(180, (data.label || 'Fakta').length * 15 + 60)}" height="50" rx="${t.buttonRadius}" fill="${t.primary}"/>
<text x="110" y="144" font-family="${esc(t.font)}" font-size="22" font-weight="700" fill="${t.onPrimary}">${esc(data.label || 'Fakta')}</text>
<text x="80" y="300" font-family="${esc(t.font)}" font-size="56" font-weight="800" fill="${t.text}">${tspans(q, 80, 70)}</text>
<rect x="80" y="${H - 190}" width="80" height="6" fill="${t.primary}"/>
<text x="80" y="${H - 130}" font-family="${esc(t.font)}" font-size="24" fill="${t.secondary}">Kilde: ${esc(data.source)}</text>
${exampleStamp(t, W - 230, 110, example)}
</svg>`;
  return { svg, contrast };
}

export const TEMPLATES = { infographic, cta: ctaCard, cover, fact: factCard };
