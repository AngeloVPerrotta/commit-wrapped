import { describe, expect, it } from 'vitest';
import { SAMPLE_WRAPPED } from '../src/shared/sample';
import { ogUrlWithSource, ogVersion, shareLinks, sharePageUrl, shareText, xLength } from '../src/shared/share';
import type { WrappedStats } from '../src/shared/wrapped';

const origin = 'https://commitwrapped.xyz';
const stats: WrappedStats = { ...SAMPLE_WRAPPED, login: 'octocat' };

const params = (url: string) => new URL(url).searchParams;

describe('links para compartir', () => {
  const links = shareLinks({ origin, lang: 'es', stats });

  it('cada red recibe el link con su utm_source', () => {
    expect(params(links.x).get('url')).toBe(`${origin}/es/u/octocat?utm_source=x&utm_medium=share`);
    expect(params(links.linkedin).get('url')).toBe(`${origin}/es/u/octocat?utm_source=linkedin&utm_medium=share`);
    expect(params(links.telegram).get('url')).toBe(`${origin}/es/u/octocat?utm_source=telegram&utm_medium=share`);
    expect(params(links.whatsapp).get('text')).toContain(`${origin}/es/u/octocat?utm_source=whatsapp&utm_medium=share`);
    expect(links.link).toBe(`${origin}/es/u/octocat?utm_source=link&utm_medium=share`);
  });

  it('apunta a los destinos correctos', () => {
    expect(links.x.startsWith('https://x.com/intent/post?')).toBe(true);
    expect(links.linkedin.startsWith('https://www.linkedin.com/sharing/share-offsite/?url=')).toBe(true);
    expect(links.whatsapp.startsWith('https://wa.me/?text=')).toBe(true);
    expect(links.telegram.startsWith('https://t.me/share/url?url=')).toBe(true);
    expect(links.storyImage).toMatch(/^\/og\/octocat\/story\.png\?lang=es&v=\w+$/);
    expect(links.fileName).toBe('commit-wrapped-2026-octocat.png');
  });

  it('LinkedIn solo recibe el link', () => {
    expect([...params(links.linkedin).keys()]).toEqual(['url']);
  });

  it('el Wrapped de ejemplo comparte la landing', () => {
    const sample = shareLinks({ origin, lang: 'en', stats: SAMPLE_WRAPPED, isSample: true });
    expect(params(sample.x).get('url')).toBe(`${origin}/en/?utm_source=x&utm_medium=share`);
    expect(sample.storyImage).toMatch(/^\/og\/your-username\/story\.png/);
  });

  it('escapa el login en la URL', () => {
    expect(sharePageUrl(origin, 'en', 'a b', 'x')).toBe(`${origin}/en/u/a%20b?utm_source=x&utm_medium=share`);
  });
});

describe('texto del post', () => {
  it('usa los datos de la persona en español', () => {
    const text = shareText(stats, 'es', 'x');
    expect(text).toContain('Mi 2026 en GitHub: 1284 contribuciones, TypeScript como lenguaje principal');
    expect(text).toContain(`${stats.noTokenDays} días sin tokens`);
    expect(text).toContain('Mi crew del año: mb-dev, lt-code y jr-ops.');
    expect(text).toContain('Haz el tuyo:');
  });

  it('usa los datos de la persona en inglés', () => {
    const text = shareText(stats, 'en', 'whatsapp');
    expect(text).toContain('My 2026 on GitHub: 1,284 contributions, mostly TypeScript');
    expect(text).toContain('My crew this year: mb-dev, lt-code, and jr-ops.');
    expect(text).toContain('Make yours:');
  });

  it('WhatsApp va sin emojis (wa.me los rompe al redirigir); X y Telegram llevan el cuadradito', () => {
    const astral = /[\u{10000}-\u{10FFFF}]/u;
    expect(shareText(stats, 'es', 'whatsapp')).not.toMatch(astral);
    expect(decodeURIComponent(shareLinks({ origin, lang: 'en', stats }).whatsapp)).not.toMatch(astral);
    expect(shareText(stats, 'es', 'x')).toContain('🟩');
    expect(shareText(stats, 'en', 'telegram')).toContain('🟩');
  });

  it('no etiqueta con @ a la crew (en X podrían ser otras personas)', () => {
    expect(shareText(stats, 'es', 'x')).not.toMatch(/@\w/);
  });

  it('sin crew no hay frase de crew; sin lenguaje, tampoco', () => {
    const solo = { ...stats, crew: [], languages: [], noTokenDays: 0 };
    const text = shareText(solo, 'es', 'x');
    expect(text).not.toContain('crew');
    expect(text).toContain('1284 contribuciones y cero días sin tokens');
  });

  it('en Telegram la invitación no dice «:» porque el link va arriba', () => {
    expect(shareText(stats, 'es', 'telegram').endsWith('Haz el tuyo en Commit Wrapped.')).toBe(true);
  });

  it('entra en los 280 caracteres de X con logins largos', () => {
    const long = 'a'.repeat(39);
    const crowded = {
      ...stats,
      crew: [1, 2, 3].map((i) => ({ login: `${long.slice(0, 38)}${i}`, avatarUrl: '', reviews: 1, coauthored: 0, score: 1 })),
      languages: [{ name: 'Jupyter Notebook', color: null, share: 1 }],
    };
    for (const lang of ['es', 'en'] as const) {
      expect(xLength(shareText(crowded, lang, 'x')) + 24).toBeLessThanOrEqual(280);
    }
  });

  it('cuenta los emojis como dos caracteres, como X', () => {
    expect(xLength('abc')).toBe(3);
    expect(xLength('🟩')).toBe(2);
    expect(xLength('días «fix»')).toBe(10);
  });
});

describe('og:url y versión de imagen', () => {
  it('solo conserva utm_source de redes conocidas', () => {
    const canonical = `${origin}/es/u/octocat`;
    expect(ogUrlWithSource(canonical, 'linkedin', 'share')).toBe(`${canonical}?utm_source=linkedin&utm_medium=share`);
    expect(ogUrlWithSource(canonical, 'evil"><script>', 'share')).toBe(canonical);
    expect(ogUrlWithSource(canonical, 'x', 'email')).toBe(canonical);
    expect(ogUrlWithSource(canonical, undefined, undefined)).toBe(canonical);
  });

  it('la versión cambia con computedAt', () => {
    expect(ogVersion({ computedAt: '2026-12-01T00:00:00Z' })).not.toBe(ogVersion({ computedAt: '2026-12-02T00:00:00Z' }));
    expect(ogVersion({ computedAt: 'x' })).toMatch(/^[a-z0-9]+$/);
  });
});
