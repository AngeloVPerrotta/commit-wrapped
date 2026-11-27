// Datos de ejemplo para la landing y las demos. Siempre se muestran marcados como ejemplo.
import { busiestDay, daysWithoutTokens, longestStreak } from './stats';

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
