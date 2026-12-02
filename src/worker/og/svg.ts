// Imágenes para compartir, armadas como SVG y pasadas a PNG con resvg (render.ts).
// Estilo «bloques de contribución»: papel blanco, la escala verde del gráfico de GitHub y números de cuadraditos.
// Las fuentes son las de la web (Bricolage Grotesque, Geist, Geist Mono y Silkscreen) y van dentro del Worker.
import { escapeXml } from '../../shared/card';
import { STRINGS, type Lang } from '../../shared/i18n';
import { pixelOn, pixelWidth } from '../../shared/pixelfont';
import { SAMPLE_DAYS } from '../../shared/sample';
import { dayIndexOf, level } from '../../shared/stats';
import { identicon } from '../../shared/story';
import type { WrappedStats } from '../../shared/wrapped';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;
export const STORY_WIDTH = 1080;
export const STORY_HEIGHT = 1920;

export const SITE = 'commitwrapped.xyz';
export const AUTHOR = 'angeloperrotta.com.ar';

/** Nombres de familia tal como vienen dentro de los archivos de fuentes. */
export const FONT = {
  display: 'Bricolage Grotesque',
  body: 'Geist',
  mono: 'Geist Mono',
  pixel: 'Silkscreen',
} as const;

const C = {
  bg: '#ffffff',
  paper2: '#f6f8fa',
  ink: '#1f2328',
  muted: '#59636e',
  line: '#d1d9e0',
  accent: '#1a7f37',
  future: '#f3f4f6',
  cells: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'] as const,
};

const r1 = (n: number): number => Math.round(n * 10) / 10;

interface TextOpts {
  x: number;
  y: number;
  size: number;
  family: string;
  weight?: number;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
  spacing?: number;
}

function text(value: string, o: TextOpts): string {
  const attrs = [
    `x="${r1(o.x)}"`,
    `y="${r1(o.y)}"`,
    `font-family="${o.family}"`,
    `font-size="${r1(o.size)}"`,
    `font-weight="${o.weight ?? 400}"`,
    `fill="${o.fill ?? C.ink}"`,
    o.anchor && o.anchor !== 'start' ? `text-anchor="${o.anchor}"` : '',
    o.spacing ? `letter-spacing="${r1(o.spacing)}"` : '',
  ];
  return `<text ${attrs.filter(Boolean).join(' ')}>${escapeXml(value)}</text>`;
}

/**
 * Tamaño de letra para que un texto entre en `width`. `em` es el ancho medio de un carácter
 * en esa fuente (Geist Mono = 0.6 exacto; las demás, aproximado y con margen).
 */
export const fitSize = (value: string, width: number, max: number, em: number): number =>
  Math.max(10, Math.min(max, width / Math.max(1, [...value].length * em)));

const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0): string =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${rx ? ` rx="${r1(rx)}"` : ''} fill="${fill}"/>`;

/** Logo de Commit Wrapped: cuatro cuadraditos verdes. */
function brandMark(x: number, y: number, size: number): string {
  const cell = size * 0.44;
  const gap = size - cell * 2;
  const shades = [C.cells[2], C.cells[4], C.cells[1], C.cells[3]];
  return shades
    .map((fill, i) => rect(x + (i % 2) * (cell + gap), y + Math.floor(i / 2) * (cell + gap), cell, cell, fill, cell * 0.22))
    .join('');
}

/** Número dibujado con cuadraditos de contribución (tipografía de 5 × 7). */
function pixelNumber(digits: string, x: number, y: number, pitch: number, anchor: 'start' | 'middle' = 'start'): string {
  const cols = pixelWidth(digits);
  const left = anchor === 'middle' ? x - (cols * pitch - (pitch - pitch * 0.84)) / 2 : x;
  const size = pitch * 0.84;
  const out: string[] = [];
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < 7; row++) {
      if (!pixelOn(digits, col, row)) continue;
      const shade = C.cells[(col * 7 + row * 3) % 2 === 0 ? 3 : 4];
      out.push(rect(left + col * pitch, y + row * pitch, size, size, shade, size * 0.18));
    }
  }
  return out.join('');
}

/** Calendario de contribuciones: semanas en columnas, de domingo a sábado, como en GitHub. */
function calendar(
  days: readonly number[],
  year: number,
  through: number,
  x: number,
  y: number,
  pitch: number,
  weeks: [number, number] = [0, 54],
): string {
  const offset = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const size = pitch * 0.8;
  const out: string[] = [];
  days.forEach((value, i) => {
    const w = Math.floor((offset + i) / 7);
    if (w < weeks[0] || w >= weeks[1]) return;
    const d = (offset + i) % 7;
    const fill = i > through ? C.future : C.cells[level(value)];
    out.push(rect(x + (w - weeks[0]) * pitch, y + d * pitch, size, size, fill, size * 0.2));
  });
  return out.join('');
}

/** Identicon de 5 × 5 con la escala verde, como el avatar por defecto de GitHub. */
function identiconBlocks(login: string, x: number, y: number, size: number): string {
  const pitch = size / 5;
  const cell = pitch * 0.86;
  const out = [rect(x - pitch * 0.4, y - pitch * 0.4, size + pitch * 0.66, size + pitch * 0.66, C.paper2, pitch * 0.6)];
  identicon(login).forEach((v, i) => {
    if (v) out.push(rect(x + (i % 5) * pitch, y + Math.floor(i / 5) * pitch, cell, cell, C.cells[v as 2 | 3 | 4], cell * 0.18));
  });
  return out.join('');
}

const svgOpen = (w: number, h: number, label: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(label)}">` +
  rect(0, 0, w, h, C.bg);

