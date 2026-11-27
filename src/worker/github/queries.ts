// Consultas GraphQL. Costo medido con `rateLimit { cost }` (noviembre de 2026):
// - MAIN_QUERY: 1 punto, incluso para cuentas con miles de contribuciones.
// - historyQuery con 8 repos y hasta 100 commits por repo: 1 punto por página.
// Ninguna conexión anidada pide más de 100 nodos por padre, por eso el costo no crece.

/** Consulta principal: perfil, calendario, totales, repos con lenguaje, reviews dadas y recibidas. */
export const MAIN_QUERY = /* GraphQL */ `
query Wrapped($login: String!, $from: DateTime!, $to: DateTime!) {
  rateLimit { cost remaining resetAt }
  viewer { login }
  user(login: $login) {
    id
    login
    name
    avatarUrl(size: 400)
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository { nameWithOwner isPrivate primaryLanguage { name color } }
        contributions { totalCount }
      }
      pullRequestContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      pullRequestReviewContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      issueContributionsByRepository(maxRepositories: 100) {
        repository { isPrivate }
        contributions { totalCount }
      }
      pullRequestReviewContributions(first: 100) {
        totalCount
        nodes {
          pullRequest { id repository { isPrivate } author { __typename login avatarUrl(size: 160) } }
        }
      }
      pullRequestContributions(first: 100) {
        totalCount
        nodes {
          pullRequest {
            repository { isPrivate }
            latestReviews(first: 10) { nodes { author { __typename login avatarUrl(size: 160) } } }
          }
        }
      }
    }
  }
}`;

/** Commits de la persona en `count` repos públicos, una página por repo (alias r0, r1…). */
export function historyQuery(count: number): string {
  const vars = ['$id: ID!', '$since: GitTimestamp!', '$until: GitTimestamp!'];
  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    vars.push(`$o${i}: String!`, `$n${i}: String!`, `$f${i}: Int!`, `$a${i}: String`);
    parts.push(
      `r${i}: repository(owner: $o${i}, name: $n${i}) { isPrivate defaultBranchRef { target { ... on Commit { ` +
        `history(first: $f${i}, after: $a${i}, author: { id: $id }, since: $since, until: $until) { ` +
        `totalCount pageInfo { hasNextPage endCursor } nodes { oid authoredDate message } } } } } }`,
    );
  }
  return `query History(${vars.join(', ')}) {\n  rateLimit { cost remaining resetAt }\n  ${parts.join('\n  ')}\n}`;
}
