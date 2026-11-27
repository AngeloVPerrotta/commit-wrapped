// Capa de datos de Commit Wrapped: GitHub GraphQL → WrappedStats, con caché de 24 h en D1.
//
//   const result = await getWrapped(c.env, login);                 // datos públicos (GITHUB_TOKEN)
//   const result = await getWrapped(c.env, login, { token });      // token OAuth de la persona: suma lo privado
//
// Costo típico: 1 punto (consulta principal) + 1 a 5 puntos (commits de hasta 8 repos públicos).
// El token nunca se guarda, no se loguea y no aparece en los errores.
import type { WrappedResult, WrappedStats } from '../../shared/wrapped';
import type { Bindings } from '../env';
import { readCached, usableCache, wouldDowngrade, writeCached, type CachedWrapped } from './cache';
import { GitHubError, graphql, isLow, secondsUntil } from './client';
import { buildStats } from './compute';
import { fetchCommitSample } from './history';
import { MAIN_QUERY } from './queries';
import type { MainData, RateLimit } from './types';
import { WRAPPED_YEAR, yearRange } from './year';

export { WRAPPED_YEAR } from './year';

/** Con menos puntos que esto, no se gasta más cuota: la persona pasa a la fila. */
export const LOW_QUOTA = 200;

export interface GetWrappedOptions {
  /** Token OAuth de la persona (scope `read:user`). Sin token se usa `env.GITHUB_TOKEN` y solo lo público. */
  token?: string;
  /** Recalcular aunque haya caché. */
  force?: boolean;
  now?: Date;
}

const MESSAGES = {
  unavailable: 'GitHub is not available right now. Please try again in a few minutes.',
  expired: 'Your GitHub session expired. Please connect again.',
  mismatch: 'This GitHub session belongs to a different account.',
  unknown: 'Something went wrong. Please try again in a few minutes.',
} as const;

const LOGIN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

class WrappedFailure extends Error {
  constructor(readonly kind: 'not_found' | 'mismatch') {
    super(kind);
  }
}

// Última cuota conocida del token de la app, por isolate. Evita gastar pedidos cuando ya no queda nada.
let appQuota: { remaining: number; resetAt: number } | null = null;

/** Solo para tests. */
export function resetQuotaMemory(): void {
  appQuota = null;
}

function rememberQuota(source: WrappedStats['source'], rate: RateLimit | null | undefined): void {
  if (source !== 'public' || !rate) return;
  const resetAt = Date.parse(rate.resetAt);
  if (Number.isFinite(resetAt)) appQuota = { remaining: rate.remaining, resetAt };
}

/** Solo eventos fijos: nunca el token, el login ni respuestas de GitHub. */
const log = (event: string) => console.warn(`[github] ${event}`);

// Por isolate: usuarios inexistentes recientes y cálculos en curso, para no gastar cuota de más.
const NOT_FOUND_TTL_MS = 60 * 60 * 1000;
const MAX_REMEMBERED = 5000;
const notFoundUntil = new Map<string, number>();
const inflight = new Map<string, Promise<WrappedResult>>();

/** Solo para tests. */
export function resetRequestMemory(): void {
  notFoundUntil.clear();
  inflight.clear();
}

/**
 * Igual que `computeWrapped`, pero recuerda los inexistentes por una hora y une los pedidos
 * públicos simultáneos del mismo login en un solo cálculo.
 */
