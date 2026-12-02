import { Hono, type Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { secureHeaders } from 'hono/secure-headers';
import { cardDataFromStats, renderCard, renderPlaceholderCard, type CardTheme } from '../shared/card';
import { STRINGS, detectLang, isLang, normalizeLogin, type Lang } from '../shared/i18n';
import { SAMPLE_WRAPPED, sampleWrappedFor } from '../shared/sample';
import { ogUrlWithSource } from '../shared/share';
import { Landing } from './pages/Landing';
import { Message } from './pages/Message';
import { WrappedPage } from './pages/Wrapped';

import { finishOAuth, revokeToken, startOAuth } from './auth';
import type { AppEnv } from './env';
import { getWrapped } from './github';
import { ogRoutes } from './og/routes';

type Env = AppEnv;
type Ctx = Context<Env>;

const app = new Hono<Env>();

// Encabezados de seguridad. La tarjeta del README tiene que poder mostrarse en otros sitios.
app.use(
  '*',
  secureHeaders({
    crossOriginResourcePolicy: 'cross-origin',
    referrerPolicy: 'strict-origin-when-cross-origin',
    xFrameOptions: 'DENY',
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ['https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://avatars.githubusercontent.com', 'https://github.com'],
      connectSrc: ["'self'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      objectSrc: ["'none'"],
    },
  }),
);

// www.commitwrapped.xyz → commitwrapped.xyz, y sin barra final (salvo /es/, /en/ y el formulario /es/u/).
app.use('*', async (c, next) => {
  const url = new URL(c.req.url);
  let changed = false;
  if (url.hostname.startsWith('www.')) {
    url.hostname = url.hostname.slice(4);
    changed = true;
  }
  if (url.pathname.length > 1 && url.pathname.endsWith('/') && !/^\/e[sn]\/(u\/)?$/.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/+$/, '');
    changed = true;
  }
  if (changed) return c.redirect(url.toString(), 301);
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
  const reason = c.req.query('login');
  const loginNotice =
    reason === 'denied' || reason === 'state' || reason === 'exchange' ? reason : reason === 'config' || reason === 'unavailable' ? 'unavailable' : undefined;
  c.header('Cache-Control', loginNotice ? 'no-store' : 'public, max-age=300');
  return c.html(<Landing lang={lang} loginNotice={loginNotice} {...pageProps(c)} />);
});

app.get('/:lang{e[sn]}', (c) => c.redirect(`/${c.req.param('lang')}/`, 301));

app.get('/favicon.ico', (c) => c.redirect('/favicon.svg', 301));

// Historia completa con datos de ejemplo, para diseñar y para mostrar.
app.get('/:lang{e[sn]}/demo', (c) => {
  const lang = c.req.param('lang') as Lang;
  return c.html(<WrappedPage lang={lang} stats={sampleWrappedFor(lang)} isSample {...pageProps(c)} />);
});

// El formulario de la landing manda ?user=...; lo llevamos a la URL limpia.
app.get('/:lang{e[sn]}/u/', (c) => {
  const lang = c.req.param('lang') as Lang;
  const login = normalizeLogin(c.req.query('user') ?? '');
  return c.redirect(login ? `/${lang}/u/${login}` : `/${lang}/`, 302);
});

/** Desfase horario de una zona IANA, como `getTimezoneOffset()` (UTC−3 → 180). */
function tzOffsetOf(timeZone: string | undefined, at = new Date()): number | undefined {
  if (!timeZone) return undefined;
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
      .formatToParts(at)
      .find((p) => p.type === 'timeZoneName')?.value;
    const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(part ?? '');
    if (!match) return 0;
    const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
    return match[1] === '+' ? -minutes : minutes;
  } catch {
    return undefined;
  }
}

