// Tarjeta SVG para el README del perfil de GitHub. Sin fuentes externas: GitHub muestra el SVG como imagen.
import { STRINGS, type Lang } from './i18n';
import { pixelOn, pixelWidth } from './pixelfont';
import { level } from './stats';
import type { WrappedStats } from './wrapped';

export interface CardData {
  user: string;
  year: number;
  total: number;
  streak: number;
  noTokenDays: number;
  topLang: { name: string; color: string } | null;
  days: readonly number[];
}

export type CardTheme = 'light' | 'dark';

/** Datos de la tarjeta a partir de un Wrapped calculado. */
export function cardDataFromStats(stats: WrappedStats): CardData {
  const top = stats.languages[0];
  return {
    user: stats.login,
    year: stats.year,
    total: stats.total,
    streak: stats.streak.longest,
    noTokenDays: stats.noTokenDays,
    topLang: top ? { name: top.name, color: top.color ?? '#8b949e' } : null,
    days: stats.days,
  };
}

const THEMES: Record<CardTheme, { bg: string; border: string; ink: string; muted: string; cells: readonly string[] }> = {
  light: { bg: '#ffffff', border: '#d1d9e0', ink: '#1f2328', muted: '#59636e', cells: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'] },
  dark: { bg: '#0d1117', border: '#3d444d', ink: '#f0f6fc', muted: '#9198a1', cells: ['#151b23', '#033a16', '#196c2e', '#2ea043', '#56d364'] },
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif";

export const escapeXml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const r1 = (n: number) => Math.round(n * 10) / 10;

export const CARD_WIDTH = 495;
export const CARD_HEIGHT = 254;

/** Tarjeta neutra para cuando todavía no hay datos (usuario inexistente o GitHub sin cuota). */
export function renderPlaceholderCard(theme: CardTheme = 'light'): string {
  const c = THEMES[theme];
  const cells: string[] = [];
  for (let i = 0; i < 4; i++) {
    cells.push(`<rect x="${20 + i * 12}" y="58" width="10" height="10" rx="2" fill="${c.cells[i + 1]}"/>`);
  }
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="96" viewBox="0 0 ${CARD_WIDTH} 96" role="img" aria-label="Commit Wrapped 2026">`,
    `<g font-family="${FONT}">`,
    `<rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="95" rx="10" fill="${c.bg}" stroke="${c.border}"/>`,
    `<text x="20" y="40" font-size="13" font-weight="700" letter-spacing="1.4" fill="${c.ink}">COMMIT WRAPPED 2026</text>`,
    ...cells,
    `<text x="${CARD_WIDTH - 20}" y="67" font-size="12" text-anchor="end" fill="${c.muted}">commitwrapped.xyz</text>`,
    `</g></svg>`,
  ].join('');
}

export function renderCard(data: CardData, lang: Lang, theme: CardTheme = 'light'): string {
  const t = STRINGS[lang].card;
  const c = THEMES[theme];
  const pad = 20;
  const parts: string[] = [];

  // Número grande hecho con cuadraditos.
  const digits = String(Math.max(0, Math.round(data.total)));
  const cols = pixelWidth(digits);
  const pitch = Math.min(8.4, 216 / Math.max(cols, 1));
  const size = pitch * 0.84;
  const top = 48;
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < 7; row++) {
      if (!pixelOn(digits, col, row)) continue;
      const shade = c.cells[(col + row) % 3 === 0 ? 3 : 4];
      parts.push(`<rect x="${r1(pad + col * pitch)}" y="${r1(top + row * pitch)}" width="${r1(size)}" height="${r1(size)}" rx="1.4" fill="${shade}"/>`);
    }
  }

  // Calendario del año: 53 semanas × 7 días.
  const offset = new Date(Date.UTC(data.year, 0, 1)).getUTCDay();
  const weeks = Math.ceil((offset + data.days.length) / 7);
  const gridTop = 164;
  const cpitch = (CARD_WIDTH - pad * 2) / weeks;
  const csize = cpitch * 0.8;
  data.days.forEach((value, i) => {
    const w = Math.floor((offset + i) / 7);
    const d = (offset + i) % 7;
    parts.push(
      `<rect x="${r1(pad + w * cpitch)}" y="${r1(gridTop + d * cpitch)}" width="${r1(csize)}" height="${r1(csize)}" rx="1.2" fill="${c.cells[level(value)]}"/>`,
    );
  });

  const stat = (y: number, label: string, value: string, dot?: string) => {
    const x = 268;
    const valueX = dot ? x + 14 : x;
    return [
      `<text x="${x}" y="${y}" font-size="10.5" font-weight="600" letter-spacing="0.8" fill="${c.muted}">${escapeXml(label)}</text>`,
      dot ? `<circle cx="${x + 5}" cy="${y + 15}" r="5" fill="${escapeXml(dot)}"/>` : '',
      `<text x="${valueX}" y="${y + 20}" font-size="16" font-weight="700" fill="${c.ink}">${escapeXml(value)}</text>`,
    ].join('');
  };

  const title = `@${data.user} · ${data.year}`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-label="${escapeXml(`${title}: ${data.total} ${t.contributions}`)}">`,
    `<title>${escapeXml(`${title}: ${data.total} ${t.contributions}`)}</title>`,
    `<g font-family="${FONT}">`,
    `<rect x="0.5" y="0.5" width="${CARD_WIDTH - 1}" height="${CARD_HEIGHT - 1}" rx="10" fill="${c.bg}" stroke="${c.border}"/>`,
    `<text x="${pad}" y="30" font-size="11" font-weight="700" letter-spacing="1.4" fill="${c.muted}">${t.heading} ${data.year}</text>`,
    `<text x="${CARD_WIDTH - pad}" y="30" font-size="13" font-weight="700" text-anchor="end" fill="${c.ink}">@${escapeXml(data.user)}</text>`,
    ...parts,
    `<text x="${pad}" y="130" font-size="13" fill="${c.ink}">${escapeXml(t.contributions)}</text>`,
    stat(46, t.streak, t.days(data.streak)),
    data.topLang ? stat(86, t.topLang, data.topLang.name, data.topLang.color) : '',
    stat(data.topLang ? 126 : 86, t.noTokens, String(data.noTokenDays)),
    `<text x="${CARD_WIDTH - pad}" y="${CARD_HEIGHT - 12}" font-size="10" text-anchor="end" fill="${c.muted}">commitwrapped.xyz · ${escapeXml(t.madeBy)} angeloperrotta.com.ar</text>`,
    `</g></svg>`,
  ].join('');
}
