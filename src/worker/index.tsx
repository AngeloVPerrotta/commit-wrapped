import { Hono, type Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { renderCard, type CardTheme } from '../shared/card';
import { STRINGS, detectLang, isLang, normalizeLogin, type Lang } from '../shared/i18n';
import { SAMPLE, SAMPLE_WRAPPED } from '../shared/sample';
import { Landing } from './pages/Landing';
import { Message } from './pages/Message';
import { WrappedPage } from './pages/Wrapped';

import { finishOAuth, revokeToken, startOAuth } from './auth';
import type { AppEnv, Bindings } from './env';

/** Diagnóstico local: cuántas contribuciones ve el token de la persona y cuántas se ven en público. Solo números. */
async function compareVisibility(env: Bindings, userToken: string, login: string) {
  const query = `query($login: String!) { user(login: $login) { contributionsCollection(from: "2026-01-01T00:00:00Z", to: "2026-12-31T23:59:59Z") {
    contributionCalendar { totalContributions } restrictedContributionsCount totalCommitContributions hasAnyRestrictedContributions } } }`;
  const ask = async (token: string | undefined) => {
    if (!token) return null;
    const res = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'commit-wrapped', 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { login } }),
    });
    const body = (await res.json()) as { data?: { user?: { contributionsCollection?: unknown } } };
    return body.data?.user?.contributionsCollection ?? null;
  };
  return { login, scope: 'read:user', withUserToken: await ask(userToken), withPublicToken: await ask(env.GITHUB_TOKEN) };
}

type Env = AppEnv;
type Ctx = Context<Env>;

const app = new Hono<Env>();

// www.commitwrapped.xyz → commitwrapped.xyz, conservando la ruta.
app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  if (url.hostname.startsWith('www.')) {
    url.hostname = url.hostname.slice(4);
    return c.redirect(url.toString(), 301);
  }
  await next();
});

/** En local usamos el origen real del pedido; en producción, el dominio configurado. */
const originOf = (c: Ctx): string => {
  const url = new URL(c.req.url);
  return url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? url.origin : c.env.SITE_ORIGIN;
};

const langFromRequest = (c: Ctx): Lang =>
  detectLang({
    cookie: getCookie(c, 'lang'),
    acceptLanguage: c.req.header('accept-language'),
    country: (c.req.raw as Request & { cf?: { country?: string } }).cf?.country,
  });

const pageProps = (c: Ctx) => ({ origin: originOf(c), repoUrl: c.env.REPO_URL, authorUrl: c.env.AUTHOR_URL });

app.get('/', (c) => {
  c.header('Vary', 'Accept-Language, Cookie');
  c.header('Cache-Control', 'private, no-store');
  return c.redirect(`/${langFromRequest(c)}/`, 302);
});

// La landing vive en /es/ y /en/ (con barra final); sin barra, redirigimos.
// El orden importa: la ruta con barra tiene que ir primero.
app.get('/:lang{e[sn]}/', (c) => {
  const lang = c.req.param('lang') as Lang;
  c.header('Cache-Control', 'public, max-age=300');
  return c.html(<Landing lang={lang} {...pageProps(c)} />);
});

app.get('/:lang{e[sn]}', (c) => c.redirect(`/${c.req.param('lang')}/`, 301));

app.get('/favicon.ico', (c) => c.redirect('/favicon.svg', 301));

// Historia completa con datos de ejemplo, para diseñar y para mostrar.
app.get('/:lang{e[sn]}/demo', (c) => {
  const lang = c.req.param('lang') as Lang;
  return c.html(<WrappedPage lang={lang} stats={SAMPLE_WRAPPED} isSample {...pageProps(c)} />);
});

// El formulario de la landing manda ?user=...; lo llevamos a la URL limpia.
app.get('/:lang{e[sn]}/u/', (c) => {
  const lang = c.req.param('lang') as Lang;
  const login = normalizeLogin(c.req.query('user') ?? '');
  return c.redirect(login ? `/${lang}/u/${login}` : `/${lang}/`, 302);
});

app.get('/:lang{e[sn]}/u/:user', (c) => {
  const lang = c.req.param('lang') as Lang;
  const login = normalizeLogin(c.req.param('user'));
  if (!login) return c.redirect(`/${lang}/`, 302);
  const s = STRINGS[lang].soon;
  return c.html(<Message lang={lang} title={s.title(login)} body={s.body} back={s.back} path={`/${lang}/u/${login}`} {...pageProps(c)} />);
});

// Tarjeta para el README. Por ahora con datos de ejemplo; con la capa de datos usa los reales.
app.get('/card/:file{[^/]+\\.svg}', (c) => {
  const login = normalizeLogin(c.req.param('file').replace(/\.svg$/, '')) ?? 'tu-usuario';
  const theme: CardTheme = c.req.query('theme') === 'dark' ? 'dark' : 'light';
  const langParam = c.req.query('lang');
  const lang: Lang = isLang(langParam) ? langParam : 'en';
  const svg = renderCard(
    { user: login, year: SAMPLE.year, total: SAMPLE.total, streak: SAMPLE.streak, noTokenDays: SAMPLE.noTokenDays, topLang: SAMPLE.topLang, days: SAMPLE.days },
    lang,
    theme,
  );
  return c.body(svg, 200, { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
});

// «Conectar con GitHub». Sin credenciales configuradas, vuelve a la landing.
app.get('/auth/github', (c) => {
  const langParam = c.req.query('lang');
  const lang: Lang = isLang(langParam) ? langParam : langFromRequest(c);
  const url = startOAuth(c, originOf(c), lang);
  return c.redirect(url ?? `/${lang}/?login=unavailable`, 302);
});

app.get('/auth/github/callback', async (c) => {
  const origin = originOf(c);
  const result = await finishOAuth(c, origin, langFromRequest(c));
  if (!result.ok) return c.redirect(`/${result.lang}/?login=${result.reason}`, 302);
  try {
    // Provisorio, solo en local: compara lo que ve el token de la persona con lo público.
    // Cuando esté la capa de datos, acá se calcula el Wrapped privado y se redirige a la historia.
    if (origin.startsWith('http://127.0.0.1') || origin.startsWith('http://localhost')) {
      return c.json(await compareVisibility(c.env, result.token, result.login));
    }
    return c.redirect(`/${result.lang}/u/${result.login}`, 302);
  } finally {
    c.executionCtx.waitUntil(revokeToken(c.env, result.token));
  }
});

app.get('/robots.txt', (c) =>
  c.text(['User-agent: *', 'Allow: /', 'Disallow: /api/', 'Disallow: /auth/', `Sitemap: ${originOf(c)}/sitemap.xml`, ''].join('\n')),
);

app.get('/sitemap.xml', (c) => {
  const origin = originOf(c);
  const urls = (['es', 'en'] as const)
    .map(
      (lang) =>
        `<url><loc>${origin}/${lang}/</loc>` +
        `<xhtml:link rel="alternate" hreflang="es" href="${origin}/es/"/>` +
        `<xhtml:link rel="alternate" hreflang="en" href="${origin}/en/"/>` +
        `<xhtml:link rel="alternate" hreflang="x-default" href="${origin}/"/></url>`,
    )
    .join('');
  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`,
    200,
    { 'Content-Type': 'application/xml; charset=utf-8' },
  );
});

app.notFound((c) => {
  const lang = langFromRequest(c);
  const s = STRINGS[lang].notFound;
  return c.html(<Message lang={lang} title={s.title} body={s.body} back={s.back} path={new URL(c.req.url).pathname} {...pageProps(c)} />, 404);
});

export default app;
