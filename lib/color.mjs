// Farveværktøjer (rene funktioner, virker både i Node og i browseren).
export function normalizeHex(input) {
  if (typeof input !== 'string') return null;
  let h = input.trim().toLowerCase();
  if (!h.startsWith('#')) return null;
  h = h.slice(1);
  if (/^[0-9a-f]{3}$/.test(h)) h = h.split('').map((c) => c + c).join('');
  if (/^[0-9a-f]{8}$/.test(h)) h = h.slice(0, 6); // alfa ignoreres
  if (!/^[0-9a-f]{6}$/.test(h)) return null;
  return '#' + h.toUpperCase();
}

export function rgbToHex(r, g, b) {
  const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return ('#' + c(r) + c(g) + c(b)).toUpperCase();
}

export function hexToRgb(hex) {
  const h = normalizeHex(hex);
  if (!h) throw new Error(`Ugyldig farve: ${hex}`);
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// WCAG 2.x kontrastforhold
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// AA: 4,5:1 for normal tekst, 3:1 for stor tekst (>= 24px, eller >= 18,66px fed)
export function meetsAA(fg, bg, { large = false } = {}) {
  return contrastRatio(fg, bg) >= (large ? 3 : 4.5);
}

// Vælg den af kandidaterne med højest kontrast mod baggrunden
export function bestTextOn(bg, candidates = ['#FFFFFF', '#000000']) {
  return candidates.reduce((best, c) => (contrastRatio(c, bg) > contrastRatio(best, bg) ? c : best), candidates[0]);
}

export function rgbStringToHex(s) {
  const m = String(s).match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  return m ? rgbToHex(+m[1], +m[2], +m[3]) : null;
}
