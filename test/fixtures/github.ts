// Respuestas sintéticas de la API GraphQL de GitHub. Personas, repos y mensajes inventados.
//
// Cuenta de ejemplo: «octo-dev», al 27/11/2026 (día 330 del año).
// Calendario: 20 días seguidos con 2 (días 10–29), un pico de 25 el 14/3, 5 días con 1 (325–329)
// y el día 330 todavía en 0. Total 70. Repo privado: «octo-dev/secret-ledger» (nunca debe salir).
import type { HistoryCommitNode, MainData, RepoContributions } from '../../src/worker/github/types';

export const LOGIN = 'octo-dev';
export const USER_ID = 'U_octo';
export const NOW = new Date('2026-11-27T15:00:00Z');
export const APP_TOKEN = 'app-token-for-tests-0001';
export const USER_TOKEN = 'user-token-for-tests-0002';
export const PRIVATE_REPO = 'octo-dev/secret-ledger';
export const PRIVATE_FRIEND = 'hidden-partner';
export const PRIVATE_MESSAGE = 'ledger: rotate vault keys';

const date = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);

export function calendarCounts(): Map<string, number> {
  const counts = new Map<string, number>();
  for (let i = 10; i <= 29; i++) counts.set(date(i), 2);
  counts.set('2026-03-14', 25);
  for (let i = 325; i <= 329; i++) counts.set(date(i), 1);
  return counts;
}

/** Semanas como las devuelve GitHub, con un día fuera de rango a cada lado para probar el recorte. */
function weeks(counts: Map<string, number>, throughIndex: number) {
  const all = [{ date: '2025-12-31', contributionCount: 7 }];
  for (let i = 0; i <= throughIndex; i++) all.push({ date: date(i), contributionCount: counts.get(date(i)) ?? 0 });
  all.push({ date: date(throughIndex + 1), contributionCount: 9 });
  const out: { contributionDays: typeof all }[] = [];
  for (let i = 0; i < all.length; i += 7) out.push({ contributionDays: all.slice(i, i + 7) });
  return out;
}

const repo = (nameWithOwner: string, isPrivate: boolean, commits: number, lang: [string, string | null] | null): RepoContributions => ({
  repository: { nameWithOwner, isPrivate, primaryLanguage: lang ? { name: lang[0], color: lang[1] } : null },
  contributions: { totalCount: commits },
});

const user = (login: string, avatar = true) => ({ __typename: 'User', login, avatarUrl: avatar ? `https://avatars.example/${login}` : null });

export interface MainOptions {
  /** true = lo que ve el token de la persona (repos privados visibles). */
  withPrivate?: boolean;
  /** Con `withPrivate`: los totales incluyen lo privado, pero las listas por repo solo traen los públicos. */
  hidePrivateRepos?: boolean;
  viewer?: string;
  remaining?: number;
  resetAt?: string;
}

