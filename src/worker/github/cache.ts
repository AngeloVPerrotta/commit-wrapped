// Caché del Wrapped en D1 (tabla `wrapped` de migrations/0001_init.sql).
// La clave es el login en minúsculas + el año. `computed_at` se guarda en milisegundos desde 1970.
// En la base solo entra el objeto de estadísticas: nunca el token.
import { WRAPPED_VERSION, type WrappedStats } from '../../shared/wrapped';

export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
/** Un Wrapped privado se sigue mostrando (y no se pisa con uno público) durante 7 días. */
export const PRIVATE_KEEP_MS = 7 * CACHE_TTL_MS;

export interface CachedWrapped {
  source: WrappedStats['source'];
  stats: WrappedStats;
  computedAt: number;
  hidden: boolean;
}

interface Row {
  source: string;
  stats_json: string;
  computed_at: number;
  hidden: number;
}

/** Devuelve null si no hay registro o si es de otra versión del formato (se recalcula). */
export async function readCached(db: D1Database, login: string, year: number): Promise<CachedWrapped | null> {
  const row = await db
    .prepare('SELECT source, stats_json, computed_at, hidden FROM wrapped WHERE login = ?1 AND year = ?2')
    .bind(login.toLowerCase(), year)
    .first<Row>();
  if (!row) return null;
  let stats: WrappedStats;
  try {
    stats = JSON.parse(row.stats_json) as WrappedStats;
  } catch {
    return null;
  }
  if (stats?.version !== WRAPPED_VERSION || stats.year !== year) return null;
  const source = row.source === 'private' ? 'private' : 'public';
  return { source, stats, computedAt: Number(row.computed_at), hidden: Number(row.hidden) === 1 };
}

/**
 * Qué registro sirve para este pedido, o null si hay que calcular.
 * - Privado de menos de 7 días: sirve también para pedidos públicos (es más completo).
 * - Cualquier registro de menos de 24 h sirve para pedidos públicos.
 * - Un pedido con token solo acepta un privado de menos de 24 h.
 */
export function usableCache(
  cached: CachedWrapped | null,
  request: { source: WrappedStats['source']; force?: boolean; now: Date },
): CachedWrapped | null {
  if (!cached || request.force) return null;
  const age = request.now.getTime() - cached.computedAt;
  if (age < 0) return cached;
  if (request.source === 'private') return cached.source === 'private' && age < CACHE_TTL_MS ? cached : null;
  if (cached.source === 'private' && age < PRIVATE_KEEP_MS) return cached;
  return age < CACHE_TTL_MS ? cached : null;
}

/** true si guardar `source` ahora pisaría un privado reciente con uno público. */
export function wouldDowngrade(cached: CachedWrapped | null, source: WrappedStats['source'], now: Date): boolean {
  return !!cached && source === 'public' && cached.source === 'private' && now.getTime() - cached.computedAt < PRIVATE_KEEP_MS;
}

/**
 * Guarda el cálculo. La condición del UPSERT repite la regla de `wouldDowngrade` dentro de la base,
 * para que dos pedidos al mismo tiempo no pisen un privado reciente con uno público.
 * No toca `hidden`.
 */
export async function writeCached(db: D1Database, stats: WrappedStats, now: Date): Promise<void> {
  const nowMs = now.getTime();
  await db
    .prepare(
      `INSERT INTO wrapped (login, year, source, stats_json, computed_at) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (login, year) DO UPDATE SET
         source = excluded.source, stats_json = excluded.stats_json, computed_at = excluded.computed_at
       WHERE excluded.source = 'private'
          OR wrapped.source = 'public'
          OR wrapped.computed_at <= ?6
          OR json_extract(wrapped.stats_json, '$.version') IS NOT ?7`,
    )
    .bind(stats.login.toLowerCase(), stats.year, stats.source, JSON.stringify(stats), nowMs, nowMs - PRIVATE_KEEP_MS, WRAPPED_VERSION)
    .run();
}
