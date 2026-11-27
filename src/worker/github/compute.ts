// Cálculos puros sobre la respuesta de la consulta principal. Nada de red acá.
import { busiestDay, currentStreak, dayIndexOf, dayToDate, daysWithoutTokens, longestStreak } from '../../shared/stats';
import { WRAPPED_VERSION, type CrewMember, type LanguageShare, type WrappedStats } from '../../shared/wrapped';
import { aiSummary, aiToolOfLogin, loginFromNoreply, messageSummary, parseCoAuthors, weekHourHistogram } from './commits';
import type { Actor, ContributionsCollection, MainUser, RepoContributions, SampledCommit } from './types';
import type { YearRange } from './year';

const TOP_LANGUAGES = 3;
const TOP_REPOS = 5;
const CREW_SIZE = 3;
/**
 * Los lenguajes salen solo de repos públicos: el Wrapped privado se ve en el link público,
 * y el lenguaje de un repo privado ya es un dato sobre su contenido.
 */
const LANGUAGES_INCLUDE_PRIVATE = false;

/** Colores de Linguist: solo hex, para que nada raro termine en un atributo `style`. */
const validColor = (color: string | null | undefined): string | null =>
  color && /^#[0-9a-f]{3,8}$/i.test(color) ? color : null;

/** Un valor por día del año; los días posteriores a `through` quedan en 0. */
export function buildDays(calendar: ContributionsCollection['contributionCalendar'], range: YearRange): number[] {
  const days = new Array<number>(range.dayCount).fill(0);
  for (const week of calendar.weeks ?? []) {
    for (const day of week.contributionDays ?? []) {
      const i = dayIndexOf(range.year, day.date);
      if (i >= 0 && i <= range.throughIndex) days[i] = Math.max(0, day.contributionCount | 0);
    }
  }
  return days;
}

/** `maxRepositories` de la consulta principal: una lista de este largo puede estar cortada. */
const MAX_LISTED_REPOS = 100;

const sumWhere = (list: readonly RepoContributions[] | null | undefined, isPrivate: boolean): number =>
  (list ?? []).reduce((acc, item) => acc + (!!item?.repository?.isPrivate === isPrivate ? (item?.contributions?.totalCount ?? 0) : 0), 0);

/**
 * Cuánto de `total` es privado. Siempre cuenta los repos marcados como privados; con `infer`
 * (token de la persona) y una lista completa, también lo que no está en ningún repo público,
 * por si GitHub suma lo privado al total pero no lista esos repos.
 */
function privatePart(total: number, list: readonly RepoContributions[] | null | undefined, infer: boolean): number {
  const listed = sumWhere(list, true);
  if (!infer || (list?.length ?? 0) >= MAX_LISTED_REPOS) return Math.min(total, listed);
  return Math.max(0, Math.min(total, Math.max(listed, total - sumWhere(list, false))));
}

/**
 * Totales por tipo, solo de lo público. Todo lo privado (lo que el token ve en repos privados
 * más lo que GitHub informa como restringido) se suma en `private`, como una sola cantidad.
 */
export function buildBreakdown(c: ContributionsCollection, opts: { inferPrivate?: boolean } = {}): WrappedStats['breakdown'] {
  const infer = !!opts.inferPrivate;
  const privCommits = privatePart(c.totalCommitContributions, c.commitContributionsByRepository, infer);
  const privPrs = privatePart(c.totalPullRequestContributions, c.pullRequestContributionsByRepository, infer);
  const privReviews = privatePart(c.totalPullRequestReviewContributions, c.pullRequestReviewContributionsByRepository, infer);
  const privIssues = privatePart(c.totalIssueContributions, c.issueContributionsByRepository, infer);
  return {
    commits: Math.max(0, c.totalCommitContributions - privCommits),
    pullRequests: Math.max(0, c.totalPullRequestContributions - privPrs),
    reviews: Math.max(0, c.totalPullRequestReviewContributions - privReviews),
    issues: Math.max(0, c.totalIssueContributions - privIssues),
    private: Math.max(0, c.restrictedContributionsCount) + privCommits + privPrs + privReviews + privIssues,
  };
}

/** Hasta 3 lenguajes, ponderados por commits en cada repo según su lenguaje principal. */
export function languageShares(repos: readonly RepoContributions[], includePrivate = LANGUAGES_INCLUDE_PRIVATE): LanguageShare[] {
  const byName = new Map<string, { color: string | null; commits: number }>();
  let total = 0;
  for (const item of repos ?? []) {
    const lang = item?.repository?.primaryLanguage;
    const commits = item?.contributions?.totalCount ?? 0;
    if (!lang?.name || commits <= 0 || (item.repository.isPrivate && !includePrivate)) continue;
    const entry = byName.get(lang.name) ?? { color: validColor(lang.color), commits: 0 };
    entry.commits += commits;
    byName.set(lang.name, entry);
    total += commits;
  }
  return [...byName.entries()]
    .sort((a, b) => b[1].commits - a[1].commits || a[0].localeCompare(b[0]))
    .slice(0, TOP_LANGUAGES)
    .map(([name, { color, commits }]) => ({ name, color, share: Math.round((commits / total) * 1000) / 1000 }));
}

