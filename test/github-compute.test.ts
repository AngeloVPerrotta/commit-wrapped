import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentStreak, dayIndexOf, daysInYear } from '../src/shared/stats';
import { WRAPPED_VERSION, type WrappedStats } from '../src/shared/wrapped';
import { usableCache, wouldDowngrade, type CachedWrapped } from '../src/worker/github/cache';
import { GitHubError, graphql, secondsUntil } from '../src/worker/github/client';
import { buildBreakdown, buildCrew, buildDays, buildStats, isPerson, languageShares, topPublicRepos } from '../src/worker/github/compute';
import { allocate, fetchCommitSample, MAX_HISTORY_QUERIES, pickHistoryRepos } from '../src/worker/github/history';
import { historyQuery, MAIN_QUERY } from '../src/worker/github/queries';
import type { HistoryCommitNode, SampledCommit } from '../src/worker/github/types';
import { yearRange } from '../src/worker/github/year';
import { APP_TOKEN, githubMock, historyData, json, mainData, NOW, PRIVATE_REPO, REPO_COMMITS } from './fixtures/github';

const range = yearRange(2026, NOW);
const commitsOf = (repo: string): SampledCommit[] => (REPO_COMMITS[repo] ?? []).map((c) => ({ ...c, repo }));

afterEach(() => vi.unstubAllGlobals());

describe('rango del año', () => {
  it('va del 1/1 hasta ahora, en UTC', () => {
    expect(range).toEqual({
      year: 2026,
      from: '2026-01-01T00:00:00Z',
      to: '2026-11-27T15:00:00Z',
      through: '2026-11-27',
      throughIndex: 330,
      dayCount: 365,
    });
  });
  it('se corta el 31/12 y no empieza antes del 1/1', () => {
    expect(yearRange(2026, new Date('2027-02-01T00:00:00Z'))).toMatchObject({ to: '2026-12-31T23:59:59Z', through: '2026-12-31', throughIndex: 364 });
    expect(yearRange(2026, new Date('2025-12-30T00:00:00Z'))).toMatchObject({ to: '2026-01-01T00:00:00Z', throughIndex: 0 });
  });
  it('sabe de años bisiestos', () => {
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2028)).toBe(366);
    expect(dayIndexOf(2026, '2026-03-14')).toBe(72);
    expect(dayIndexOf(2026, '2025-12-31')).toBe(-1);
  });
});

describe('rachas', () => {
  it('la racha actual termina en el último día, o en el anterior si hoy todavía no hay nada', () => {
    expect(currentStreak([1, 1, 1, 0, 0], 2)).toBe(3);
    expect(currentStreak([1, 1, 1, 0, 0], 3)).toBe(3);
    expect(currentStreak([1, 1, 1, 0, 0], 4)).toBe(0);
    expect(currentStreak([0, 1, 2, 3], 3)).toBe(3);
    expect(currentStreak([], 0)).toBe(0);
  });
});

describe('calendario', () => {
  it('da 365 valores y deja en 0 lo que queda fuera del rango', () => {
    const days = buildDays(mainData().user!.contributionsCollection.contributionCalendar, range);
    expect(days).toHaveLength(365);
    expect(days.reduce((a, b) => a + b, 0)).toBe(70);
    expect(days[331]).toBe(0); // el 28/11 viene con 9 pero es futuro
    expect(days.slice(331).every((d) => d === 0)).toBe(true);
  });
});

describe('totales por tipo', () => {
  it('con el token público, lo privado llega como restringido', () => {
    expect(buildBreakdown(mainData().user!.contributionsCollection)).toEqual({ commits: 38, pullRequests: 6, reviews: 6, issues: 3, private: 17 });
  });
  it('con el token de la persona, lo de repos privados pasa a ser una sola cantidad', () => {
    expect(buildBreakdown(mainData({ withPrivate: true }).user!.contributionsCollection)).toEqual({
      commits: 38,
      pullRequests: 6,
      reviews: 6,
      issues: 3,
      private: 17,
    });
  });
});

