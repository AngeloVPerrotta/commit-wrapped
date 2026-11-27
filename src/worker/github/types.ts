// Formas de las respuestas de la API GraphQL de GitHub que usamos.
// Todo lo que GitHub puede devolver como null (por permisos, SAML o cuentas borradas) está marcado así.

export interface RateLimit {
  cost: number;
  remaining: number;
  /** ISO 8601. */
  resetAt: string;
}

export interface Actor {
  __typename?: string;
  login: string;
  avatarUrl?: string | null;
}

export interface RepoRef {
  nameWithOwner?: string;
  isPrivate: boolean;
  primaryLanguage?: { name: string; color: string | null } | null;
}

export interface RepoContributions {
  repository: RepoRef;
  contributions: { totalCount: number };
}

export interface ReviewGivenNode {
  pullRequest: {
    id: string;
    repository: { isPrivate: boolean } | null;
    author: Actor | null;
  } | null;
}

export interface OwnPullRequestNode {
  pullRequest: {
    repository: { isPrivate: boolean } | null;
    latestReviews: { nodes: ({ author: Actor | null } | null)[] | null } | null;
  } | null;
}

export interface ContributionsCollection {
  totalCommitContributions: number;
  totalPullRequestContributions: number;
  totalPullRequestReviewContributions: number;
  totalIssueContributions: number;
  restrictedContributionsCount: number;
  contributionCalendar: {
    totalContributions: number;
    weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
  };
  commitContributionsByRepository: RepoContributions[];
  pullRequestContributionsByRepository: RepoContributions[];
  pullRequestReviewContributionsByRepository: RepoContributions[];
  issueContributionsByRepository: RepoContributions[];
  pullRequestReviewContributions: { totalCount: number; nodes: (ReviewGivenNode | null)[] | null };
  pullRequestContributions: { totalCount: number; nodes: (OwnPullRequestNode | null)[] | null };
}

export interface MainUser {
  id: string;
  login: string;
  name: string | null;
  avatarUrl: string;
  contributionsCollection: ContributionsCollection;
}

export interface MainData {
  rateLimit: RateLimit | null;
  viewer: { login: string } | null;
  user: MainUser | null;
}

export interface HistoryCommitNode {
  oid: string;
  /** ISO 8601 con la zona del autor; se pasa a UTC al calcular. */
  authoredDate: string;
  message: string;
}

export interface HistoryRepoNode {
  isPrivate: boolean;
  defaultBranchRef: {
    target: {
      history?: {
        totalCount: number;
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: (HistoryCommitNode | null)[] | null;
      };
    } | null;
  } | null;
}

/** `rateLimit` más un alias `r0`, `r1`… por repo. */
export type HistoryData = { rateLimit?: RateLimit | null } & Record<string, HistoryRepoNode | RateLimit | null | undefined>;

/** Commit de un repo público que se revisa para mensajes, horarios y coautores. */
export interface SampledCommit {
  oid: string;
  repo: string;
  authoredDate: string;
  message: string;
}
