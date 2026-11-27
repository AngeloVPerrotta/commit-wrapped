import { describe, expect, it } from 'vitest';
import { renderCard } from '../src/shared/card';
import { detectLang } from '../src/shared/i18n';
import { normalizeLogin } from '../src/shared/login';
import { SAMPLE, SAMPLE_DAYS } from '../src/shared/sample';
import { busiestDay, daysWithoutTokens, longestStreak, weeklyTotals } from '../src/shared/stats';

describe('detectLang', () => {
  it('respeta el idioma elegido antes que todo', () => {
    expect(detectLang({ cookie: 'en', acceptLanguage: 'es-AR', country: 'AR' })).toBe('en');
  });
  it('usa el idioma del navegador antes que el país', () => {
    expect(detectLang({ acceptLanguage: 'en-US,en;q=0.9,es;q=0.8', country: 'AR' })).toBe('en');
    expect(detectLang({ acceptLanguage: 'es-MX,es;q=0.9', country: 'US' })).toBe('es');
  });
  it('respeta los pesos q del navegador', () => {
    expect(detectLang({ acceptLanguage: 'en;q=0.4,es;q=0.9' })).toBe('es');
  });
  it('cae al país si el navegador no habla español ni inglés', () => {
    expect(detectLang({ acceptLanguage: 'pt-BR', country: 'UY' })).toBe('es');
    expect(detectLang({ acceptLanguage: 'pt-BR', country: 'BR' })).toBe('en');
  });
  it('usa inglés si no hay ningún dato', () => {
    expect(detectLang({})).toBe('en');
  });
});

describe('normalizeLogin', () => {
  it('acepta usuario, @usuario y links de GitHub', () => {
    expect(normalizeLogin('octocat')).toBe('octocat');
    expect(normalizeLogin(' @Octo-Cat ')).toBe('Octo-Cat');
    expect(normalizeLogin('https://github.com/octocat/hello-world')).toBe('octocat');
    expect(normalizeLogin('github.com/octocat')).toBe('octocat');
  });
  it('rechaza formatos que GitHub no permite', () => {
    expect(normalizeLogin('')).toBeNull();
    expect(normalizeLogin('-octo')).toBeNull();
    expect(normalizeLogin('octo--cat')).toBeNull();
    expect(normalizeLogin('octo_cat')).toBeNull();
    expect(normalizeLogin('a'.repeat(40))).toBeNull();
  });
});

describe('estadísticas', () => {
  it('los datos de ejemplo suman lo prometido', () => {
    expect(SAMPLE_DAYS).toHaveLength(365);
    expect(SAMPLE_DAYS.reduce((a, b) => a + b, 0)).toBe(1284);
    expect(busiestDay(SAMPLE_DAYS)).toBe(72);
  });
  it('calcula rachas y días sin tokens', () => {
    expect(longestStreak([1, 1, 0, 2, 3, 4, 0])).toBe(3);
    expect(daysWithoutTokens([0, 1, 0, 0])).toBe(3);
  });
  it('agrupa por semana de domingo a sábado', () => {
    const weeks = weeklyTotals(SAMPLE_DAYS, 2026);
    expect(weeks).toHaveLength(53);
    expect(weeks.reduce((a, b) => a + b, 0)).toBe(1284);
  });
});

describe('tarjeta del README', () => {
  const data = { ...SAMPLE, user: 'octo<cat>' };
  it('escapa el usuario y pesa menos de 40 KB', () => {
    const svg = renderCard(data, 'es', 'light');
    expect(svg).toContain('@octo&lt;cat&gt;');
    expect(svg).not.toContain('<cat>');
    expect(new TextEncoder().encode(svg).length).toBeLessThan(40_000);
  });
  it('tiene textos en los dos idiomas', () => {
    expect(renderCard(data, 'es', 'dark')).toContain('DÍAS SIN TOKENS');
    expect(renderCard(data, 'en', 'dark')).toContain('OUT-OF-TOKENS DAYS');
  });
});
