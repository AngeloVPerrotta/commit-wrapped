import { describe, expect, it } from 'vitest';
import {
  aiSummary,
  aiToolOf,
  aiToolOfLogin,
  headline,
  honestyScore,
  isFixTitle,
  loginFromNoreply,
  looksUnsafe,
  messageSummary,
  parseCoAuthors,
  pickHonest,
  topWord,
  weekHourHistogram,
} from '../src/worker/github/commits';
import type { SampledCommit } from '../src/worker/github/types';
import { REPO_COMMITS } from './fixtures/github';

const sample = (message: string, authoredDate = '2026-05-01T12:00:00Z', repo = 'octo-dev/demo', oid = message): SampledCommit => ({
  oid,
  repo,
  authoredDate,
  message,
});

/** Los commits públicos de la cuenta de ejemplo, sin el duplicado del fork. */
const FIXTURE_COMMITS: SampledCommit[] = (() => {
  const seen = new Set<string>();
  const out: SampledCommit[] = [];
  for (const [repo, list] of Object.entries(REPO_COMMITS)) {
    if (repo.includes('secret')) continue;
    for (const node of list) if (!seen.has(node.oid)) (seen.add(node.oid), out.push({ ...node, repo }));
  }
  return out;
})();

describe('trailers Co-authored-by', () => {
  it('lee nombre y correo sin importar mayúsculas ni saltos de línea de Windows', () => {
    const msg = 'feat: x\r\n\r\nCo-Authored-By: Ada Byte <ada@example.com>\r\nco-authored-by:Bo <7+bo@users.noreply.github.com>\r\n';
    expect(parseCoAuthors(msg)).toEqual([
      { name: 'Ada Byte', email: 'ada@example.com' },
      { name: 'Bo', email: '7+bo@users.noreply.github.com' },
    ]);
  });
  it('ignora la mención en el título o el cuerpo que no es un trailer', () => {
    expect(parseCoAuthors('docs: explain co-authored-by: trailers')).toEqual([]);
  });
  it('lleva el correo noreply a un login', () => {
    expect(loginFromNoreply('4242+lint-lord@users.noreply.github.com')).toBe('lint-lord');
    expect(loginFromNoreply('old-style@users.noreply.github.com')).toBe('old-style');
    expect(loginFromNoreply('49699333+dependabot[bot]@users.noreply.github.com')).toBe('dependabot[bot]');
    expect(loginFromNoreply('ada@example.com')).toBeNull();
  });
});

