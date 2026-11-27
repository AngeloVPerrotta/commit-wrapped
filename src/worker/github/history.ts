// Muestra de commits de los repos públicos principales: hasta ~500 commits en pocas consultas de 1 punto.
import { GitHubError, graphql, isLow } from './client';
import { historyQuery } from './queries';
import type { HistoryData, HistoryRepoNode, RateLimit, RepoContributions, SampledCommit } from './types';
import type { YearRange } from './year';

export const MAX_HISTORY_REPOS = 8;
export const MAX_SAMPLED_COMMITS = 500;
/** Tope de costo: como mucho estas consultas extra (1 punto cada una). */
export const MAX_HISTORY_QUERIES = 5;
const PAGE_SIZE = 100;

/**
 * Reparte `budget` entre repos con capacidad `capacities` («llenado por niveles»):
 * los repos chicos se llevan todo lo suyo y el resto se divide en partes iguales.
 */
export function allocate(capacities: readonly number[], budget: number): number[] {
  const out = new Array<number>(capacities.length).fill(0);
  let left = Math.max(0, Math.floor(budget));
  const order = capacities.map((cap, i) => ({ cap: Math.max(0, Math.floor(cap)), i })).sort((a, b) => a.cap - b.cap);
  let remaining = order.length;
  for (const { cap, i } of order) {
    const take = Math.min(cap, Math.floor(left / remaining));
    out[i] = take;
    left -= take;
    remaining--;
  }
  // Lo que sobró por redondeo va a los repos más grandes que todavía tienen lugar.
  for (let k = order.length - 1; k >= 0 && left > 0; k--) {
    const { cap, i } = order[k]!;
    if ((out[i] ?? 0) < cap) {
      out[i] = (out[i] ?? 0) + 1;
      left--;
    }
  }
  return out;
}

/** Los repos públicos con más commits de la persona. Nunca uno privado. */
export function pickHistoryRepos(repos: readonly RepoContributions[], limit = MAX_HISTORY_REPOS) {
  return (repos ?? [])
    .filter((r) => r?.repository && !r.repository.isPrivate && r.repository.nameWithOwner?.includes('/') && (r.contributions?.totalCount ?? 0) > 0)
    .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount)
    .slice(0, limit)
    .map((r) => {
      const [owner = '', name = ''] = (r.repository.nameWithOwner as string).split('/');
      return { nameWithOwner: r.repository.nameWithOwner as string, owner, name, estimate: r.contributions.totalCount };
    });
}

interface Cursor {
  nameWithOwner: string;
  owner: string;
  name: string;
  estimate: number;
  fetched: number;
  after: string | null;
  done: boolean;
}

export interface HistoryResult {
  commits: SampledCommit[];
  queries: number;
  cost: number;
  /** Cuota que dejó la última consulta, si hubo alguna. */
  rate: RateLimit | null;
}

/**
 * Pide los commits por rondas: cada ronda es una sola consulta con un alias por repo.
 * Corta al llegar a ~500 commits, al tope de consultas o si la cuota queda baja.
 * Si un repo falla (timeout, SAML, borrado) se saltea sin romper el Wrapped.
 */
export async function fetchCommitSample(
  token: string,
  userId: string,
  repos: readonly RepoContributions[],
  range: YearRange,
  now: Date,
  lowQuota: number,
): Promise<HistoryResult> {
  const cursors: Cursor[] = pickHistoryRepos(repos).map((r) => ({ ...r, fetched: 0, after: null, done: false }));
  const commits: SampledCommit[] = [];
  const seen = new Set<string>();
  let queries = 0;
  let cost = 0;
  let rate: RateLimit | null = null;

  while (queries < MAX_HISTORY_QUERIES) {
    const live = cursors.filter((c) => !c.done);
    const left = MAX_SAMPLED_COMMITS - commits.length;
    if (!live.length || left <= 0) break;
    const alloc = allocate(
      live.map((c) => Math.max(1, c.estimate - c.fetched)),
      left,
    );
    const batch = live.map((c, i) => ({ c, first: Math.min(PAGE_SIZE, alloc[i] ?? 0) })).filter((b) => b.first > 0);
    if (!batch.length) break;

    const variables: Record<string, unknown> = { id: userId, since: range.from, until: range.to };
    batch.forEach(({ c, first }, i) => Object.assign(variables, { [`o${i}`]: c.owner, [`n${i}`]: c.name, [`f${i}`]: first, [`a${i}`]: c.after }));
    let data: HistoryData | null;
    try {
      ({ data } = await graphql<HistoryData>(token, historyQuery(batch.length), variables, now));
    } catch (error) {
      // Sin cuota: que la persona espere en la fila. Cualquier otra falla: seguimos con lo que hay.
      if (error instanceof GitHubError && error.kind === 'rate_limited') throw error;
      break;
    }
    queries++;
    cost += data?.rateLimit?.cost ?? 1;
    rate = data?.rateLimit ?? rate;

    batch.forEach(({ c }, i) => {
      const repo = data?.[`r${i}`] as HistoryRepoNode | null | undefined;
      const history = repo && !repo.isPrivate ? repo.defaultBranchRef?.target?.history : undefined;
      if (!history) {
        c.done = true;
        return;
      }
      const nodes = history.nodes ?? [];
      for (const node of nodes) {
        if (!node?.oid || seen.has(node.oid) || commits.length >= MAX_SAMPLED_COMMITS) continue;
        seen.add(node.oid);
        commits.push({ oid: node.oid, repo: c.nameWithOwner, authoredDate: node.authoredDate, message: node.message ?? '' });
      }
      c.fetched += nodes.length;
      c.estimate = history.totalCount;
      c.after = history.pageInfo?.endCursor ?? null;
      c.done = !history.pageInfo?.hasNextPage || nodes.length === 0 || !c.after;
    });

    if (isLow(data?.rateLimit, lowQuota)) break;
  }
  return { commits, queries, cost, rate };
}