// ---------- datos ----------

export interface ShareImageData {
  login: string;
  year: number;
  total: number;
  days: readonly number[];
  /** Último día con datos (índice). Los posteriores se pintan como «todavía no». */
  through: number;
  streak: number;
  noTokenDays: number;
  topLang: { name: string; color: string; share: number } | null;
  busiest: { index: number; count: number } | null;
}

export function imageDataFromStats(stats: WrappedStats): ShareImageData {
  const days = stats.days ?? [];
  const throughRaw = dayIndexOf(stats.year, stats.through || `${stats.year}-12-31`);
  const top = stats.languages?.[0];
  const busiestIndex = stats.busiestDay?.count ? dayIndexOf(stats.year, stats.busiestDay.date) : -1;
  return {
    login: stats.login,
    year: stats.year,
    total: stats.total,
    days,
    through: throughRaw < 0 ? days.length - 1 : Math.min(days.length - 1, throughRaw),
    streak: stats.streak?.longest ?? 0,
    noTokenDays: stats.noTokenDays ?? 0,
    topLang: top ? { name: top.name, color: top.color ?? '#8b949e', share: top.share } : null,
    busiest: busiestIndex >= 0 ? { index: busiestIndex, count: stats.busiestDay.count } : null,
  };
}

const dayLabel = (year: number, index: number, lang: Lang): string => {
  const date = new Date(Date.UTC(year, 0, 1 + index));
  if (lang === 'es') {
    const month = new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(date);
    return `${date.getUTCDate()} de ${month}`;
  }
  return new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
};

/** Pie común: sitio, firma y aviso de que no es oficial. */
function footerLine(lang: Lang): string {
  const t = STRINGS[lang].og;
  return `${t.madeBy} ${AUTHOR} · ${t.disclaimer}`;
}

// ---------- Open Graph 1200 × 630 ----------