describe('coautores IA', () => {
  it('reconoce cada herramienta por sus firmas', () => {
    expect(aiToolOf({ name: 'Claude', email: 'noreply@anthropic.com' })).toBe('claude');
    expect(aiToolOf({ name: 'Claude Opus 4.5', email: 'noreply@anthropic.com' })).toBe('claude');
    expect(aiToolOf({ name: 'Claude Code', email: '' })).toBe('claude');
    expect(aiToolOf({ name: 'claude[bot]', email: '209825114+claude[bot]@users.noreply.github.com' })).toBe('claude');
    expect(aiToolOf({ name: 'Copilot', email: '175728472+Copilot@users.noreply.github.com' })).toBe('copilot');
    expect(aiToolOf({ name: 'copilot-swe-agent[bot]', email: '198982749+Copilot@users.noreply.github.com' })).toBe('copilot');
    expect(aiToolOf({ name: 'Cursor', email: 'cursoragent@cursor.com' })).toBe('cursor');
    expect(aiToolOf({ name: 'Cursor Agent', email: '' })).toBe('cursor');
    expect(aiToolOf({ name: 'Devin AI', email: '158243242+devin-ai-integration[bot]@users.noreply.github.com' })).toBe('devin');
    expect(aiToolOf({ name: 'google-labs-jules[bot]', email: '161369871+google-labs-jules[bot]@users.noreply.github.com' })).toBe('other');
    expect(aiToolOf({ name: 'aider (gpt-4o)', email: 'noreply@aider.chat' })).toBe('other');
  });
  it('no confunde personas con herramientas', () => {
    expect(aiToolOf({ name: 'Claude Dupont', email: 'claude.dupont@example.fr' })).toBeNull();
    expect(aiToolOf({ name: 'Claudette Ruiz', email: 'cr@example.com' })).toBeNull();
    expect(aiToolOf({ name: 'Cursor', email: 'someone@example.com' })).toBeNull();
    expect(aiToolOf({ name: 'Devin Smith', email: 'devin@example.com' })).toBeNull();
    expect(aiToolOf({ name: 'dependabot[bot]', email: '49699333+dependabot[bot]@users.noreply.github.com' })).toBeNull();
    expect(aiToolOf({ name: 'Aider Fan', email: 'aider@example.com' })).toBeNull();
  });
  it('reconoce logins de herramientas para sacarlas de la crew', () => {
    expect(aiToolOfLogin('Copilot')).toBe('copilot');
    expect(aiToolOfLogin('coderabbitai[bot]')).toBe('other');
    expect(aiToolOfLogin('pixel-pal')).toBeNull();
  });
  it('cuenta commits con al menos un coautor IA y por herramienta', () => {
    expect(aiSummary(FIXTURE_COMMITS)).toEqual({
      sampled: 21,
      coauthored: 5,
      byTool: { claude: 2, copilot: 1, cursor: 1, devin: 1, other: 1 },
    });
  });
  it('un commit con dos trailers de Claude cuenta una vez', () => {
    const msg = 'x\n\nCo-authored-by: Claude <noreply@anthropic.com>\nCo-authored-by: Claude Code <noreply@anthropic.com>';
    expect(aiSummary([sample(msg)])).toEqual({ sampled: 1, coauthored: 1, byTool: { claude: 1, copilot: 0, cursor: 0, devin: 0, other: 0 } });
  });
});

describe('«fix»', () => {
  it('cuenta fix, fix:, fix(...), Fixed, fixes y emojis delante', () => {
    for (const title of ['fix', 'FIX', 'fix: a', 'fix(api): b', 'Fixed build', 'fixes #12', 'fixing tests', '🐛 fix crash', ':bug: fix crash', '[fix] x', 'fix-typo'])
      expect(isFixTitle(title), title).toBe(true);
  });
  it('no cuenta fixture, prefix, hotfix ni un fix en el medio', () => {
    for (const title of ['fixture cleanup', 'prefix routes', 'hotfix login', 'Renderer fix for Safari', 'fixup! x'])
      expect(isFixTitle(title), title).toBe(false);
  });
});

describe('palabra más repetida', () => {
  it('ignora palabras vacías, merges, URLs y el propio login', () => {
    const titles = [
      'Merge pull request #1 from octo-dev/renderer',
      'Merge branch main into renderer',
      'update the docs for the parser',
      'update parser with the new rules',
      'see https://example.com/parser/parser',
      'octo-dev octo-dev octo-dev',
      'octo-dev was here',
    ];
    // «update» es un verbo genérico y también queda afuera.
    expect(topWord(titles, ['octo-dev', 'octo', 'dev'])).toBe('parser');
  });
  it('saltea prefijos convencionales y palabrotas', () => {
    expect(topWord(['feat: login', 'feat: menu', 'fix: login', 'chore: deps'])).toBe('login');
    expect(topWord(['fuck this bug', 'fuck tests', 'fucking CI'])).toBeNull();
    expect(topWord(['mierda de login', 'arreglo esta mierda', 'otra mierda en login'])).toBe('login');
  });
  it('acepta palabras en español con tildes y quita las vacías', () => {
    expect(topWord(['arreglo del menú para móvil', 'menú más rápido para la versión móvil', 'el menú otra vez'])).toBe('menú');
  });
  it('cuenta una vez por título y devuelve null si nada se repite', () => {
    expect(topWord(['fix fix fix fix', 'add parser'])).toBeNull();
    expect(topWord([])).toBeNull();
  });
  it('en los datos de ejemplo gana «renderer»', () => {
    expect(topWord(FIXTURE_COMMITS.map((c) => headline(c.message)), ['octo-dev'])).toBe('renderer');
  });
});

