// Links y textos para compartir un Wrapped. Todo link saliente lleva utm_source con la red y utm_medium=share.
import { STRINGS, type Lang } from './i18n';
import { looksEmpty, type WrappedStats } from './wrapped';

export type ShareNetwork = 'x' | 'linkedin' | 'whatsapp' | 'telegram' | 'link';

/** Valores de utm_source que aceptamos en og:url (el resto se descarta). */
export const SHARE_SOURCES: readonly ShareNetwork[] = ['x', 'linkedin', 'whatsapp', 'telegram', 'link'];

/** El cuadradito verde de contribución, al final del resumen. */
const MARK = ' 🟩';

/** Límite de X: 280, con cada link contado como 23 y los emojis como 2. */
const X_LIMIT = 280;
const X_LINK = 23;

/** Logins que muestran el Wrapped de ejemplo (igual que la tarjeta del README). */
export const SAMPLE_LOGINS = new Set(['tu-usuario', 'your-username']);

/** Link al Wrapped de la persona con los parámetros UTM de la red. */
export function sharePageUrl(origin: string, lang: Lang, login: string | null, source: ShareNetwork): string {
  const path = login ? `/${lang}/u/${encodeURIComponent(login)}` : `/${lang}/`;
  return `${origin}${path}?utm_source=${source}&utm_medium=share`;
}

/** Largo de un texto como lo cuenta X (aproximado: fuera de Latin-1, cada carácter vale 2). */
export function xLength(text: string): number {
  let n = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    n += cp <= 0x10ff || (cp >= 0x2000 && cp <= 0x200d) || (cp >= 0x2010 && cp <= 0x201f) || (cp >= 0x2032 && cp <= 0x2037) ? 1 : 2;
  }
  return n;
}

export interface ShareTextParts {
  /** Resumen del año («Mi 2026 en GitHub: …»). */
  summary: string;
  /** Frase para etiquetar a la crew, o null si no hay crew. */
  crew: string | null;
}

/** Partes del texto del post con los datos de la persona. */
export function shareTextParts(stats: WrappedStats, lang: Lang, isSample = false): ShareTextParts {
  const t = STRINGS[lang].share;
  if (isSample) return { summary: t.postSample, crew: null };
  if (looksEmpty(stats)) return { summary: t.postEmpty(stats.year), crew: null };
  const nf = new Intl.NumberFormat(lang);
  const summary = t.post({
    year: stats.year,
    total: nf.format(stats.total),
    totalN: stats.total,
    lang: stats.languages[0]?.name ?? null,
    tokens: nf.format(stats.noTokenDays),
    tokensN: stats.noTokenDays,
  });
  const crewLogins = (stats.crew ?? []).slice(0, 3).map((c) => c.login);
  // Sin «@»: son usuarios de GitHub y en X podrían etiquetar a otra persona. Quien comparte los etiqueta a mano.
  const crew = crewLogins.length ? t.crew(new Intl.ListFormat(lang, { type: 'conjunction' }).format(crewLogins), crewLogins.length) : null;
  return { summary, crew };
}

/** Texto para una red, sin el link (X y Telegram lo reciben aparte; WhatsApp lo suma al final). */
export function shareText(stats: WrappedStats, lang: Lang, network: ShareNetwork, isSample = false): string {
  const t = STRINGS[lang].share;
  const parts = shareTextParts(stats, lang, isSample);
  // wa.me rompe los emojis al redirigir (llegan como «�»): en WhatsApp va sin el cuadradito.
  const summary = network === 'whatsapp' ? parts.summary : `${parts.summary}${MARK}`;
  // Telegram pone el link arriba del texto; en las demás redes va después.
  const invite = network === 'telegram' ? t.inviteAfterLink : t.invite;
  const full = [summary, parts.crew, invite].filter(Boolean).join('\n\n');
  if (network !== 'x') return full;
  // En X: si no entra, primero sale la crew y después el resumen corto.
  if (xLength(full) + 1 + X_LINK <= X_LIMIT) return full;
  const short = [summary, invite].join('\n\n');
  if (xLength(short) + 1 + X_LINK <= X_LIMIT) return short;
  return [t.postEmpty(stats.year), invite].join('\n\n');
}

export interface ShareLinks {
  x: string;
  linkedin: string;
  whatsapp: string;
  telegram: string;
  /** Link para «Copiar link». */
  link: string;
  /** Imagen vertical para historias y «Descargar imagen». */
  storyImage: string;
  /** Nombre del archivo al descargar o compartir la imagen. */
  fileName: string;
}

export interface ShareInput {
  origin: string;
  lang: Lang;
  stats: WrappedStats;
  isSample?: boolean;
}

/** Todos los destinos de la fila de compartir. */
export function shareLinks({ origin, lang, stats, isSample = false }: ShareInput): ShareLinks {
  const login = isSample ? null : stats.login;
  const page = (source: ShareNetwork) => sharePageUrl(origin, lang, login, source);
  const enc = encodeURIComponent;
  const imageLogin = isSample ? (lang === 'es' ? 'tu-usuario' : 'your-username') : stats.login;
  return {
    x: `https://x.com/intent/post?text=${enc(shareText(stats, lang, 'x', isSample))}&url=${enc(page('x'))}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(page('linkedin'))}`,
    whatsapp: `https://wa.me/?text=${enc(`${shareText(stats, lang, 'whatsapp', isSample)}\n${page('whatsapp')}`)}`,
    telegram: `https://t.me/share/url?url=${enc(page('telegram'))}&text=${enc(shareText(stats, lang, 'telegram', isSample))}`,
    link: page('link'),
    // Ruta relativa: el atributo download solo funciona con el mismo origen.
    storyImage: `/og/${encodeURIComponent(imageLogin)}/story.png?lang=${lang}&v=${ogVersion(stats)}`,
    fileName: `commit-wrapped-${stats.year}-${imageLogin}.png`,
  };
}

/**
 * Versión corta de los datos para las URLs de imágenes: cambia cuando se recalcula el Wrapped,
 * así las redes no se quedan con una imagen vieja en su caché.
 */
export function ogVersion(stats: Pick<WrappedStats, 'computedAt'>): string {
  let h = 0x811c9dc5;
  for (const ch of stats.computedAt) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** og:url con la red de origen, para que la vista previa conserve los UTM. */
export function ogUrlWithSource(canonical: string, source: string | undefined, medium: string | undefined): string {
  if (!source || medium !== 'share' || !SHARE_SOURCES.includes(source as ShareNetwork)) return canonical;
  return `${canonical}?utm_source=${source}&utm_medium=share`;
}
