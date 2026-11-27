import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WRAPPED_VERSION } from '../src/shared/wrapped';
import type { Bindings } from '../src/worker/env';
import { getWrapped, resetQuotaMemory, resetRequestMemory } from '../src/worker/github';
import { createTestD1, type TestD1 } from './fixtures/d1';
import {
  APP_TOKEN,
  githubMock,
  json,
  mainData,
  NOW,
  PRIVATE_FRIEND,
  PRIVATE_MESSAGE,
  PRIVATE_REPO,
  USER_TOKEN,
  type MainOptions,
} from './fixtures/github';

let d1: TestD1;
let env: Bindings;
let logs: string[];

const hoursLater = (h: number) => new Date(NOW.getTime() + h * 3_600_000);

function mockGitHub(main: MainOptions = {}) {
  const mock = githubMock(() => json({ data: mainData(main) }));
  vi.stubGlobal('fetch', mock.fetchMock);
  return mock;
}

beforeEach(async () => {
  resetQuotaMemory();
  resetRequestMemory();
  d1 = await createTestD1();
  env = { DB: d1.db, GITHUB_TOKEN: APP_TOKEN, SITE_ORIGIN: 'https://commitwrapped.xyz', AUTHOR_URL: '', REPO_URL: '' } as unknown as Bindings;
  logs = [];
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logs.push(args.map(String).join(' ')));
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('getWrapped con datos públicos', () => {
  it('calcula todo con dos consultas y lo guarda con el login en minúsculas', async () => {
    const { calls } = mockGitHub();
    const result = await getWrapped(env, 'Octo-Dev', { now: NOW });
    if (result.status !== 'ok') throw new Error(result.status);
    expect(result.cached).toBe(false);
    const s = result.stats;
    expect(s).toMatchObject({
      version: WRAPPED_VERSION,
      year: 2026,
      login: 'octo-dev',
      source: 'public',
      through: '2026-11-27',
      total: 70,
      breakdown: { commits: 38, pullRequests: 6, reviews: 6, issues: 3, private: 17 },
      streak: { longest: 20, current: 5 },
      busiestDay: { date: '2026-03-14', count: 25 },
      noTokenDays: 305,
      languages: [
        { name: 'TypeScript', color: '#3178c6', share: 0.857 },
        { name: 'Shell', color: '#89e051', share: 0.143 },
      ],
      ai: { sampled: 21, coauthored: 5, byTool: { claude: 2, copilot: 1, cursor: 1, devin: 1, other: 1 } },
      messages: { sampled: 21, fixCount: 4, topWord: 'renderer', honest: { message: 'no sé por qué funciona!!!', repo: 'octo-dev/dotfiles' } },
    });
    expect(s.days).toHaveLength(365);
    expect(s.weekHourUtc).toHaveLength(168);
    expect(s.crew.map((m) => [m.login, m.score])).toEqual([
      ['lint-lord', 4],
      ['pixel-pal', 3],
      ['rubber-duck', 2],
    ]);

    expect(calls).toHaveLength(2);
    expect(calls[0]?.variables).toEqual({ login: 'Octo-Dev', from: '2026-01-01T00:00:00Z', to: '2026-11-27T15:00:00Z' });
    expect(calls.every((c) => c.headers.authorization === `Bearer ${APP_TOKEN}` && c.headers['user-agent'] === 'commit-wrapped')).toBe(true);

    const rows = d1.rows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ login: 'octo-dev', year: 2026, source: 'public', computed_at: NOW.getTime(), hidden: 0 });
  });

  it('usa la caché durante 24 h y después recalcula', async () => {
    const { calls } = mockGitHub();
    await getWrapped(env, 'octo-dev', { now: NOW });
    const again = await getWrapped(env, 'OCTO-DEV', { now: hoursLater(23) });
    expect(again).toMatchObject({ status: 'ok', cached: true });
    expect(calls).toHaveLength(2);
    const later = await getWrapped(env, 'octo-dev', { now: hoursLater(25) });
    expect(later).toMatchObject({ status: 'ok', cached: false });
    expect(calls).toHaveLength(4);
  });

  it('force recalcula aunque haya caché', async () => {
    const { calls } = mockGitHub();
    await getWrapped(env, 'octo-dev', { now: NOW });
    expect(await getWrapped(env, 'octo-dev', { now: hoursLater(1), force: true })).toMatchObject({ status: 'ok', cached: false });
    expect(calls).toHaveLength(4);
  });

  it('descarta la caché de otra versión del formato', async () => {
    const { calls } = mockGitHub();
    d1.exec(`INSERT INTO wrapped (login, year, source, stats_json, computed_at) VALUES ('octo-dev', 2026, 'private', '{"version":0,"year":2026}', ${NOW.getTime()})`);
    const result = await getWrapped(env, 'octo-dev', { now: NOW });
    expect(result).toMatchObject({ status: 'ok', cached: false });
    expect(calls).toHaveLength(2);
    expect(d1.rows()[0]).toMatchObject({ source: 'public' });
  });

  it('sigue andando si D1 falla', async () => {
    mockGitHub();
    d1.failNext();
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toMatchObject({ status: 'ok', cached: false });
    expect(logs.join('\n')).toContain('cache read failed');
  });
});