describe('el mensaje más honesto', () => {
  it('detecta pistas en inglés y en español', () => {
    expect(honestyScore('it works on my machine')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('en mi máquina funciona')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('no sé por qué funciona')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('por favor anda')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('perdón')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('final final v2')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('magic, do not touch')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('asdf')).toBeGreaterThanOrEqual(4);
    expect(honestyScore('oops')).toBeGreaterThanOrEqual(4);
  });
  it('no puntúa mensajes comunes', () => {
    expect(honestyScore('Add parser tests')).toBe(0);
    expect(honestyScore('Update dependencies')).toBe(0);
    expect(honestyScore('follow ups for the setup')).toBe(0);
    expect(honestyScore('fixed')).toBe(0);
  });
  it('descarta merges, reverts, groserías, URLs, correos, menciones y secretos', () => {
    expect(honestyScore("Merge branch 'please-work'")).toBe(0);
    expect(honestyScore('Revert "please work"')).toBe(0);
    expect(honestyScore('why??? damn')).toBe(0);
    expect(honestyScore('no sé qué mierda pasó')).toBe(0);
    expect(honestyScore('oops https://example.com')).toBe(0);
    expect(honestyScore('oops mail me at a@example.com')).toBe(0);
    expect(honestyScore('sorry @pixel-pal')).toBe(0);
    expect(honestyScore(`oops ${'gh' + 'p_'}${'Ab1'.repeat(12)}`)).toBe(0);
    expect(honestyScore('oops 3f786850e387550fdab836ed7e6dc881de23001b')).toBe(0);
  });
  it('marca como inseguras las cadenas largas con letras y números', () => {
    expect(looksUnsafe('asdf a8F3kQ9zL2mN7pR4tV6wX1yB5')).toBe(true);
    expect(looksUnsafe('rename update-dependencies-for-2026')).toBe(false);
  });
  it('elige el de más puntaje y lo recorta a 72 caracteres', () => {
    const honest = pickHonest(FIXTURE_COMMITS);
    expect(honest).toEqual({ message: 'no sé por qué funciona!!!', date: '2026-06-10T03:15:00Z', repo: 'octo-dev/dotfiles' });
    const long = pickHonest([sample(`please please work, oops ${'x'.repeat(90)}`)]);
    expect(Array.from(long?.message ?? '')).toHaveLength(72);
    expect(long?.message.endsWith('…')).toBe(true);
  });
  it('usa solo la primera línea y pasa la fecha a UTC', () => {
    const honest = pickHonest([sample('oops\n\nlong body with details', '2026-08-14T03:12:00-03:00')]);
    expect(honest).toEqual({ message: 'oops', date: '2026-08-14T06:12:00Z', repo: 'octo-dev/demo' });
  });
  it('devuelve null si no hay ninguno bueno', () => {
    expect(pickHonest([sample('Add tests'), sample('Bump deps')])).toBeNull();
  });
});

describe('resumen de mensajes', () => {
  it('cuenta fix, palabra y mensaje honesto de los datos de ejemplo', () => {
    expect(messageSummary(FIXTURE_COMMITS, 'octo-dev')).toEqual({
      sampled: 21,
      fixCount: 4,
      topWord: 'renderer',
      honest: { message: 'no sé por qué funciona!!!', date: '2026-06-10T03:15:00Z', repo: 'octo-dev/dotfiles' },
    });
  });
});

describe('histograma por hora UTC', () => {
  it('tiene 168 valores, domingo 00 h primero, y convierte la zona del autor', () => {
    const hist = weekHourHistogram(FIXTURE_COMMITS);
    expect(hist).toHaveLength(168);
    expect(hist.reduce((a, b) => a + b, 0)).toBe(21);
    expect(hist[2]).toBe(1); // sábado 14/3 23:30 en UTC−3 = domingo 02:30 UTC
    expect(hist[5 * 24 + 21]).toBe(1); // viernes 22/5 21:10 UTC
    expect(hist[3 * 24 + 3]).toBe(1); // miércoles 10/6 03:15 UTC
  });
  it('ignora fechas inválidas', () => {
    expect(weekHourHistogram([sample('x', 'not a date')]).reduce((a, b) => a + b, 0)).toBe(0);
  });
});