/** Respuesta de MAIN_QUERY. Con o sin token de la persona, las cantidades suman lo mismo (70). */
export function mainData({
  withPrivate = false,
  hidePrivateRepos = false,
  viewer = 'app-owner',
  remaining = 4800,
  resetAt = '2026-11-27T16:00:00Z',
}: MainOptions = {}): MainData {
  const listPrivate = withPrivate && !hidePrivateRepos;
  const publicRepos = [
    repo('octo-dev/pixel-engine', false, 22, ['TypeScript', '#3178c6']),
    repo('friends-org/shared-ui', false, 8, ['TypeScript', '#3178c6']),
    repo('octo-dev/dotfiles', false, 5, ['Shell', '#89e051']),
    repo('octo-dev/notes', false, 3, null),
  ];
  const privateRepo = repo(PRIVATE_REPO, true, 12, ['Rust', '#dea584']);
  const priv = (n: number) => ({ repository: { isPrivate: true }, contributions: { totalCount: n } });
  const pub = (n: number) => ({ repository: { isPrivate: false }, contributions: { totalCount: n } });

  return {
    rateLimit: { cost: 1, remaining, resetAt },
    viewer: { login: viewer },
    user: {
      id: USER_ID,
      login: LOGIN,
      name: 'Octo Dev',
      avatarUrl: 'https://avatars.example/octo-dev',
      contributionsCollection: {
        // Con el token público lo privado llega solo como `restrictedContributionsCount` (12 + 2 + 1 + 0 + 2).
        totalCommitContributions: withPrivate ? 50 : 38,
        totalPullRequestContributions: withPrivate ? 8 : 6,
        totalPullRequestReviewContributions: withPrivate ? 7 : 6,
        totalIssueContributions: 3,
        restrictedContributionsCount: withPrivate ? 2 : 17,
        contributionCalendar: { totalContributions: 70, weeks: weeks(calendarCounts(), 330) },
        commitContributionsByRepository: listPrivate ? [publicRepos[0]!, privateRepo, ...publicRepos.slice(1)] : publicRepos,
        pullRequestContributionsByRepository: listPrivate ? [pub(6), priv(2)] : [pub(6)],
        pullRequestReviewContributionsByRepository: listPrivate ? [pub(6), priv(1)] : [pub(6)],
        issueContributionsByRepository: [pub(3)],
        pullRequestReviewContributions: {
          totalCount: 7,
          nodes: [
            { pullRequest: { id: 'PR_1', repository: { isPrivate: false }, author: user('pixel-pal') } },
            { pullRequest: { id: 'PR_1', repository: { isPrivate: false }, author: user('pixel-pal') } },
            { pullRequest: { id: 'PR_2', repository: { isPrivate: false }, author: user('Pixel-Pal') } },
            { pullRequest: { id: 'PR_3', repository: { isPrivate: false }, author: user('mergemaster') } },
            ...(withPrivate ? [{ pullRequest: { id: 'PR_4', repository: { isPrivate: true }, author: user(PRIVATE_FRIEND) } }] : []),
            { pullRequest: { id: 'PR_5', repository: { isPrivate: false }, author: { __typename: 'Bot', login: 'dependabot' } } },
            { pullRequest: { id: 'PR_6', repository: { isPrivate: false }, author: user(LOGIN) } },
            null,
            { pullRequest: null },
          ],
        },
        pullRequestContributions: {
          totalCount: 8,
          nodes: [
            {
              pullRequest: {
                repository: { isPrivate: false },
                latestReviews: {
                  nodes: [
                    { author: user('pixel-pal') },
                    { author: user('rubber-duck', false) },
                    { author: { __typename: 'Bot', login: 'copilot-pull-request-reviewer' } },
                    { author: user(LOGIN) },
                    { author: null },
                  ],
                },
              },
            },
            { pullRequest: { repository: { isPrivate: false }, latestReviews: { nodes: [{ author: user('rubber-duck', false) }] } } },
            ...(withPrivate
              ? [{ pullRequest: { repository: { isPrivate: true }, latestReviews: { nodes: [{ author: user(PRIVATE_FRIEND) }] } } }]
              : []),
            { pullRequest: { repository: { isPrivate: false }, latestReviews: null } },
          ],
        },
      },
    },
  };
}

const c = (oid: string, authoredDate: string, message: string): HistoryCommitNode => ({ oid, authoredDate, message });