export function renderOgSvg(data: ShareImageData, lang: Lang): string {
  const t = STRINGS[lang].og;
  const nf = new Intl.NumberFormat(lang);
  const pad = 60;
  const out: string[] = [svgOpen(OG_WIDTH, OG_HEIGHT, `@${data.login} · Commit Wrapped ${data.year}`)];

  // Encabezado: logo + nombre, y el usuario a la derecha.
  out.push(brandMark(pad, 50, 34));
  out.push(text(`COMMIT WRAPPED ${data.year}`, { x: pad + 50, y: 78, size: 22, family: FONT.pixel, fill: C.ink, spacing: 1 }));
  const handle = `@${data.login}`;
  out.push(text(handle, { x: OG_WIDTH - pad, y: 80, size: fitSize(handle, 560, 34, 0.6), family: FONT.mono, weight: 600, anchor: 'end' }));

  // Total con cuadraditos.
  const digits = String(Math.max(0, Math.round(data.total)));
  const pitch = Math.min(21, 600 / Math.max(1, pixelWidth(digits)));
  const numTop = 128 + (21 - pitch) * 3.5;
  out.push(pixelNumber(digits, pad, numTop, pitch));
  out.push(text(t.contributions(data.total), { x: pad, y: 314, size: 32, family: FONT.display, weight: 800 }));

  // Columna de estadísticas.
  const colX = 790;
  const stat = (y: number, label: string, value: string, dot?: string) => {
    const valueX = dot ? colX + 30 : colX;
    out.push(text(label.toUpperCase(), { x: colX, y, size: 16, family: FONT.pixel, fill: C.muted, spacing: 0.6 }));
    if (dot) out.push(`<circle cx="${colX + 10}" cy="${y + 30}" r="10" fill="${escapeXml(dot)}"/>`);
    out.push(text(value, { x: valueX, y: y + 42, size: fitSize(value, OG_WIDTH - pad - valueX, 36, 0.58), family: FONT.display, weight: 800 }));
  };
  let sy = 138;
  if (data.topLang) {
    stat(sy, t.topLang, data.topLang.name, data.topLang.color);
    sy += 74;
  }
  stat(sy, t.streak, t.days(data.streak, nf.format(data.streak)));
  sy += 74;
  stat(sy, t.noTokens, nf.format(data.noTokenDays));

  // Calendario del año.
  const weeks = Math.ceil((new Date(Date.UTC(data.year, 0, 1)).getUTCDay() + data.days.length) / 7);
  const cp = (OG_WIDTH - pad * 2) / weeks;
  out.push(calendar(data.days, data.year, data.through, pad, 356, cp));

  // Pie.
  out.push(text(SITE, { x: pad, y: 580, size: 26, family: FONT.mono, weight: 600, fill: C.accent }));
  out.push(text(footerLine(lang), { x: OG_WIDTH - pad, y: 579, size: 19, family: FONT.body, fill: C.muted, anchor: 'end' }));
  out.push('</svg>');
  return out.join('');
}

/** Imagen de la landing (y la que se usa cuando todavía no hay datos de la persona). */
export function renderDefaultOgSvg(lang: Lang): string {
  const t = STRINGS[lang].og;
  const pad = 60;
  const out: string[] = [svgOpen(OG_WIDTH, OG_HEIGHT, `Commit Wrapped · ${t.tagline}`)];
  out.push(brandMark(pad, 64, 64));
  out.push(text('Commit Wrapped', { x: pad + 90, y: 118, size: 72, family: FONT.display, weight: 800 }));
  out.push(text(t.tagline, { x: pad, y: 210, size: fitSize(t.tagline, OG_WIDTH - pad * 2, 44, 0.5), family: FONT.display, weight: 800, fill: C.ink }));
  out.push(text(t.sub, { x: pad, y: 262, size: 26, family: FONT.body, fill: C.muted }));
  out.push(pixelNumber('2026', OG_WIDTH - pad - 23 * 11 + 1.8, 48, 11));
  const weeks = Math.ceil((new Date(Date.UTC(2026, 0, 1)).getUTCDay() + SAMPLE_DAYS.length) / 7);
  out.push(calendar(SAMPLE_DAYS, 2026, SAMPLE_DAYS.length - 1, pad, 320, (OG_WIDTH - pad * 2) / weeks));
  out.push(text(SITE, { x: pad, y: 580, size: 26, family: FONT.mono, weight: 600, fill: C.accent }));
  out.push(text(footerLine(lang), { x: OG_WIDTH - pad, y: 579, size: 19, family: FONT.body, fill: C.muted, anchor: 'end' }));
  out.push('</svg>');
  return out.join('');
}

// ---------- Historia 1080 × 1920 ----------

