import { Hono, type Context } from 'hono';
import { getCookie } from 'hono/cookie';
import { renderCard, type CardTheme } from '../shared/card';
import { STRINGS, detectLang, isLang, normalizeLogin, type Lang } from '../shared/i18n';
import { SAMPLE } from '../shared/sample';
import { Landing } from './pages/Landing';
import { Message } from './pages/Message';

export interface Bindings {
  DB: D1Database;
  ASSETS: Fetcher;
  SITE_ORIGIN: string;
  AUTHOR_URL: string;
  REPO_URL: string;
}

type Env = { Bindings: Bindings };
type Ctx = Context<Env>;

const app = new Hono<Env>();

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
