// Cliente mínimo de la API GraphQL de GitHub.
// El token solo viaja en el encabezado Authorization: nunca aparece en errores ni en logs.
import type { RateLimit } from './types';

export const GITHUB_GRAPHQL_URL = 'https://api.github.com/graphql';
const USER_AGENT = 'commit-wrapped';
const TIMEOUT_MS = 25_000;
/** Lo mínimo que se hace esperar a alguien en la fila. */
export const MIN_RETRY_SECONDS = 30;

export type GitHubErrorKind = 'rate_limited' | 'unauthorized' | 'forbidden' | 'unavailable' | 'bad_response';

/** Error ya clasificado. El mensaje es interno y nunca incluye el token ni la respuesta cruda. */
export class GitHubError extends Error {
  constructor(
    readonly kind: GitHubErrorKind,
    readonly retryAfter?: number,
  ) {
    super(`github: ${kind}`);
    this.name = 'GitHubError';
  }
}

export interface GraphQLErrorItem {
  type?: string;
  message?: string;
  path?: (string | number)[];
}

export interface GraphQLResponse<T> {
  data: T | null;
  errors: GraphQLErrorItem[];
}

/** Segundos hasta `resetAt` (ISO o epoch en segundos), con un mínimo de 30. */
export function secondsUntil(reset: string | number | null | undefined, now: Date): number {
  const ms = typeof reset === 'number' ? reset * 1000 : reset ? Date.parse(reset) : NaN;
  const seconds = Number.isFinite(ms) ? Math.ceil((ms - now.getTime()) / 1000) : 0;
  return Math.max(MIN_RETRY_SECONDS, seconds);
}

function retryAfterFrom(headers: Headers, now: Date): number {
  const retry = Number(headers.get('retry-after'));
  if (Number.isFinite(retry) && retry > 0) return Math.max(MIN_RETRY_SECONDS, Math.ceil(retry));
  const reset = Number(headers.get('x-ratelimit-reset'));
  return Number.isFinite(reset) && reset > 0 ? secondsUntil(reset, now) : 60;
}

export async function graphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
  now: Date,
): Promise<GraphQLResponse<T>> {
  let res: Response;
  try {
    res = await fetch(GITHUB_GRAPHQL_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new GitHubError('unavailable');
  }

  if (res.status === 401) throw new GitHubError('unauthorized');
  if (res.status === 403 || res.status === 429) {
    const text = await res.text().catch(() => '');
    const limited =
      res.status === 429 || res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after') || /rate limit/i.test(text);
    if (limited) throw new GitHubError('rate_limited', retryAfterFrom(res.headers, now));
    throw new GitHubError('forbidden');
  }
  if (!res.ok) throw new GitHubError('unavailable');

  let body: { data?: T | null; errors?: GraphQLErrorItem[] };
  try {
    body = (await res.json()) as typeof body;
  } catch {
    throw new GitHubError('bad_response');
  }
  const errors = Array.isArray(body.errors) ? body.errors : [];
  if (errors.some((e) => e.type === 'RATE_LIMITED' || /rate limit/i.test(e.message ?? ''))) {
    throw new GitHubError('rate_limited', retryAfterFrom(res.headers, now));
  }
  return { data: body.data ?? null, errors };
}

/** Lo que dejó la última respuesta, para decidir si seguir o mandar a la fila. */
export const isLow = (rate: RateLimit | null | undefined, threshold: number): boolean =>
  !!rate && typeof rate.remaining === 'number' && rate.remaining < threshold;
