// Rutas de imágenes para compartir:
//   /og/default.png         imagen de la landing (y respaldo cuando no hay datos)
//   /og/:usuario.png        vista previa Open Graph 1200 × 630
//   /og/:usuario/story.png  imagen vertical 1080 × 1920 para historias
// Cada PNG se arma una vez y queda en la Cache API, con una clave que incluye computedAt:
// cuando el Wrapped se recalcula, la clave cambia y la imagen se vuelve a armar.
import { Hono, type Context } from 'hono';
import { isLang, normalizeLogin, type Lang } from '../../shared/i18n';
import { SAMPLE_WRAPPED } from '../../shared/sample';
import { SAMPLE_LOGINS, ogVersion } from '../../shared/share';
import type { WrappedStats } from '../../shared/wrapped';
import type { AppEnv } from '../env';
import { getWrapped } from '../github';
import { svgToPng } from './render';
import { imageDataFromStats, renderDefaultOgSvg, renderOgSvg, renderStorySvg } from './svg';

/** Subir cuando cambie el diseño de las imágenes: invalida todo lo que hay en caché. */
export const OG_RENDER_VERSION = 1;

type Ctx = Context<AppEnv>;
type Kind = 'og' | 'story';

const DAY = 86400;

const langOf = (c: Ctx): Lang => {
  const q = c.req.query('lang');
  return isLang(q) ? q : 'en';
};

/** Busca el PNG en la caché del datacenter; si no está, lo arma y lo guarda. */
async function cachedPng(c: Ctx, key: string, render: () => string, browserMaxAge: number): Promise<Response> {
  const cache = caches.default;
  const cacheKey = new Request(new URL(`/__og-cache/v${OG_RENDER_VERSION}/${key}`, c.req.url).toString());
  const headers = {
    'Content-Type': 'image/png',
    'Cache-Control': `public, max-age=${browserMaxAge}`,
    'Content-Security-Policy': "default-src 'none'",
  };
  const hit = await cache.match(cacheKey);
  if (hit) return new Response(hit.body, { status: 200, headers: { ...headers, 'X-Cache': 'HIT' } });

  const png = await svgToPng(render());
  // En la caché del datacenter dura una semana: la clave ya cambia sola cuando cambian los datos.
  const stored = new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': `public, max-age=${7 * DAY}` } });
  c.executionCtx.waitUntil(cache.put(cacheKey, stored).catch(() => undefined));
  return new Response(png, { status: 200, headers: { ...headers, 'X-Cache': 'MISS' } });
}

/** Imagen de la landing. También es la respuesta (con 200) cuando no hay datos de la persona. */
const defaultImage = (c: Ctx, lang: Lang, maxAge: number) => cachedPng(c, `default/${lang}.png`, () => renderDefaultOgSvg(lang), maxAge);

/** Datos para la imagen: el Wrapped de ejemplo para tu-usuario, o el real desde la caché de D1. */
async function statsFor(c: Ctx, login: string): Promise<WrappedStats | null> {
  if (SAMPLE_LOGINS.has(login.toLowerCase())) return { ...SAMPLE_WRAPPED, login: login.toLowerCase() };
  const result = await getWrapped(c.env, login);
  return result.status === 'ok' ? result.stats : null;
}

async function personImage(c: Ctx, rawLogin: string, kind: Kind): Promise<Response> {
  const lang = langOf(c);
  const login = normalizeLogin(rawLogin);
  const stats = login ? await statsFor(c, login).catch(() => null) : null;
  // Sin datos (usuario inexistente, fila o GitHub caído): la imagen de la landing, con 200 y poca caché.
  if (!stats) return defaultImage(c, lang, 300);
  const version = ogVersion(stats);
  // Si la URL trae la versión actual, el navegador y las redes pueden guardarla un día entero.
  const maxAge = c.req.query('v') === version ? DAY : 3600;
  const data = imageDataFromStats(stats);
  const key = `${kind}/${lang}/${stats.login.toLowerCase()}/${version}.png`;
  return cachedPng(c, key, () => (kind === 'og' ? renderOgSvg(data, lang) : renderStorySvg(data, lang)), maxAge);
}

export const ogRoutes = new Hono<AppEnv>();

ogRoutes.get('/default.png', (c) => defaultImage(c, langOf(c), DAY));
ogRoutes.get('/:user/story.png', (c) => personImage(c, c.req.param('user'), 'story'));
ogRoutes.get('/:file{[^/]+\\.png}', (c) => personImage(c, c.req.param('file').replace(/\.png$/, ''), 'og'));