describe('getWrapped con el token de la persona', () => {
  it('suma lo privado solo como cantidades', async () => {
    const { calls } = mockGitHub({ withPrivate: true, viewer: 'octo-dev' });
    const result = await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW });
    if (result.status !== 'ok') throw new Error(result.status);
    expect(result.stats.source).toBe('private');
    expect(result.stats.breakdown.private).toBe(17);
    expect(result.stats.topRepos.map((r) => r.name)).not.toContain(PRIVATE_REPO);

    const everything = JSON.stringify(result.stats) + JSON.stringify(d1.rows());
    for (const secret of [PRIVATE_REPO, 'secret-ledger', PRIVATE_FRIEND, PRIVATE_MESSAGE, USER_TOKEN, APP_TOKEN]) expect(everything).not.toContain(secret);
    // Ni siquiera se piden los commits del repo privado.
    expect(JSON.stringify(calls.map((c) => c.variables))).not.toContain('secret-ledger');
    expect(calls.every((c) => c.headers.authorization === `Bearer ${USER_TOKEN}`)).toBe(true);
    expect(logs.join('\n')).not.toContain(USER_TOKEN);
  });

  it('cuenta lo privado aunque GitHub no liste los repos privados', async () => {
    mockGitHub({ withPrivate: true, hidePrivateRepos: true, viewer: 'octo-dev' });
    const result = await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW });
    expect(result).toMatchObject({ status: 'ok', stats: { total: 70, breakdown: { commits: 38, pullRequests: 6, reviews: 6, issues: 3, private: 17 } } });
  });

  it('rechaza un token de otra cuenta sin guardar nada', async () => {
    mockGitHub({ withPrivate: true, viewer: 'someone-else' });
    const result = await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW });
    expect(result).toEqual({ status: 'error', message: 'This GitHub session belongs to a different account.' });
    expect(d1.rows()).toHaveLength(0);
  });

  it('el privado reciente se muestra en pedidos públicos y no se pisa con uno público', async () => {
    mockGitHub({ withPrivate: true, viewer: 'octo-dev' });
    await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW });

    const { calls } = mockGitHub();
    const publicHit = await getWrapped(env, 'octo-dev', { now: hoursLater(3 * 24) });
    expect(publicHit).toMatchObject({ status: 'ok', cached: true, stats: { source: 'private' } });
    expect(calls).toHaveLength(0);

    const forced = await getWrapped(env, 'octo-dev', { now: hoursLater(3 * 24), force: true });
    expect(forced).toMatchObject({ status: 'ok', cached: false, stats: { source: 'public' } });
    expect(d1.rows()[0]).toMatchObject({ source: 'private', computed_at: NOW.getTime() });
  });

  it('pasados 7 días, el público recalcula y reemplaza al privado', async () => {
    mockGitHub({ withPrivate: true, viewer: 'octo-dev' });
    await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW });
    mockGitHub();
    expect(await getWrapped(env, 'octo-dev', { now: hoursLater(8 * 24) })).toMatchObject({ status: 'ok', cached: false, stats: { source: 'public' } });
    expect(d1.rows()[0]).toMatchObject({ source: 'public' });
  });

  it('un pedido con token recalcula sobre un público y lo reemplaza', async () => {
    mockGitHub();
    await getWrapped(env, 'octo-dev', { now: NOW });
    mockGitHub({ withPrivate: true, viewer: 'Octo-Dev' });
    expect(await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: hoursLater(1) })).toMatchObject({ status: 'ok', stats: { source: 'private' } });
    expect(d1.rows()[0]).toMatchObject({ source: 'private' });
  });

  it('si el token venció, lo dice sin mostrar el token', async () => {
    vi.stubGlobal('fetch', async () => new Response('Bad credentials', { status: 401 }));
    const result = await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW });
    expect(result).toEqual({ status: 'error', message: 'Your GitHub session expired. Please connect again.' });
    expect(JSON.stringify(result) + logs.join('\n')).not.toContain(USER_TOKEN);
  });
});