/** Commits por repo público (lo que devuelve `history`), de más nuevo a más viejo da igual para los cálculos. */
export const REPO_COMMITS: Record<string, HistoryCommitNode[]> = {
  'octo-dev/pixel-engine': [
    c('c01', '2026-03-14T23:30:00-03:00', 'fix: off-by-one in tile renderer'),
    c('c02', '2026-03-16T10:00:00Z', 'Fix typo in README'),
    c('c03', '2026-03-17T10:00:00Z', 'fixed the build'),
    c('c04', '2026-03-18T10:00:00Z', 'fixture cleanup'),
    c('c05', '2026-04-01T12:00:00Z', 'it works on my machine'),
    c('c06', '2026-04-02T12:00:00Z', 'please work'),
    c('c07', '2026-04-03T12:00:00Z', 'Add renderer tests\n\nCo-authored-by: Claude <noreply@anthropic.com>'),
    c(
      'c08',
      '2026-04-04T12:00:00Z',
      'Refactor renderer\n\nCo-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>\nCo-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>',
    ),
    c('c09', '2026-04-05T12:00:00Z', "Merge branch 'main' into renderer-speedup"),
    c('c10', '2026-04-06T12:00:00Z', 'renderer: speed up\n\nCo-authored-by: Lint Lord <4242+lint-lord@users.noreply.github.com>'),
    c(
      'c11',
      '2026-04-07T12:00:00Z',
      'renderer docs\r\n\r\nCo-authored-by: Lint Lord <4242+lint-lord@users.noreply.github.com>\r\nCo-authored-by: Cursor <cursoragent@cursor.com>',
    ),
    c('c12', '2026-05-22T21:10:00Z', 'deploy on friday, what could go wrong'),
  ],
  'friends-org/shared-ui': [
    c('c01', '2026-03-14T23:30:00-03:00', 'fix: off-by-one in tile renderer'), // el mismo commit en un fork: se cuenta una vez
    c('c13', '2026-06-01T09:00:00Z', 'fix(button): focus ring\n\nCo-Authored-By: Devin AI <158243242+devin-ai-integration[bot]@users.noreply.github.com>'),
    c('c14', '2026-06-02T09:00:00Z', 'chore: bump deps\n\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>'),
    c('c15', '2026-06-03T09:00:00Z', 'asdf a8F3kQ9zL2mN7pR4tV6wX1yB5'),
    c('c16', '2026-06-04T09:00:00Z', 'oops, see https://example.com/issues/1'),
    c('c17', '2026-06-05T09:00:00Z', 'Renderer fix for Safari\n\nCo-authored-by: Rubber Duck <rubber@example.com>'),
  ],
  'octo-dev/dotfiles': [
    c('c18', '2026-06-09T08:00:00Z', 'update zshrc\n\nCo-authored-by: google-labs-jules[bot] <161369871+google-labs-jules[bot]@users.noreply.github.com>'),
    c('c19', '2026-06-10T03:15:00Z', 'no sé por qué funciona!!!'),
    c('c20', '2026-06-11T08:00:00Z', 'why, webpack, why??? damn'),
    c('c21', '2026-06-12T08:00:00Z', 'please please please let this be the last time I touch the renderer config ever again'),
  ],
  'octo-dev/notes': [],
  // Si alguien lo pidiera, el test lo detecta: nunca se consulta un repo privado.
  [PRIVATE_REPO]: [c('p01', '2026-02-01T10:00:00Z', PRIVATE_MESSAGE)],
};

export interface Call {
  url: string;
  headers: Record<string, string>;
  query: string;
  variables: Record<string, unknown>;
}

export type Responder = (call: Call) => Response | Promise<Response>;

export const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' }, ...init });

/** Respuesta de la consulta de commits a partir de las variables (o0/n0/f0/a0…). */
export function historyData(variables: Record<string, unknown>, commits = REPO_COMMITS, remaining = 4790) {
  const data: Record<string, unknown> = { rateLimit: { cost: 1, remaining, resetAt: '2026-11-27T16:00:00Z' } };
  for (let i = 0; `o${i}` in variables; i++) {
    const key = `${variables[`o${i}`]}/${variables[`n${i}`]}`;
    const list = commits[key];
    if (!list) {
      data[`r${i}`] = null;
      continue;
    }
    const start = variables[`a${i}`] ? Number(variables[`a${i}`]) : 0;
    const first = Number(variables[`f${i}`]);
    const nodes = list.slice(start, start + first);
    data[`r${i}`] = {
      isPrivate: key === PRIVATE_REPO,
      defaultBranchRef: {
        target: {
          history: {
            totalCount: list.length,
            pageInfo: { hasNextPage: start + first < list.length, endCursor: String(start + nodes.length) },
            nodes,
          },
        },
      },
    };
  }
  return { data };
}

/** Responde la consulta principal y la de commits; anota cada llamada. */
export function githubMock(main: () => Response | Promise<Response>, history?: Responder) {
  const calls: Call[] = [];
  const fetchMock = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { query: string; variables: Record<string, unknown> };
    const call: Call = {
      url: String(input),
      headers: Object.fromEntries(new Headers(init?.headers).entries()),
      query: body.query,
      variables: body.variables,
    };
    calls.push(call);
    if (body.query.includes('query Wrapped')) return main();
    return history ? history(call) : json(historyData(body.variables));
  };
  return { calls, fetchMock };
}