describe('totales por tipo si GitHub no lista los repos privados', () => {
  const c = mainData({ withPrivate: true, hidePrivateRepos: true }).user!.contributionsCollection;
  it('con el token de la persona, lo que no está en repos públicos se cuenta como privado', () => {
    expect(buildBreakdown(c, { inferPrivate: true })).toEqual({ commits: 38, pullRequests: 6, reviews: 6, issues: 3, private: 17 });
  });
  it('con el token público no se infiere nada', () => {
    expect(buildBreakdown(c).private).toBe(2);
  });
  it('si la lista puede estar cortada (100 repos), solo cuenta los marcados como privados', () => {
    const many = Array.from({ length: 100 }, (_, i) => ({ repository: { nameWithOwner: `o/r${i}`, isPrivate: false }, contributions: { totalCount: 1 } }));
    const truncated = { ...c, totalCommitContributions: 500, commitContributionsByRepository: many };
    expect(buildBreakdown(truncated, { inferPrivate: true }).commits).toBe(500);
  });
});

describe('lenguajes y repos', () => {
  it('pondera por commits y redondea la proporción', () => {
    expect(languageShares(mainData().user!.contributionsCollection.commitContributionsByRepository)).toEqual([
      { name: 'TypeScript', color: '#3178c6', share: 0.857 },
      { name: 'Shell', color: '#89e051', share: 0.143 },
    ]);
  });
  it('el lenguaje de un repo privado no aparece, ni siquiera con el token de la persona', () => {
    const repos = mainData({ withPrivate: true }).user!.contributionsCollection.commitContributionsByRepository;
    expect(languageShares(repos).map((l) => l.name)).toEqual(['TypeScript', 'Shell']);
    expect(languageShares(repos, true).map((l) => l.name)).toEqual(['TypeScript', 'Rust', 'Shell']);
  });
  it('descarta colores que no son hex', () => {
    const repos = mainData().user!.contributionsCollection.commitContributionsByRepository.map((r) => ({
      ...r,
      repository: { ...r.repository, primaryLanguage: r.repository.primaryLanguage && { ...r.repository.primaryLanguage, color: 'red;background:url(x)' } },
    }));
    expect(languageShares(repos).every((l) => l.color === null)).toBe(true);
  });
  it('los repos con más commits son solo públicos', () => {
    const repos = mainData({ withPrivate: true }).user!.contributionsCollection.commitContributionsByRepository;
    expect(topPublicRepos(repos)).toEqual([
      { name: 'octo-dev/pixel-engine', commits: 22 },
      { name: 'friends-org/shared-ui', commits: 8 },
      { name: 'octo-dev/dotfiles', commits: 5 },
      { name: 'octo-dev/notes', commits: 3 },
    ]);
    expect(pickHistoryRepos(repos).map((r) => r.nameWithOwner)).not.toContain(PRIVATE_REPO);
  });
});

describe('crew', () => {
  const commits = [...commitsOf('octo-dev/pixel-engine'), ...commitsOf('friends-org/shared-ui'), ...commitsOf('octo-dev/dotfiles')];

  it('suma reviews en las dos direcciones y coautorías × 2, sin la persona, bots ni IA', () => {
    const crew = buildCrew('octo-dev', mainData({ withPrivate: true }).user!.contributionsCollection, commits);
    expect(crew).toEqual([
      { login: 'lint-lord', avatarUrl: 'https://github.com/lint-lord.png', reviews: 0, coauthored: 2, score: 4 },
      { login: 'pixel-pal', avatarUrl: 'https://avatars.example/pixel-pal', reviews: 3, coauthored: 0, score: 3 },
      { login: 'rubber-duck', avatarUrl: 'https://github.com/rubber-duck.png', reviews: 2, coauthored: 0, score: 2 },
    ]);
  });
  it('nunca incluye a alguien que solo aparece en repos privados', () => {
    const crew = buildCrew('octo-dev', mainData({ withPrivate: true }).user!.contributionsCollection, []);
    expect(crew.map((m) => m.login)).not.toContain('hidden-partner');
  });
  it('reconoce bots y herramientas', () => {
    expect(isPerson('pixel-pal', 'User')).toBe(true);
    expect(isPerson('dependabot[bot]')).toBe(false);
    expect(isPerson('renovate')).toBe(false);
    expect(isPerson('github-actions')).toBe(false);
    expect(isPerson('Copilot')).toBe(false);
    expect(isPerson('devin-ai-integration')).toBe(false);
    expect(isPerson('some-app', 'Bot')).toBe(false);
  });
});