describe('getWrapped cuando algo sale mal', () => {
  it('not_found para usuarios que no existen, organizaciones y logins inválidos', async () => {
    const fetchMock = vi.fn(async () =>
      json({ data: { rateLimit: { cost: 1, remaining: 4000, resetAt: '2026-11-27T16:00:00Z' }, viewer: null, user: null }, errors: [{ type: 'NOT_FOUND', path: ['user'] }] }),
    );
    vi.stubGlobal('fetch', fetchMock);
    expect(await getWrapped(env, 'some-org', { now: NOW })).toEqual({ status: 'not_found' });
    expect(await getWrapped(env, '-bad-', { now: NOW })).toEqual({ status: 'not_found' });
    expect(await getWrapped(env, 'a'.repeat(40), { now: NOW })).toEqual({ status: 'not_found' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('recuerda los inexistentes por una hora para no gastar cuota', async () => {
    const fetchMock = vi.fn(async () =>
      json({ data: { rateLimit: { cost: 1, remaining: 4000, resetAt: '2026-11-27T16:00:00Z' }, viewer: null, user: null }, errors: [{ type: 'NOT_FOUND', path: ['user'] }] }),
    );
    vi.stubGlobal('fetch', fetchMock);
    for (let i = 0; i < 5; i++) expect(await getWrapped(env, 'Nadie-Existe', { now: NOW })).toEqual({ status: 'not_found' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await getWrapped(env, 'nadie-existe', { now: hoursLater(2) });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('une los pedidos públicos simultáneos del mismo login en un solo cálculo', async () => {
    const mock = mockGitHub();
    const results = await Promise.all([1, 2, 3, 4].map(() => getWrapped(env, 'octo-dev', { now: NOW })));
    expect(results.every((r) => r.status === 'ok')).toBe(true);
    expect(mock.calls.filter((c) => c.query.includes('query Wrapped'))).toHaveLength(1);
  });

  it('va a la fila si quedan menos de 200 puntos, y no vuelve a gastar hasta el reset', async () => {
    const { calls } = mockGitHub({ remaining: 150, resetAt: '2026-11-27T15:10:00Z' });
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toEqual({ status: 'queued', retryAfter: 600 });
    expect(await getWrapped(env, 'pixel-pal', { now: hoursLater(0.05) })).toEqual({ status: 'queued', retryAfter: 420 });
    expect(calls).toHaveLength(1);
    expect(d1.rows()).toHaveLength(0);

    mockGitHub();
    expect(await getWrapped(env, 'octo-dev', { now: hoursLater(0.2) })).toMatchObject({ status: 'ok' });
  });

  it('la cuota baja del token de la persona no frena los pedidos públicos', async () => {
    mockGitHub({ withPrivate: true, viewer: 'octo-dev', remaining: 10 });
    expect(await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: NOW })).toMatchObject({ status: 'queued' });
    mockGitHub();
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toMatchObject({ status: 'ok' });
  });

  it('va a la fila con el límite secundario (403/429) y respeta retry-after', async () => {
    vi.stubGlobal('fetch', async () => new Response('You have exceeded a secondary rate limit', { status: 403, headers: { 'retry-after': '120' } }));
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toEqual({ status: 'queued', retryAfter: 120 });
    resetQuotaMemory();
    vi.stubGlobal('fetch', async () => new Response('', { status: 429, headers: { 'retry-after': '5' } }));
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toEqual({ status: 'queued', retryAfter: 30 });
  });

  it('va a la fila si se acaba la cuota en la consulta de commits', async () => {
    const mock = githubMock(
      () => json({ data: mainData() }),
      () => json({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }, { headers: { 'x-ratelimit-reset': String(NOW.getTime() / 1000 + 300) } }),
    );
    vi.stubGlobal('fetch', mock.fetchMock);
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toEqual({ status: 'queued', retryAfter: 300 });
  });

  it('si fallan solo los commits, devuelve el Wrapped sin la muestra', async () => {
    const mock = githubMock(
      () => json({ data: mainData() }),
      () => new Response('', { status: 502 }),
    );
    vi.stubGlobal('fetch', mock.fetchMock);
    const result = await getWrapped(env, 'octo-dev', { now: NOW });
    expect(result).toMatchObject({ status: 'ok', stats: { total: 70, ai: { sampled: 0 }, messages: { sampled: 0, honest: null } } });
  });

  it('errores de GitHub: mensaje corto en inglés, sin detalles internos', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>Internal stack trace at line 42</html>', { status: 500 }));
    const result = await getWrapped(env, 'octo-dev', { now: NOW });
    expect(result).toEqual({ status: 'error', message: 'GitHub is not available right now. Please try again in a few minutes.' });
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('network down');
    });
    expect(await getWrapped(env, 'octo-dev', { now: NOW })).toMatchObject({ status: 'error' });
    expect(logs.join('\n')).not.toContain(APP_TOKEN);
  });

  it('sin GITHUB_TOKEN no llama a GitHub', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const result = await getWrapped({ ...env, GITHUB_TOKEN: undefined }, 'octo-dev', { now: NOW });
    expect(result).toMatchObject({ status: 'error' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('un Wrapped oculto no se muestra en pedidos públicos', async () => {
    mockGitHub();
    await getWrapped(env, 'octo-dev', { now: NOW });
    d1.exec("UPDATE wrapped SET hidden = 1 WHERE login = 'octo-dev'");
    expect(await getWrapped(env, 'octo-dev', { now: hoursLater(1) })).toEqual({ status: 'not_found' });
    mockGitHub({ withPrivate: true, viewer: 'octo-dev' });
    expect(await getWrapped(env, 'octo-dev', { token: USER_TOKEN, now: hoursLater(1) })).toMatchObject({ status: 'ok' });
    expect(d1.rows()[0]).toMatchObject({ hidden: 1, source: 'private' });
  });
});