export function renderStorySvg(data: ShareImageData, lang: Lang): string {
  const t = STRINGS[lang].og;
  const nf = new Intl.NumberFormat(lang);
  const W = STORY_WIDTH;
  const pad = 80;
  const inner = W - pad * 2;
  const out: string[] = [svgOpen(W, STORY_HEIGHT, `@${data.login} · Commit Wrapped ${data.year}`)];

  // Arriba (zona que Instagram tapa en parte): solo la marca.
  out.push(brandMark(pad, 118, 42));
  out.push(text(`COMMIT WRAPPED ${data.year}`, { x: pad + 62, y: 152, size: 30, family: FONT.pixel, spacing: 1.4 }));

  // Quién.
  out.push(identiconBlocks(data.login, pad + 8, 216, 80));
  const handle = `@${data.login}`;
  out.push(text(handle, { x: pad + 134, y: 274, size: fitSize(handle, inner - 134, 54, 0.6), family: FONT.mono, weight: 600 }));

  // Total con cuadraditos.
  const digits = String(Math.max(0, Math.round(data.total)));
  const pitch = Math.min(32, inner / Math.max(1, pixelWidth(digits)));
  out.push(pixelNumber(digits, pad, 362 + (32 - pitch) * 3.5, pitch));
  const unit = t.contributions(data.total);
  out.push(text(unit, { x: pad, y: 652, size: fitSize(unit, inner, 58, 0.56), family: FONT.display, weight: 800 }));

  // Calendario en dos mitades, con cuadraditos grandes.
  const offset = new Date(Date.UTC(data.year, 0, 1)).getUTCDay();
  const weeks = Math.ceil((offset + data.days.length) / 7);
  const half = Math.ceil(weeks / 2);
  const cp = inner / half;
  const calTop = 728;
  const label = (value: string, y: number) => text(value.toUpperCase(), { x: pad, y, size: 22, family: FONT.pixel, fill: C.muted, spacing: 0.8 });
  out.push(label(t.firstHalf, calTop));
  out.push(calendar(data.days, data.year, data.through, pad, calTop + 20, cp, [0, half]));
  const secondTop = calTop + 20 + cp * 7 + 46;
  out.push(label(t.secondHalf, secondTop));
  out.push(calendar(data.days, data.year, data.through, pad, secondTop + 20, cp, [half, weeks]));

  // Cuatro datos en grilla de 2 × 2.
  const tiles: { label: string; value: string; dot?: string }[] = [];
  if (data.topLang) tiles.push({ label: t.topLang, value: data.topLang.name, dot: data.topLang.color });
  tiles.push({ label: t.streak, value: t.days(data.streak, nf.format(data.streak)) });
  tiles.push({ label: t.noTokens, value: nf.format(data.noTokenDays) });
  if (data.busiest) tiles.push({ label: t.busiest, value: dayLabel(data.year, data.busiest.index, lang) });
  const gridTop = secondTop + 20 + cp * 7 + 48;
  const gap = 20;
  const tileW = (inner - gap) / 2;
  const tileH = 118;
  tiles.slice(0, 4).forEach((tile, i) => {
    const tx = pad + (i % 2) * (tileW + gap);
    const ty = gridTop + Math.floor(i / 2) * (tileH + gap);
    out.push(rect(tx, ty, tileW, tileH, C.paper2, 20));
    out.push(text(tile.label.toUpperCase(), { x: tx + 26, y: ty + 42, size: 21, family: FONT.pixel, fill: C.muted, spacing: 0.6 }));
    const vx = tile.dot ? tx + 60 : tx + 26;
    if (tile.dot) out.push(`<circle cx="${r1(tx + 38)}" cy="${r1(ty + 82)}" r="12" fill="${escapeXml(tile.dot)}"/>`);
    out.push(text(tile.value, { x: vx, y: ty + 97, size: fitSize(tile.value, tileW - (vx - tx) - 22, 46, 0.56), family: FONT.display, weight: 800 }));
  });

  // Pie: sitio, firma y aviso, por encima de la barra de respuesta de las historias.
  const rows = Math.ceil(Math.min(4, tiles.length) / 2);
  const footTop = gridTop + rows * (tileH + gap) + 58;
  out.push(text(SITE, { x: W / 2, y: footTop, size: 50, family: FONT.mono, weight: 600, fill: C.accent, anchor: 'middle' }));
  out.push(text(`${t.madeBy} ${AUTHOR}`, { x: W / 2, y: footTop + 50, size: 28, family: FONT.body, fill: C.ink, anchor: 'middle' }));
  out.push(text(t.disclaimer, { x: W / 2, y: footTop + 90, size: 24, family: FONT.body, fill: C.muted, anchor: 'middle' }));
  out.push('</svg>');
  return out.join('');
}