app.get('/:lang{e[sn]}/u/:user', async (c) => {
  const lang = c.req.param('lang') as Lang;
  const raw = c.req.param('user');
  const login = normalizeLogin(raw);
  if (!login) return c.redirect(`/${lang}/`, 302);
  if (login !== raw) return c.redirect(`/${lang}/u/${login}`, 301);

  const path = `/${lang}/u/${login}`;
  const s = STRINGS[lang].state;
  const result = await getWrapped(c.env, login);

  if (result.status === 'ok') {
    const cf = (c.req.raw as Request & { cf?: { timezone?: string } }).cf;
    // Sin caché en el navegador: después de «Conectar» tiene que verse la versión nueva. La caché real está en D1.
    c.header('Cache-Control', 'no-cache');
    const ogUrl = ogUrlWithSource(`${originOf(c)}${path}`, c.req.query('utm_source'), c.req.query('utm_medium'));
    return c.html(<WrappedPage lang={lang} stats={result.stats} tzOffset={tzOffsetOf(cf?.timezone)} ogUrl={ogUrl} {...pageProps(c)} />);
  }
  c.header('Cache-Control', 'no-store');
  if (result.status === 'not_found') {
    return c.html(<Message lang={lang} title={s.missingTitle(login)} body={s.missingBody} back={s.back} path={path} {...pageProps(c)} />, 404);
  }
  if (result.status === 'queued') {
    const seconds = Math.max(30, result.retryAfter);
    c.header('Refresh', String(seconds));
    c.header('Retry-After', String(seconds));
    return c.html(
      <Message lang={lang} title={s.queuedTitle} body={s.queuedBody(Math.ceil(seconds / 60))} back={s.back} path={path} {...pageProps(c)} />,
      503,
    );
  }
  return c.html(
    <Message lang={lang} title={s.errorTitle} body={s.errorBody} back={s.back} action={{ label: s.retry, href: path }} path={path} {...pageProps(c)} />,
    503,
  );
});

// Tarjeta para el README con los datos reales (públicos) de la persona.
// `tu-usuario` muestra la tarjeta de ejemplo, para la landing y la documentación.
app.get('/card/:file{[^/]+\\.svg}', async (c) => {
  const login = normalizeLogin(c.req.param('file').replace(/\.svg$/, ''));
  const theme: CardTheme = c.req.query('theme') === 'dark' ? 'dark' : 'light';
  const langParam = c.req.query('lang');
  const lang: Lang = isLang(langParam) ? langParam : 'en';
  // El SVG no ejecuta nada ni carga recursos externos.
  const headers = { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" };
  if (!login || login === 'tu-usuario' || login === 'your-username') {
    const sample = { ...SAMPLE_WRAPPED, login: login ?? 'tu-usuario' };
    return c.body(renderCard(cardDataFromStats(sample), lang, theme), 200, { ...headers, 'Cache-Control': 'public, max-age=86400' });
  }
  const result = await getWrapped(c.env, login);
  if (result.status === 'ok') {
    return c.body(renderCard(cardDataFromStats(result.stats), lang, theme), 200, { ...headers, 'Cache-Control': 'public, max-age=3600' });
  }
  // 200 a propósito: el proxy de imágenes de GitHub no muestra respuestas de error y el README quedaría roto.
  return c.body(renderPlaceholderCard(theme), 200, { ...headers, 'Cache-Control': 'public, max-age=300' });
});

// Imágenes para compartir (Open Graph e historias), en caché por datacenter.
app.route('/og', ogRoutes);

// Datos crudos del Wrapped (los usa la historia para refrescar y sirve para depurar).
app.get('/api/wrapped/:user', async (c) => {
  const login = normalizeLogin(c.req.param('user'));
  if (!login) return c.json({ status: 'not_found' }, 404);
  const result = await getWrapped(c.env, login);
  const status = result.status === 'ok' ? 200 : result.status === 'not_found' ? 404 : result.status === 'queued' ? 429 : 503;
  if (result.status === 'queued') c.header('Retry-After', String(result.retryAfter));
  c.header('Cache-Control', result.status === 'ok' ? 'public, max-age=600' : 'no-store');
  return c.json(result, status);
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
    // Calcula el Wrapped con lo privado (solo cantidades) y lo deja en caché.
    // Si GitHub falla o hay fila, la historia se muestra igual con los datos públicos.
    await getWrapped(c.env, result.login, { token: result.token, force: true });
  } finally {
    c.executionCtx.waitUntil(revokeToken(c.env, result.token));
  }
  return c.redirect(`/${result.lang}/u/${result.login}`, 302);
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
