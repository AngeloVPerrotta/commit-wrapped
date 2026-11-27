// Datos de ejemplo para la landing y las demos. Siempre se muestran marcados como ejemplo.
import { busiestDay, daysWithoutTokens, longestStreak } from './stats';
import { WRAPPED_VERSION, type WrappedStats } from './wrapped';

export function seeded(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SAMPLE_YEAR_NUMBER = 2026;
export const SAMPLE_TOTAL = 1284;
const PEAK = 72; // sábado 14 de marzo de 2026

/** 365 días que suman 1284 contribuciones, con vacaciones en enero y julio. */
export const SAMPLE_DAYS: readonly number[] = (() => {
  const r = seeded(2026);
  const days: number[] = [];
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 0, 1 + i));
    const weekday = date.getUTCDay();
    const month = date.getUTCMonth();
    const weekend = weekday === 0 || weekday === 6;
    let base = weekend ? 1 : 4.4;
    if (month === 2) base *= 1.8;
    if (month === 9 || month === 10) base *= 1.35;
    const value = r() < (weekend ? 0.5 : 0.1) ? 0 : Math.round(base * (0.3 + r() * 1.5));
    days.push(Math.min(value, 22));
  }
  for (let i = 1; i <= 12; i++) days[i] = 0;
  for (let i = 193; i <= 204; i++) days[i] = 0;
  days[0] = Math.max(days[0] ?? 0, 2);
  days[13] = Math.max(days[13] ?? 0, 3);
  days[PEAK] = 38;
  let sum = days.reduce((a, b) => a + b, 0);
  let guard = 0;
  while (sum !== SAMPLE_TOTAL && guard++ < 60000) {
    const i = Math.floor(r() * 365);
    if (i === PEAK) continue;
    const v = days[i] ?? 0;
    if (sum < SAMPLE_TOTAL && v > 0 && v < 22) {
      days[i] = v + 1;
      sum++;
    } else if (sum > SAMPLE_TOTAL && v > 1) {
      days[i] = v - 1;
      sum--;
    }
  }
  return days;
})();

/** Histograma de commits por día y hora (UTC) de ejemplo: picos a media mañana, tarde y algo de noche. */
const SAMPLE_WEEK_HOUR_UTC: number[] = (() => {
  const r = seeded(77);
  const local = (weekday: number, hour: number) => {
    const weekend = weekday === 0 || weekday === 6;
    const curve = hour >= 9 && hour <= 12 ? 9 : hour >= 14 && hour <= 19 ? 11 : hour >= 20 && hour <= 23 ? 6 : hour <= 2 ? 4 : 0.4;
    return Math.round(curve * (weekend ? 0.35 : 1) * (0.5 + r()));
  };
  const out = new Array<number>(168).fill(0);
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) out[(d * 24 + h + 3) % 168] = local(d, h); // UTC−3
  out[(5 * 24 + 19 + 3) % 168] = 4; // algún deploy en viernes a la tarde
  return out;
})();

export const SAMPLE = {
  user: 'tu-usuario',
  year: SAMPLE_YEAR_NUMBER,
  total: SAMPLE_TOTAL,
  days: SAMPLE_DAYS,
  streak: longestStreak(SAMPLE_DAYS),
  noTokenDays: daysWithoutTokens(SAMPLE_DAYS),
  peakIndex: busiestDay(SAMPLE_DAYS),
  topLang: { name: 'TypeScript', color: '#3178c6' },
  fixCount: 143,
} as const;

/** Wrapped completo de ejemplo, con el mismo formato que devuelve la capa de datos. */
export const SAMPLE_WRAPPED: WrappedStats = {
  version: WRAPPED_VERSION,
  year: SAMPLE_YEAR_NUMBER,
  login: 'tu-usuario',
  name: null,
  avatarUrl: '',
  source: 'public',
  computedAt: '2026-11-26T12:00:00.000Z',
  through: '2026-12-31',
  days: [...SAMPLE_DAYS],
  total: SAMPLE_TOTAL,
  breakdown: { commits: 904, pullRequests: 47, reviews: 63, issues: 22, private: 248 },
  streak: { longest: longestStreak(SAMPLE_DAYS), current: 4 },
  busiestDay: { date: '2026-03-14', count: SAMPLE_DAYS[PEAK] ?? 0 },
  noTokenDays: daysWithoutTokens(SAMPLE_DAYS),
  languages: [
    { name: 'TypeScript', color: '#3178c6', share: 0.61 },
    { name: 'Python', color: '#3572A5', share: 0.22 },
    { name: 'Go', color: '#00ADD8', share: 0.09 },
  ],
  topRepos: [
    { name: 'tu-usuario/api-pagos', commits: 312 },
    { name: 'tu-usuario/dotfiles', commits: 88 },
  ],
  crew: [
    { login: 'mb-dev', avatarUrl: '', reviews: 63, coauthored: 4, score: 71 },
    { login: 'lt-code', avatarUrl: '', reviews: 21, coauthored: 0, score: 21 },
    { login: 'jr-ops', avatarUrl: '', reviews: 9, coauthored: 6, score: 21 },
  ],
  ai: { sampled: 600, coauthored: 186, byTool: { claude: 121, copilot: 44, cursor: 17, devin: 0, other: 4 } },
  messages: {
    sampled: 600,
    fixCount: 143,
    topWord: 'fix',
    honest: { message: 'no idea what I did but it works', date: '2026-08-14T06:12:00Z', repo: 'tu-usuario/api-pagos' },
  },
  weekHourUtc: SAMPLE_WEEK_HOUR_UTC,
};

/** El Wrapped de ejemplo con nombres y mensajes en el idioma de la página. */
export function sampleWrappedFor(lang: 'es' | 'en'): WrappedStats {
  if (lang === 'es') {
    return {
      ...SAMPLE_WRAPPED,
      messages: { ...SAMPLE_WRAPPED.messages, honest: { ...SAMPLE_WRAPPED.messages.honest!, message: 'no sé qué hice pero funciona' } },
    };
  }
  return {
    ...SAMPLE_WRAPPED,
    login: 'your-username',
    topRepos: [
      { name: 'your-username/payments-api', commits: 312 },
      { name: 'your-username/dotfiles', commits: 88 },
    ],
    messages: { ...SAMPLE_WRAPPED.messages, honest: { ...SAMPLE_WRAPPED.messages.honest!, repo: 'your-username/payments-api' } },
  };
}