/** Repos públicos con más commits. Los privados no salen nunca, ni siquiera con el token de la persona. */
export function topPublicRepos(repos: readonly RepoContributions[], limit = TOP_REPOS): { name: string; commits: number }[] {
  return (repos ?? [])
    .filter((item) => item?.repository && !item.repository.isPrivate && item.repository.nameWithOwner && (item.contributions?.totalCount ?? 0) > 0)
    .map((item) => ({ name: item.repository.nameWithOwner as string, commits: item.contributions.totalCount }))
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
    .slice(0, limit);
}

const NON_PEOPLE = new Set(['dependabot', 'dependabot-preview', 'github-actions', 'renovate', 'renovate-bot', 'ghost', 'web-flow', 'github', 'snyk-bot', 'imgbot', 'allcontributors', 'codecov', 'netlify', 'vercel']);

/** true si el login es una persona y no un bot o una herramienta de IA. */
export function isPerson(login: string, typename?: string): boolean {
  if (!login) return false;
  if (typename && typename !== 'User') return false;
  const l = login.toLowerCase();
  if (l.endsWith('[bot]') || l.endsWith('-bot') || NON_PEOPLE.has(l)) return false;
  return aiToolOfLogin(l) === null;
}

interface CrewTally {
  login: string;
  avatarUrl: string | null;
  reviews: number;
  coauthored: number;
}

/**
 * Las personas con más reviews cruzadas (las que revisaste y las que te revisaron) y coautorías.
 * Solo de repos públicos. Puntaje: reviews + coautorías × 2.
 */
export function buildCrew(self: string, c: ContributionsCollection, commits: readonly SampledCommit[]): CrewMember[] {
  const me = self.toLowerCase();
  const tally = new Map<string, CrewTally>();
  const get = (actor: { login: string; avatarUrl?: string | null }) => {
    const key = actor.login.toLowerCase();
    let entry = tally.get(key);
    if (!entry) {
      entry = { login: actor.login, avatarUrl: actor.avatarUrl ?? null, reviews: 0, coauthored: 0 };
      tally.set(key, entry);
    } else if (!entry.avatarUrl && actor.avatarUrl) {
      entry.avatarUrl = actor.avatarUrl;
      entry.login = actor.login;
    }
    return entry;
  };
  const eligible = (actor: Actor | null | undefined): actor is Actor =>
    !!actor?.login && actor.login.toLowerCase() !== me && isPerson(actor.login, actor.__typename);

  // Reviews que hiciste: una por PR, aunque hayas dejado varias.
  const seen = new Set<string>();
  for (const node of c.pullRequestReviewContributions?.nodes ?? []) {
    const pr = node?.pullRequest;
    if (!pr || pr.repository?.isPrivate !== false || !eligible(pr.author)) continue;
    const key = `${pr.id}:${pr.author.login.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    get(pr.author).reviews++;
  }
  // Reviews que te hicieron: GitHub ya da la última de cada persona por PR.
  for (const node of c.pullRequestContributions?.nodes ?? []) {
    const pr = node?.pullRequest;
    if (!pr || pr.repository?.isPrivate !== false) continue;
    for (const review of pr.latestReviews?.nodes ?? []) {
      if (eligible(review?.author)) get(review.author).reviews++;
    }
  }
  // Coautorías: solo las que se pueden llevar a un login (correo noreply de GitHub).
  for (const commit of commits) {
    const logins = new Set<string>();
    for (const co of parseCoAuthors(commit.message)) {
      const login = loginFromNoreply(co.email);
      if (login && login.toLowerCase() !== me && isPerson(login)) logins.add(login);
    }
    for (const login of logins) get({ login }).coauthored++;
  }

  return [...tally.values()]
    .map((t) => ({
      login: t.login,
      avatarUrl: t.avatarUrl || `https://github.com/${t.login}.png`,
      reviews: t.reviews,
      coauthored: t.coauthored,
      score: t.reviews + t.coauthored * 2,
    }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score || b.reviews - a.reviews || a.login.localeCompare(b.login))
    .slice(0, CREW_SIZE);
}

export interface BuildInput {
  user: MainUser;
  source: WrappedStats['source'];
  range: YearRange;
  /** Commits de repos públicos revisados (ya sin duplicados). */
  commits: readonly SampledCommit[];
  now: Date;
}

/** Arma el objeto final. Lo privado solo entra como cantidades (calendario y `breakdown.private`). */
export function buildStats({ user, source, range, commits, now }: BuildInput): WrappedStats {
  const c = user.contributionsCollection;
  const days = buildDays(c.contributionCalendar, range);
  const peak = busiestDay(days);
  return {
    version: WRAPPED_VERSION,
    year: range.year,
    login: user.login,
    name: user.name?.trim() || null,
    avatarUrl: user.avatarUrl || `https://github.com/${user.login}.png`,
    source,
    computedAt: now.toISOString(),
    through: range.through,
    days,
    total: days.reduce((a, b) => a + b, 0),
    breakdown: buildBreakdown(c, { inferPrivate: source === 'private' }),
    streak: { longest: longestStreak(days), current: currentStreak(days, range.throughIndex) },
    busiestDay: { date: dayToDate(range.year, peak).toISOString().slice(0, 10), count: days[peak] ?? 0 },
    noTokenDays: daysWithoutTokens(days.slice(0, range.throughIndex + 1)),
    languages: languageShares(c.commitContributionsByRepository),
    topRepos: topPublicRepos(c.commitContributionsByRepository),
    crew: buildCrew(user.login, c, commits),
    ai: aiSummary(commits),
    messages: messageSummary(commits, user.login),
    weekHourUtc: weekHourHistogram(commits),
  };
}
