import { Hono } from 'hono';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { finishOAuth, startOAuth } from '../src/worker/auth';
import type { AppEnv, Bindings } from '../src/worker/env';

const ORIGIN = 'https://commitwrapped.xyz';
const env = { GITHUB_CLIENT_ID: 'cid', GITHUB_CLIENT_SECRET: 'secret' } as unknown as Bindings;

function appWithRoutes() {
  const app = new Hono<AppEnv>();
  app.get('/auth/github', (c) => {
    const url = startOAuth(c, ORIGIN, 'es');
    return url ? c.redirect(url) : c.text('no config', 503);
  });
  app.get('/auth/github/callback', async (c) => c.json(await finishOAuth(c, ORIGIN, 'en')));
  return app;
}

afterEach(() => vi.unstubAllGlobals());

describe('OAuth con GitHub', () => {
  it('sin credenciales no arranca', async () => {
    const res = await appWithRoutes().request('/auth/github', {}, {} as Bindings);
    expect(res.status).toBe(503);
  });

  it('redirige a GitHub con scope read:user y guarda el estado en una cookie', async () => {
    const res = await appWithRoutes().request('/auth/github', {}, env);
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get('location') ?? '');
    expect(location.origin).toBe('https://github.com');
    expect(location.searchParams.get('scope')).toBe('read:user');
    expect(location.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/github/callback`);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain(`cw_oauth=${location.searchParams.get('state')}.es`);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
  });

  it('rechaza un estado que no coincide', async () => {
    const res = await appWithRoutes().request('/auth/github/callback?code=x&state=otro', { headers: { cookie: 'cw_oauth=bueno.es' } }, env);
    expect(await res.json()).toEqual({ ok: false, reason: 'state', lang: 'es' });
  });

  it('respeta cuando la persona cancela en GitHub', async () => {
    const res = await appWithRoutes().request('/auth/github/callback?error=access_denied&state=s', { headers: { cookie: 'cw_oauth=s.en' } }, env);
    expect(await res.json()).toEqual({ ok: false, reason: 'denied', lang: 'en' });
  });

  it('cambia el código por token y login', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/login/oauth/access_token')) return Response.json({ access_token: 'tok', scope: 'read:user' });
      if (url.endsWith('/user')) return Response.json({ login: 'Octo-Cat' });
      return new Response('?', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const res = await appWithRoutes().request('/auth/github/callback?code=abc&state=s1', { headers: { cookie: 'cw_oauth=s1.es' } }, env);
    expect(await res.json()).toEqual({ ok: true, token: 'tok', login: 'Octo-Cat', lang: 'es' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