describe('estadísticas completas', () => {
  it('arma el objeto del contrato', () => {
    const user = mainData().user!;
    const commits = [...commitsOf('octo-dev/pixel-engine'), ...commitsOf('octo-dev/dotfiles')];
    const stats: WrappedStats = buildStats({ user, source: 'public', range, commits, now: NOW });
    expect(stats).toMatchObject({
      version: WRAPPED_VERSION,
      year: 2026,
      login: 'octo-dev',
      name: 'Octo Dev',
      source: 'public',
      computedAt: '2026-11-27T15:00:00.000Z',
      through: '2026-11-27',
      total: 70,
      streak: { longest: 20, current: 5 },
      busiestDay: { date: '2026-03-14', count: 25 },
      noTokenDays: 305,
    });
    expect(stats.days).toHaveLength(365);
    expect(stats.weekHourUtc).toHaveLength(168);
    expect(stats.ai.sampled).toBe(16);
    expect(stats.messages.sampled).toBe(16);
  });
});

describe('reparto de la muestra de commits', () => {
  it('los repos chicos se llevan todo y el resto se reparte parejo', () => {
    expect(allocate([400, 50, 30, 10, 5, 5], 500)).toEqual([400, 50, 30, 10, 5, 5]);
    expect(allocate([1000, 1000], 500)).toEqual([250, 250]);
    expect(allocate([10, 1000, 1000], 500)).toEqual([10, 245, 245]);
    expect(allocate([5, 5, 5], 7).reduce((a, b) => a + b, 0)).toBe(7);
    expect(allocate([3, 2], 100)).toEqual([3, 2]);
  });

  it('pagina repos grandes y respeta el tope de consultas', async () => {
    const big: HistoryCommitNode[] = Array.from({ length: 900 }, (_, i) => ({
      oid: `b${i}`,
      authoredDate: '2026-05-01T12:00:00Z',
      message: `step ${i}`,
    }));
    const repos = [{ repository: { nameWithOwner: 'octo-dev/huge', isPrivate: false }, contributions: { totalCount: 900 } }];
    const { calls, fetchMock } = githubMock(
      () => json({}),
      (call) => json(historyData(call.variables, { 'octo-dev/huge': big })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchCommitSample(APP_TOKEN, 'U_octo', repos, range, NOW, 200);
    expect(result.queries).toBe(MAX_HISTORY_QUERIES);
    expect(result.commits).toHaveLength(500);
    expect(calls.map((c) => c.variables.f0)).toEqual([100, 100, 100, 100, 100]);
    expect(calls[1]?.variables.a0).toBe('100');
  });

  it('una sola consulta alcanza cuando los repos son chicos, y se saltea un repo que falla', async () => {
    const repos = mainData().user!.contributionsCollection.commitContributionsByRepository.concat([
      { repository: { nameWithOwner: 'octo-dev/gone', isPrivate: false }, contributions: { totalCount: 1 } },
    ]);
    const { calls, fetchMock } = githubMock(() => json({}));
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchCommitSample(APP_TOKEN, 'U_octo', repos, range, NOW, 200);
    expect(calls).toHaveLength(1);
    expect(result.commits).toHaveLength(21); // 12 + (6 − 1 duplicado del fork) + 4 + 0, y el repo borrado no rompe nada
    expect(calls[0]?.variables).toMatchObject({ id: 'U_octo', since: '2026-01-01T00:00:00Z', until: '2026-11-27T15:00:00Z', f0: 22, f1: 8 });
  });

  it('deja de paginar si la cuota queda baja, y sigue con lo que tiene si GitHub falla', async () => {
    const big: HistoryCommitNode[] = Array.from({ length: 300 }, (_, i) => ({ oid: `b${i}`, authoredDate: '2026-05-01T12:00:00Z', message: 'x' }));
    const repos = [{ repository: { nameWithOwner: 'octo-dev/huge', isPrivate: false }, contributions: { totalCount: 300 } }];
    let n = 0;
    const { fetchMock } = githubMock(
      () => json({}),
      (call) => (n++ === 0 ? json(historyData(call.variables, { 'octo-dev/huge': big }, 150)) : new Response('', { status: 502 })),
    );
    vi.stubGlobal('fetch', fetchMock);
    const low = await fetchCommitSample(APP_TOKEN, 'U_octo', repos, range, NOW, 200);
    expect(low).toMatchObject({ queries: 1 });
    expect(low.commits).toHaveLength(100);

    n = 1;
    const failed = await fetchCommitSample(APP_TOKEN, 'U_octo', repos, range, NOW, 200);
    expect(failed.commits).toHaveLength(0);
  });
});

describe('consultas', () => {
  it('la principal pide la cuota y todo lo que usa el cálculo', () => {
    for (const field of ['rateLimit { cost remaining resetAt }', 'viewer { login }', 'restrictedContributionsCount', 'isPrivate', 'primaryLanguage { name color }', 'latestReviews'])
      expect(MAIN_QUERY).toContain(field);
  });
  it('la de commits usa variables por repo (sin nombres pegados en el texto)', () => {
    const q = historyQuery(2);
    expect(q).toContain('r0: repository(owner: $o0, name: $n0)');
    expect(q).toContain('r1: repository(owner: $o1, name: $n1)');
    expect(q).toContain('history(first: $f1, after: $a1, author: { id: $id }, since: $since, until: $until)');
  });
});

describe('cliente GraphQL', () => {
  it('espera como mínimo 30 segundos', () => {
    expect(secondsUntil('2026-11-27T15:00:10Z', NOW)).toBe(30);
    expect(secondsUntil('2026-11-27T15:10:00Z', NOW)).toBe(600);
    expect(secondsUntil(null, NOW)).toBe(30);
  });
  it('manda el token solo en Authorization y se identifica como commit-wrapped', async () => {
    const { calls, fetchMock } = githubMock(() => json({ data: { ok: true } }));
    vi.stubGlobal('fetch', fetchMock);
    await graphql(APP_TOKEN, 'query Wrapped { ok }', { login: 'octo-dev' }, NOW);
    expect(calls[0]?.url).toBe('https://api.github.com/graphql');
    expect(calls[0]?.headers.authorization).toBe(`Bearer ${APP_TOKEN}`);
    expect(calls[0]?.headers['user-agent']).toBe('commit-wrapped');
    expect(JSON.stringify(calls[0]?.variables)).not.toContain(APP_TOKEN);
  });
  it('clasifica los límites y los errores sin filtrar el token', async () => {
    const cases: [Response, string, number | undefined][] = [
      [json({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }, { headers: { 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 900) } }), 'rate_limited', 900],
      [new Response('You have exceeded a secondary rate limit', { status: 403, headers: { 'retry-after': '120' } }), 'rate_limited', 120],
      [new Response('', { status: 429 }), 'rate_limited', 60],
      [new Response('nope', { status: 403 }), 'forbidden', undefined],
      [new Response('', { status: 401 }), 'unauthorized', undefined],
      [new Response('', { status: 502 }), 'unavailable', undefined],
      [new Response('not json', { status: 200 }), 'bad_response', undefined],
    ];
    for (const [response, kind, retryAfter] of cases) {
      vi.stubGlobal('fetch', async () => response);
      const error = await graphql(APP_TOKEN, 'query Wrapped { ok }', {}, NOW).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(GitHubError);
      expect((error as GitHubError).kind).toBe(kind);
      expect((error as GitHubError).retryAfter).toBe(retryAfter);
      expect(String((error as Error).message)).not.toContain(APP_TOKEN);
    }
  });
});

describe('reglas de la caché', () => {
  const stats = { version: WRAPPED_VERSION } as WrappedStats;
  const hours = (h: number) => NOW.getTime() - h * 3_600_000;
  const row = (source: 'public' | 'private', ageHours: number): CachedWrapped => ({ source, stats, computedAt: hours(ageHours), hidden: false });

  it('sirve lo de menos de 24 h y, si es privado, hasta 7 días también en pedidos públicos', () => {
    expect(usableCache(row('public', 23), { source: 'public', now: NOW })).not.toBeNull();
    expect(usableCache(row('public', 25), { source: 'public', now: NOW })).toBeNull();
    expect(usableCache(row('private', 6 * 24), { source: 'public', now: NOW })).not.toBeNull();
    expect(usableCache(row('private', 8 * 24), { source: 'public', now: NOW })).toBeNull();
  });
  it('un pedido con token solo acepta un privado reciente', () => {
    expect(usableCache(row('public', 1), { source: 'private', now: NOW })).toBeNull();
    expect(usableCache(row('private', 1), { source: 'private', now: NOW })).not.toBeNull();
    expect(usableCache(row('private', 25), { source: 'private', now: NOW })).toBeNull();
  });
  it('force recalcula y un público nunca pisa un privado reciente', () => {
    expect(usableCache(row('public', 1), { source: 'public', force: true, now: NOW })).toBeNull();
    expect(wouldDowngrade(row('private', 3 * 24), 'public', NOW)).toBe(true);
    expect(wouldDowngrade(row('private', 8 * 24), 'public', NOW)).toBe(false);
    expect(wouldDowngrade(row('public', 1), 'public', NOW)).toBe(false);
    expect(wouldDowngrade(row('private', 1), 'private', NOW)).toBe(false);
  });
});
