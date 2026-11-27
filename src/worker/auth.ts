// «Conectar con GitHub»: flujo OAuth web de GitHub.
// El token se usa una sola vez para calcular el Wrapped con datos privados (solo cantidades)
// y después se revoca. Nunca se guarda ni se loguea.
import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Lang } from '../shared/i18n';
import type { AppEnv, Bindings } from './env';

export const OAUTH_SCOPE = 'read:user';
const STATE_COOKIE = 'cw_oauth';
const USER_AGENT = 'commit-wrapped';

type Ctx = Context<AppEnv>;

export type OAuthResult =
  | { ok: true; token: string; login: string; lang: Lang }
  | { ok: false; reason: 'config' | 'state' | 'denied' | 'exchange'; lang: Lang };

export const isOAuthConfigured = (env: Bindings): boolean => Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);

const callbackUrl = (origin: string) => `${origin}/auth/github/callback`;

function randomState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Comparación en tiempo constante, para no filtrar el estado por tiempos de respuesta. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** URL de autorización de GitHub. Guarda el estado (y el idioma) en una cookie corta. */
export function startOAuth(c: Ctx, origin: string, lang: Lang): string | null {
  if (!isOAuthConfigured(c.env)) return null;
  const state = randomState();
  setCookie(c, STATE_COOKIE, `${state}.${lang}`, {
    httpOnly: true,
    secure: origin.startsWith('https://'),
    sameSite: 'Lax',
    path: '/auth',
    maxAge: 600,
  });
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', c.env.GITHUB_CLIENT_ID ?? '');
  url.searchParams.set('redirect_uri', callbackUrl(origin));
  url.searchParams.set('scope', OAUTH_SCOPE);
  url.searchParams.set('state', state);
  return url.toString();
}

/** Valida el regreso desde GitHub y cambia el código por un token y el login de la persona. */
export async function finishOAuth(c: Ctx, origin: string, fallbackLang: Lang): Promise<OAuthResult> {
  const cookie = getCookie(c, STATE_COOKIE) ?? '';
  deleteCookie(c, STATE_COOKIE, { path: '/auth' });
  const [expected = '', cookieLang] = cookie.split('.');
  const lang: Lang = cookieLang === 'es' || cookieLang === 'en' ? cookieLang : fallbackLang;

  if (!isOAuthConfigured(c.env)) return { ok: false, reason: 'config', lang };
  if (c.req.query('error')) return { ok: false, reason: 'denied', lang };
  const state = c.req.query('state') ?? '';
  const code = c.req.query('code') ?? '';
  if (!expected || !state || !safeEqual(state, expected) || !code) return { ok: false, reason: 'state', lang };

  let token: string | undefined;
  try {
    const exchange = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': USER_AGENT },
      body: JSON.stringify({
        client_id: c.env.GITHUB_CLIENT_ID,
        client_secret: c.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: callbackUrl(origin),
      }),
    });
    const body = (await exchange.json()) as { access_token?: string; scope?: string };
    token = body.access_token;
    if (!exchange.ok || !token) return { ok: false, reason: 'exchange', lang };

    const me = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT },
    });
    const user = (await me.json()) as { login?: string };
    if (!me.ok || !user.login) {
      await revokeToken(c.env, token);
      return { ok: false, reason: 'exchange', lang };
    }
    return { ok: true, token, login: user.login, lang };
  } catch {
    // Si la red falló después de obtener el token, igual lo revocamos.
    if (token) await revokeToken(c.env, token);
    return { ok: false, reason: 'exchange', lang };
  }
}

/** Revoca el token apenas se usa. Si falla, el token vence solo; no es un error para la persona. */
export async function revokeToken(env: Bindings, token: string): Promise<void> {
  if (!isOAuthConfigured(env)) return;
  try {
    await fetch(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`, {
      method: 'DELETE',
      headers: {
        Authorization: `Basic ${btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`)}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'User-Agent': USER_AGENT,
      },
      body: JSON.stringify({ access_token: token }),
    });
  } catch {
    // Sin consecuencias: el token ya no se usa en ningún lado.
  }
}
