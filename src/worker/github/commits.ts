// Cálculos puros sobre los commits revisados (solo de repos públicos):
// coautores IA, «fix», palabra más repetida, el mensaje más honesto y el histograma por hora UTC.
import type { WrappedStats } from '../../shared/wrapped';
import type { SampledCommit } from './types';

export type AiTool = keyof WrappedStats['ai']['byTool'];

export interface CoAuthor {
  name: string;
  email: string;
}

/** Primera línea del mensaje, sin espacios en los bordes. */
export const headline = (message: string): string => (message.split(/\r?\n/, 1)[0] ?? '').trim();

/** Trailers `Co-authored-by: Nombre <correo>` del mensaje (sin importar mayúsculas). */
export function parseCoAuthors(message: string): CoAuthor[] {
  const out: CoAuthor[] = [];
  for (const match of message.matchAll(/^[ \t]*co-authored-by:[ \t]*(.*)$/gim)) {
    const raw = (match[1] ?? '').trim();
    const email = /<([^>]*)>/.exec(raw)?.[1]?.trim() ?? '';
    const name = raw.replace(/<[^>]*>/, '').trim();
    if (name || email) out.push({ name, email });
  }
  return out;
}

/** Login de un correo `id+login@users.noreply.github.com` (o el formato viejo `login@...`). */
export function loginFromNoreply(email: string): string | null {
  const match = /^(?:\d+\+)?([a-z\d](?:[a-z\d-]*[a-z\d])?(?:\[bot\])?)@users\.noreply\.github\.com$/i.exec(email.trim());
  return match?.[1] ?? null;
}

/** Bots de IA conocidos que no son Claude, Copilot, Cursor ni Devin (logins de GitHub, sin `[bot]`). */
const OTHER_AI_LOGINS = new Set([
  'google-labs-jules',
  'jules',
  'gemini-code-assist',
  'gemini-cli',
  'chatgpt-codex-connector',
  'codex',
  'openai-codex',
  'coderabbitai',
  'sweep-ai',
  'codegen-sh',
  'openhands-agent',
  'openhands-ai',
  'factory-droid',
  'amazon-q-developer',
  'qodo-merge-pro',
  'tabnine',
  'windsurf',
  'codeium',
  'junie',
  'aider',
  'lovable-dev',
  'v0',
  'bolt-new',
  'replit-agent',
]);

/** Nombres de herramientas con un dominio propio: solo cuentan si el correo es de ese dominio. */
const OTHER_AI_BY_DOMAIN: [RegExp, RegExp][] = [
  [/^aider\b/i, /@aider\.chat$/i],
  [/^(openai )?codex\b/i, /@openai\.com$/i],
  [/^(google )?(jules|gemini)\b/i, /@google\.com$/i],
  [/^openhands\b/i, /@all-hands\.dev$/i],
  [/^(windsurf|cascade|codeium)\b/i, /@(codeium|windsurf)\.com$/i],
  [/^junie\b/i, /@jetbrains\.com$/i],
  [/^(factory )?droid\b/i, /@factory\.ai$/i],
];

const CLAUDE_NAME = /^claude(?:\s*\[bot\]|\s+(?:code|opus|sonnet|haiku|ai|assistant|agent|\d)\b.*)?$/i;

const bare = (login: string) => login.toLowerCase().replace(/\[bot\]$/, '');

/** Herramienta de IA de un login de GitHub, o null si parece una persona. */
export function aiToolOfLogin(login: string): AiTool | null {
  const l = bare(login);
  if (l === 'claude' || l === 'claude-code' || l === 'anthropic-claude') return 'claude';
  if (l === 'copilot' || l.startsWith('copilot-')) return 'copilot';
  if (l === 'cursor' || l === 'cursoragent' || l === 'cursor-agent') return 'cursor';
  if (l === 'devin-ai-integration' || l === 'devin-ai') return 'devin';
  if (OTHER_AI_LOGINS.has(l)) return 'other';
  return null;
}

/** Herramienta de IA de un coautor, según las firmas que dejan en `Co-authored-by`. */
export function aiToolOf({ name, email }: CoAuthor): AiTool | null {
  const e = email.toLowerCase();
  const n = name.trim();
  // «Claude» a secas, «Claude Code», «Claude Opus 4.5», «claude[bot]»… pero no una persona llamada «Claude Dupont».
  if (e === 'noreply@anthropic.com' || CLAUDE_NAME.test(n)) return 'claude';
  if (/^copilot\b/i.test(n) || /(^|\+)copilot(-swe-agent)?(\[bot\])?@users\.noreply\.github\.com$/.test(e)) return 'copilot';
  if (e === 'cursoragent@cursor.com' || /^cursor agent$/i.test(n) || (/^cursor$/i.test(n) && e.endsWith('@cursor.com'))) return 'cursor';
  if (e.includes('devin-ai-integration') || n.toLowerCase().includes('devin-ai-integration') || /^devin ai\b/i.test(n)) return 'devin';
  const login = loginFromNoreply(e);
  if (login) {
    const tool = aiToolOfLogin(login);
    if (tool) return tool;
  }
  if (/\[bot\]$/i.test(n)) {
    const tool = aiToolOfLogin(n);
    if (tool) return tool;
  }
  for (const [byName, byDomain] of OTHER_AI_BY_DOMAIN) if (byName.test(n) && byDomain.test(e)) return 'other';
  return null;
}