export async function getWrapped(env: Bindings, login: string, opts: GetWrappedOptions = {}): Promise<WrappedResult> {
  const key = login.toLowerCase();
  const now = (opts.now ?? new Date()).getTime();
  if (!opts.token && (notFoundUntil.get(key) ?? 0) > now) return { status: 'not_found' };
  if (opts.token || opts.force) return remember(key, now, await computeWrapped(env, login, opts));

  const running = inflight.get(key);
  if (running) return running;
  const job = computeWrapped(env, login, opts)
    .then((result) => remember(key, now, result))
    .finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

function remember(key: string, now: number, result: WrappedResult): WrappedResult {
  if (result.status === 'not_found') {
    if (notFoundUntil.size >= MAX_REMEMBERED) notFoundUntil.clear();
    notFoundUntil.set(key, now + NOT_FOUND_TTL_MS);
  } else if (result.status === 'ok') {
    notFoundUntil.delete(key);
  }
  return result;
}

async function computeWrapped(env: Bindings, login: string, opts: GetWrappedOptions = {}): Promise<WrappedResult> {
  const now = opts.now ?? new Date();
  if (!LOGIN.test(login)) return { status: 'not_found' };
  const source: WrappedStats['source'] = opts.token ? 'private' : 'public';
  const token = opts.token ?? env.GITHUB_TOKEN;

  let cached: CachedWrapped | null = null;
  try {
    cached = await readCached(env.DB, login, WRAPPED_YEAR);
  } catch {
    log('cache read failed');
  }
  // La persona pidió ocultar su Wrapped: solo ella (con su token) lo puede volver a ver.
  if (cached?.hidden && source === 'public') return { status: 'not_found' };
  const hit = usableCache(cached, { source, force: opts.force, now });
  if (hit) return { status: 'ok', stats: hit.stats, cached: true };

  if (!token) {
    log('missing GITHUB_TOKEN');
    return { status: 'error', message: MESSAGES.unavailable };
  }
  if (source === 'public' && appQuota && appQuota.remaining < LOW_QUOTA && appQuota.resetAt > now.getTime()) {
    return { status: 'queued', retryAfter: secondsUntil(appQuota.resetAt / 1000, now) };
  }

  try {
    const stats = await compute(token, login, source, now);
    if (!wouldDowngrade(cached, source, now)) {
      try {
        await writeCached(env.DB, stats, now);
      } catch {
        log('cache write failed');
      }
    }
    return { status: 'ok', stats, cached: false };
  } catch (error) {
    return toResult(error, source, now);
  }
}

async function compute(token: string, login: string, source: WrappedStats['source'], now: Date): Promise<WrappedStats> {
  const range = yearRange(WRAPPED_YEAR, now);
  const { data, errors } = await graphql<MainData>(token, MAIN_QUERY, { login, from: range.from, to: range.to }, now);
  rememberQuota(source, data?.rateLimit);

  // Con el token de la persona, el Wrapped tiene que ser de esa misma persona.
  if (source === 'private' && data?.viewer?.login?.toLowerCase() !== login.toLowerCase()) throw new WrappedFailure('mismatch');

  const user = data?.user;
  if (!user) {
    if (errors.some((e) => e.type === 'NOT_FOUND')) throw new WrappedFailure('not_found');
    throw new GitHubError('bad_response');
  }
  if (!user.contributionsCollection?.contributionCalendar) throw new GitHubError('bad_response');
  if (isLow(data.rateLimit, LOW_QUOTA)) throw new GitHubError('rate_limited', secondsUntil(data.rateLimit?.resetAt, now));

  const sample = await fetchCommitSample(token, user.id, user.contributionsCollection.commitContributionsByRepository, range, now, LOW_QUOTA);
  rememberQuota(source, sample.rate);
  return buildStats({ user, source, range, commits: sample.commits, now });
}

function toResult(error: unknown, source: WrappedStats['source'], now: Date): WrappedResult {
  if (error instanceof WrappedFailure) {
    return error.kind === 'not_found' ? { status: 'not_found' } : { status: 'error', message: MESSAGES.mismatch };
  }
  if (error instanceof GitHubError) {
    log(error.kind);
    if (error.kind === 'rate_limited') {
      const retryAfter = error.retryAfter ?? 60;
      if (source === 'public') appQuota = { remaining: 0, resetAt: now.getTime() + retryAfter * 1000 };
      return { status: 'queued', retryAfter };
    }
    if (error.kind === 'unauthorized' && source === 'private') return { status: 'error', message: MESSAGES.expired };
    return { status: 'error', message: MESSAGES.unavailable };
  }
  log('unexpected failure');
  return { status: 'error', message: MESSAGES.unknown };
}
