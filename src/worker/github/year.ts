// Rango del año del Wrapped, siempre en UTC.
import { daysInYear } from '../../shared/stats';

export const WRAPPED_YEAR = 2026;

export interface YearRange {
  year: number;
  /** Inicio del año, ISO 8601 sin milisegundos. */
  from: string;
  /** El menor entre `now` y el último segundo del año. */
  to: string;
  /** Último día incluido (YYYY-MM-DD). */
  through: string;
  /** Número de día de `through` (0 = 1 de enero). */
  throughIndex: number;
  dayCount: number;
}

const iso = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

export function yearRange(year: number, now: Date): YearRange {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year, 11, 31, 23, 59, 59);
  const to = Math.min(Math.max(now.getTime(), start), end);
  const through = iso(to).slice(0, 10);
  return {
    year,
    from: iso(start),
    to: iso(to),
    through,
    throughIndex: Math.floor((to - start) / 86_400_000),
    dayCount: daysInYear(year),
  };
}