/** Commits con al menos un coautor IA, y cuántos por herramienta (un commit puede sumar a varias). */
export function aiSummary(commits: readonly SampledCommit[]): WrappedStats['ai'] {
  const byTool = { claude: 0, copilot: 0, cursor: 0, devin: 0, other: 0 };
  let coauthored = 0;
  for (const commit of commits) {
    const tools = new Set<AiTool>();
    for (const co of parseCoAuthors(commit.message)) {
      const tool = aiToolOf(co);
      if (tool) tools.add(tool);
    }
    if (tools.size) coauthored++;
    for (const tool of tools) byTool[tool]++;
  }
  return { sampled: commits.length, coauthored, byTool };
}

const isMerge = (title: string) => /^merge\b/i.test(title);

/** true si el título es «fix» o empieza con «fix» (fix:, fix(api):, Fixed, fixes #3…), pero no «fixture». */
export function isFixTitle(title: string): boolean {
  const cleaned = title.trim().replace(/^(:[a-z0-9_+-]+:\s*)+/i, '');
  return /^[^\p{L}\p{N}]*fix(?:e[sd]|ing)?(?![\p{L}\p{N}])/iu.test(cleaned);
}

// Palabras vacías en inglés y español, más el ruido de los merges y de git.
const STOPWORDS = new Set(
  (
    'the and for with from into onto that this these those than then there their them they you your yours our ours ' +
    'was were are is be been being has have had having its not but all any can could would should will just ' +
    'also some more most very what when where which who whom why how out off over under again about after before ' +
    'while because until via per too yet nor only own same such each both few other here now did does doing done ' +
    'get got let lets use used using one two new old via etc his her him she hers its' +
    ' merge merged merging branch branches pull request requests main master develop origin remote tracking head ' +
    'del las los una unos unas por para con sin sobre entre desde hasta hacia que qué como cómo cuando cuándo donde ' +
    'dónde quien quién cual cuál más menos muy pero porque pues este esta esto estos estas ese esa eso esos esas ' +
    'aquel aquella sus suyo suya nos les lo le la el en es son ser fue era han hay al ya no si sí tan también ' +
    'todo toda todos todas otro otra otros otras mismo misma cada algo nada ante bajo según tras mis tus' +
    // Prefijos de commits convencionales y verbos genéricos: dicen poco de la persona. «fix» ya tiene su propio contador.
    ' feat feature features fix fixes fixed fixing chore chores docs doc refactor test tests testing build perf ' +
    'style revert release bump deps update updates updated add added adds remove removed initial commit wip'
  ).split(/\s+/),
);

