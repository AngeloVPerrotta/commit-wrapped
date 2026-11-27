// Formato de las estadísticas de un Wrapped. Es el contrato entre la capa de datos (src/worker/github),
// la historia (src/client), la tarjeta del README y las imágenes para compartir.
// Si cambia de forma, hay que subir WRAPPED_VERSION: la caché vieja se descarta sola.

// v2: sin lenguajes de repos privados y sin prefijos convencionales en la palabra favorita.
export const WRAPPED_VERSION = 2 as const;

export interface LanguageShare {
  name: string;
  /** Color de GitHub Linguist, por ejemplo "#3178c6". Puede faltar en lenguajes raros. */
  color: string | null;
  /** Parte del total, de 0 a 1. */
  share: number;
}

export interface CrewMember {
  login: string;
  avatarUrl: string;
  /** Reviews que se hicieron entre los dos (en cualquier dirección). */
  reviews: number;
  /** Commits en coautoría (líneas Co-authored-by). */
  coauthored: number;
  /** Puntaje con el que se ordena la crew. */
  score: number;
}

export interface HonestCommit {
  message: string;
  /** Fecha y hora en UTC (ISO 8601). */
  date: string;
  /** Repo público donde está. Nunca un repo privado. */
  repo: string;
}

export interface WrappedStats {
  version: typeof WRAPPED_VERSION;
  year: number;
  login: string;
  name: string | null;
  avatarUrl: string;
  /** 'public' = solo datos públicos; 'private' = calculado con el token de la persona (incluye cantidades privadas). */
  source: 'public' | 'private';
  /** Cuándo se calculó (ISO 8601). */
  computedAt: string;
  /** Último día incluido (YYYY-MM-DD, UTC). Los días posteriores valen 0. */
  through: string;

  /** Contribuciones por día, del 1 de enero al 31 de diciembre (365 o 366 valores). */
  days: number[];
  total: number;
  breakdown: {
    commits: number;
    pullRequests: number;
    reviews: number;
    issues: number;
    /** Contribuciones privadas que solo se conocen como cantidad. */
    private: number;
  };

  streak: { longest: number; current: number };
  busiestDay: { date: string; count: number };
  /** Días sin ninguna contribución hasta `through`: los «días sin tokens». */
  noTokenDays: number;

  /** Hasta 3 lenguajes, de mayor a menor. */
  languages: LanguageShare[];
  /** Repos públicos con más commits de la persona (nunca privados). */
  topRepos: { name: string; commits: number }[];

  /** Hasta 3 personas, de mayor a menor puntaje. */
  crew: CrewMember[];

  ai: {
    /** Commits revisados para buscar coautores IA. */
    sampled: number;
    /** Cuántos de esos tienen al menos un coautor IA. */
    coauthored: number;
    byTool: { claude: number; copilot: number; cursor: number; devin: number; other: number };
  };

  messages: {
    /** Mensajes de commit revisados (solo de repos públicos). */
    sampled: number;
    /** Mensajes cuyo título es o empieza con «fix» (en cualquier mayúscula). */
    fixCount: number;
    /** Palabra más repetida en los títulos, sin palabras vacías. */
    topWord: string | null;
    honest: HonestCommit | null;
  };

  /** Commits revisados por día de la semana y hora, en UTC: 7 × 24 = 168 valores, domingo 00 h primero. */
  weekHourUtc: number[];
}

export type WrappedResult =
  | { status: 'ok'; stats: WrappedStats; cached: boolean }
  | { status: 'not_found' }
  /** Se acabó la cuota de la API: la persona entra en una fila y vuelve a intentar en `retryAfter` segundos. */
  | { status: 'queued'; retryAfter: number }
  | { status: 'error'; message: string };

/**
 * Pasa el histograma UTC a la zona horaria de quien mira.
 * `offsetMinutes` es el de `Date.prototype.getTimezoneOffset()` (UTC−3 → 180).
 */
export function toLocalWeekHours(weekHourUtc: readonly number[], offsetMinutes: number): number[] {
  const shift = -Math.round(offsetMinutes / 60);
  const local = new Array<number>(168).fill(0);
  weekHourUtc.forEach((value, i) => {
    const j = (((i + shift) % 168) + 168) % 168;
    local[j] = (local[j] ?? 0) + value;
  });
  return local;
}

/** Resumen de horarios ya en hora local. */
export function timeHabits(localWeekHours: readonly number[]) {
  const sampled = localWeekHours.reduce((a, b) => a + b, 0);
  const byHour = new Array<number>(24).fill(0);
  localWeekHours.forEach((value, i) => (byHour[i % 24] = (byHour[i % 24] ?? 0) + value));
  const peakHour = byHour.indexOf(Math.max(...byHour));
  const night = byHour.slice(0, 5).reduce((a, b) => a + b, 0); // de 00 a 04:59
  const fridayLate = localWeekHours.slice(5 * 24 + 18, 6 * 24).reduce((a, b) => a + b, 0); // viernes desde las 18
  const weekend = [...localWeekHours.slice(0, 24), ...localWeekHours.slice(6 * 24)].reduce((a, b) => a + b, 0);
  return { sampled, byHour, peakHour: sampled ? peakHour : null, night, fridayLate, weekend };
}

/** true si casi no hay actividad pública: se muestra la pantalla de «gráfico vacío». */
export const looksEmpty = (stats: Pick<WrappedStats, 'total'>): boolean => stats.total < 10;
