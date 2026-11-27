// Variables y recursos de Cloudflare disponibles en el Worker.
export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
  SITE_ORIGIN: string;
  AUTHOR_URL: string;
  REPO_URL: string;
  /** Token de solo lectura de datos públicos (fine-grained, sin permisos de repos). Secreto. */
  GITHUB_TOKEN?: string;
  /** App OAuth de GitHub para «Conectar con GitHub». Secretos. */
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}

export type AppEnv = { Bindings: Bindings };