/** Palabra más repetida en los títulos (contada una vez por título). null si ninguna se repite. */
export function topWord(titles: readonly string[], exclude: readonly string[] = []): string | null {
  const skip = new Set(exclude.map((w) => w.toLowerCase()));
  const counts = new Map<string, number>();
  for (const title of titles) {
    if (isMerge(title)) continue;
    const text = title
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .replace(/\S+@\S+/g, ' ');
    const unique = new Set(text.match(/\p{L}[\p{L}\p{M}]*/gu) ?? []);
    for (const word of unique) {
      if (word.length < 3 || STOPWORDS.has(word) || skip.has(word) || PROFANITY.test(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  let bestCount = 1;
  for (const [word, count] of counts) if (count > bestCount) [best, bestCount] = [word, count];
  return best;
}

// Límites de palabra que entienden acentos y ñ (el \b de JavaScript solo conoce ASCII).
const words = (pattern: RegExp) =>
  new RegExp(String.raw`(?<![\p{L}\p{N}_])(?:${pattern.source})(?![\p{L}\p{N}_])`, 'iu');

/** Pistas de un mensaje honesto o gracioso, en inglés y español, con su peso. */
const HONEST_HINTS: [RegExp, number][] = [
  [words(/(?:on|in) my (?:machine|computer|laptop)|en mi (?:m[aá]quina|compu|computadora|pc|laptop)/), 6],
  [words(/(?:it|now|finally|somehow) works?|(?:ya|ahora|por fin) funciona|funciona(?:ba)?/), 3],
  [words(/works?/), 1],
  [words(/please|plz|pls|por ?favor|porfa/), 4],
  [words(/idk|i (?:don'?t|do not) know|no idea|ni idea|no s[eé]/), 5],
  [words(/why|por ?qu[eé]/), 2],
  [words(/final/), 2],
  [words(/final[\s_-]*(?:final|v?\d+|for real|de verdad|ahora s[ií])/), 3],
  [words(/wip/), 2],
  [words(/asdf\w*|qwerty|asd|jkl/), 4],
  [words(/hack(?:y|ish|s)?/), 3],
  [words(/magic(?:al|ally)?|magia|m[aá]gicamente/), 4],
  [words(/sorry|my bad|perd[oó]n|disculpas?/), 4],
  [words(/w?h?oops|ups(?=!|$)/), 4],
  [/\?{2,}|!{3,}/, 3],
  [words(/again|otra vez|de nuevo|another (?:fix|try|attempt)|otro (?:fix|intento)/), 2],
  [words(/maybe|hopefully|pray(?:ing)?|ojal[aá]|quiz[aá]s?|tal vez/), 3],
  [words(/temp(?:orary)?|for now|temporal|por ahora/), 2],
  [words(/friday|viernes/), 3],
  [words(/don'?t (?:ask|touch)|do not (?:ask|touch)|no (?:tocar|toques|preguntes)/), 5],
  [words(/lol|jaja\w*|haha\w*/), 3],
  [words(/finally|por fin/), 3],
  [words(/yolo/), 4],
  [words(/(?:test(?:ing)?|probando) (?:in|en) prod(?:uction|ucci[oó]n)?/), 5],
  [words(/i think|creo que|probably|supposedly|supuestamente/), 2],
  [words(/help|ayuda/), 2],
];
const MIN_HONEST_SCORE = 4;
const MAX_MESSAGE_LENGTH = 72;

// Nada explícito: si el mensaje tiene una de estas, no se muestra.
const PROFANITY = words(
  /fuck\w*|shit\w*|wtf|damn\w*|crap|bitch\w*|asshole|bastard|mierda|carajo|put[ao]s?|joder|jodid[ao]|co[ñn]o|verga|pendej\w*|cabr[oó]n\w*|culo|chingad\w*|hostia/,
);

/** true si el texto tiene URLs, correos, menciones o algo que parezca un secreto. */
export function looksUnsafe(text: string): boolean {
  if (/https?:\/\/|www\.|\S+@\S+\.\S+|(^|\s)@[a-z\d-]+/i.test(text)) return true;
  if (/\b(gh[pousr]_|github_pat_|sk-|sk_live_|pk_live_|xox[abprs]-|AKIA|AIza|eyJ)[\w-]{6,}/.test(text)) return true;
  if (/\b[a-f\d]{32,}\b/i.test(text)) return true;
  return (text.match(/[A-Za-z\d]{20,}/g) ?? []).some((run) => /\d/.test(run) && /[A-Za-z]/.test(run));
}

/** Puntaje de «honestidad» de un título. 0 si no se puede mostrar. */
export function honestyScore(title: string): number {
  if (!title || isMerge(title) || /^revert\b/i.test(title)) return 0;
  if (PROFANITY.test(title) || looksUnsafe(title)) return 0;
  let score = 0;
  for (const [hint, weight] of HONEST_HINTS) if (hint.test(title)) score += weight;
  if (Array.from(title).length > MAX_MESSAGE_LENGTH) score -= 2;
  return score;
}

const truncate = (text: string, max: number): string => {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
};

const toUtcIso = (date: string): string => {
  const ms = Date.parse(date);
  return Number.isFinite(ms) ? new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z') : date;
};

/** El mensaje más honesto o gracioso: más puntaje, después el más corto, después el más viejo. */
export function pickHonest(commits: readonly SampledCommit[]): WrappedStats['messages']['honest'] {
  let best: { commit: SampledCommit; title: string; score: number } | null = null;
  for (const commit of commits) {
    const title = headline(commit.message).replace(/\s+/g, ' ');
    const score = honestyScore(title);
    if (score < MIN_HONEST_SCORE) continue;
    if (
      !best ||
      score > best.score ||
      (score === best.score && title.length < best.title.length) ||
      (score === best.score && title.length === best.title.length && commit.authoredDate < best.commit.authoredDate)
    ) {
      best = { commit, title, score };
    }
  }
  if (!best) return null;
  return { message: truncate(best.title, MAX_MESSAGE_LENGTH), date: toUtcIso(best.commit.authoredDate), repo: best.commit.repo };
}

export function messageSummary(commits: readonly SampledCommit[], login: string): WrappedStats['messages'] {
  const titles = commits.map((c) => headline(c.message));
  return {
    sampled: commits.length,
    fixCount: titles.filter(isFixTitle).length,
    topWord: topWord(titles, [login]),
    honest: pickHonest(commits),
  };
}

/** 168 valores (domingo 00 h primero) con los commits por día y hora UTC. */
export function weekHourHistogram(commits: readonly SampledCommit[]): number[] {
  const out = new Array<number>(168).fill(0);
  for (const commit of commits) {
    const date = new Date(commit.authoredDate);
    if (Number.isNaN(date.getTime())) continue;
    const i = date.getUTCDay() * 24 + date.getUTCHours();
    out[i] = (out[i] ?? 0) + 1;
  }
  return out;
}
