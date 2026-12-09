// Modelo de la historia: qué pantallas van, qué variante de cada chiste y todos los textos ya formateados.
// Lo usan el servidor (HTML completo, sin JavaScript) y el navegador, que lo vuelve a calcular con la zona
// horaria de quien mira y corrige los textos que dependen de la hora.
import { STRINGS, type Lang } from './i18n';
import { level } from './stats';
import { looksEmpty, timeHabits, toLocalWeekHours, type WrappedStats } from './wrapped';

export type ScreenKey =
  | 'cover'
  | 'year'
  | 'busiest'
  | 'streak'
  | 'hours'
  | 'friday'
  | 'languages'
  | 'projects'
  | 'messages'
  | 'crew'
  | 'ai'
  | 'archetype'
  | 'empty'
  | 'credits';

/** Paleta de cada pantalla: «paper» sigue el tema del sistema; las otras son fijas. */
export type Tone = 'paper' | 'accent' | 'night' | 'term' | 'cinema';

export const SCREEN_TONE: Record<ScreenKey, Tone> = {
  cover: 'paper',
  year: 'paper',
  busiest: 'accent',
  streak: 'paper',
  hours: 'night',
  friday: 'paper',
  languages: 'paper',
  projects: 'accent',
  messages: 'term',
  crew: 'paper',
  ai: 'paper',
  archetype: 'accent',
  empty: 'paper',
  credits: 'cinema',
};

/** Cuánto dura cada pantalla antes de avanzar sola (ms). 0 = espera a la persona. */
export const SCREEN_MS: Record<ScreenKey, number> = {
  cover: 0,
  year: 7600,
  busiest: 6600,
  streak: 7600,
  hours: 7200,
  friday: 7200,
  languages: 7000,
  projects: 7000,
  messages: 8400,
  crew: 7000,
  ai: 7400,
  archetype: 7600,
  empty: 14000,
  credits: 10000,
};

export type ArchetypeKey = 'reviewer' | 'owl' | 'vibe' | 'friday' | 'firefighter' | 'steady' | 'builder';

/**
 * Dibujos de 9 × 9 para cada personaje. «.» apagado, «1» verde claro, «2» blanco, «3» verde oscuro.
 */
export const ARCHETYPE_ART: Record<ArchetypeKey, readonly string[]> = {
  owl: ['1.......1', '11.....11', '111111111', '122111221', '123111321', '111131111', '.1111111.', '.1111111.', '..2...2..'],
  firefighter: ['....1....', '...11....', '...111...', '..11111.1', '.1121111.', '.1122211.', '112222211', '112222211', '.1122211.'],
  reviewer: ['.11111...', '1.....1..', '1.22..1..', '1.2...1..', '1.....1..', '.11111...', '.....11..', '......11.', '.......11'],
  friday: ['....1....', '...111...', '...121...', '...111...', '...111...', '..11111..', '.11.1.11.', '....2....', '...2.2...'],
  vibe: ['....2....', '....1....', '.1111111.', '.1111111.', '112111211', '.1111111.', '.1121211.', '.1111111.', '..1...1..'],
  steady: ['........2', '......2.1', '....2.1.1', '..2.1.1.1', '2.1.1.1.1', '1.1.1.1.1', '1.1.1.1.1', '1.1.1.1.1', '1.1.1.1.1'],
  builder: ['.1111111.', '111111111', '.1111111.', '....2....', '....2....', '....2....', '....2....', '....2....', '...222...'],
};

export interface StoryTime {
  /** Como `Date.prototype.getTimezoneOffset()`: UTC−3 → 180. Se usa para el histograma semanal. */
  offsetMinutes: number;
  /** Offset en una fecha puntual (cambia con el horario de verano). Si falta, `offsetMinutes`. */
  offsetAt?: (date: Date) => number;
}

export interface Role {
  role: string;
  name: string;
}

export interface CrewCard {
  login: string;
  avatarUrl: string;
  stats: string;
  ident: number[];
}

export interface StoryModel {
  lang: Lang;
  year: number;
  login: string;
  name: string | null;
  isEmpty: boolean;
  screens: ScreenKey[];
  /** Color del lenguaje principal (para la disolución en píxeles). */
  langColor: string;
  cover: { kicker: string; title: string };
  calendar: { offset: number; levels: number[]; through: number; peak: number; streak: [number, number] | null };
  total: { value: number; text: string; unit: string; line: string; parts: { key: string; label: string; text: string }[] };
  busiest: { count: number; text: string; unit: string; date: string; line: string };
  streak: { value: number; text: string; unit: string; line: string };
  tokens: { value: number; text: string; unit: string; line: string };
  hours: {
    has: boolean;
    peakHour: number;
    peakText: string;
    bandLine: string;
    nightValue: number;
    nightText: string;
    nightUnit: string;
    nightLine: string;
    /** Bloques encendidos por hora (0–8). */
    blocks: number[];
  };
  friday: { value: number; text: string; unit: string; line: string; status: string; held: boolean };
  languages: {
    has: boolean;
    name: string;
    shareText: string;
    line: string;
    list: { name: string; color: string; pct: string }[];
    /** 100 celdas: 0–2 = índice del lenguaje, 3 = el resto. */
    waffle: number[];
  };
  projects: { has: boolean; items: { rank: string; name: string; commits: string; width: number }[]; line: string; note: string };
  messages: {
    has: boolean;
    fixValue: number;
    fixText: string;
    fixAria: string;
    fixLine: string;
    topWordLine: string | null;
    honest: { message: string; meta: string; long: boolean } | null;
    /** Filas del rebobinado de git log; la del commit honesto está en `honestRow`. */
    rows: { hash: string; message: string }[];
    honestRow: number;
  };
  crew: { has: boolean; title: string; members: CrewCard[] };
  ai: {
    has: boolean;
    value: number;
    pctText: string;
    cells: number;
    toolLine: string | null;
    line: string;
    note: string;
    tools: { name: string; text: string; share: number }[];
  };
  archetype: { key: ArchetypeKey; name: string; line: string; evidence: string; art: readonly string[] };
  credits: { roles: Role[] };
}

const DAY = 86400000;

/** Índice del día (0 = 1 de enero) de una fecha YYYY-MM-DD. */
export function dayIndexOf(year: number, isoDate: string): number {
  const t = Date.parse(`${isoDate.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(t) ? -1 : Math.round((t - Date.UTC(year, 0, 1)) / DAY);
}

/** Primer y último día de la racha más larga dentro del calendario. */
export function longestStreakRange(days: readonly number[]): [number, number] | null {
  let best = 0;
  let end = -1;
  let run = 0;
  days.forEach((value, i) => {
    run = value > 0 ? run + 1 : 0;
    if (run > best) {
      best = run;
      end = i;
    }
  });
  return best > 0 ? [end - best + 1, end] : null;
}

/** Identicon de 5 × 5 simétrico, al estilo de GitHub, con niveles de la escala verde (0 = apagado). */
export function identicon(login: string): number[] {
  let h = 0x811c9dc5;
  for (const ch of login.toLowerCase()) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const tone = 2 + ((h >>> 24) % 3);
  const cells: number[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const c = col < 3 ? col : 4 - col;
      cells.push((h >>> (row * 3 + c)) & 1 ? tone : 0);
    }
  }
  if (!cells.some(Boolean)) cells[12] = tone;
  return cells;
}

/** Hash corto de mentira para las filas decorativas del git log. */
const fakeHash = (i: number) => ((Math.imul(i + 11, 2654435761) >>> 0) >>> 4).toString(16).padStart(7, '0').slice(0, 7);

const TOOL_NAMES: Record<keyof WrappedStats['ai']['byTool'], string> = {
  claude: 'Claude',
  copilot: 'Copilot',
  cursor: 'Cursor',
  devin: 'Devin',
  other: '',
};

export function buildStory(stats: WrappedStats, lang: Lang, time: StoryTime): StoryModel {
  const s = STRINGS[lang];
  const t = s.story;
  const nf = new Intl.NumberFormat(lang);
  const n = (v: number) => nf.format(v);
  const pf = new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0 });
  const pct = (v: number) => pf.format(v > 0 && v < 0.01 ? 0.01 : v);
  const offsetAt = time.offsetAt ?? (() => time.offsetMinutes);
  const year = stats.year;
  const days = stats.days ?? [];
  const isEmpty = looksEmpty(stats);

  // ---------- calendario ----------
  const offset = new Date(Date.UTC(year, 0, 1)).getUTCDay();
  const throughRaw = dayIndexOf(year, stats.through || `${year}-12-31`);
  const through = Math.min(days.length - 1, throughRaw < 0 ? days.length - 1 : throughRaw);
  const peak = Math.max(0, dayIndexOf(year, stats.busiestDay?.date ?? ''));
  const calendar = { offset, levels: days.map(level), through, peak, streak: longestStreakRange(days.slice(0, through + 1)) };

  // ---------- total ----------
  const total = stats.total;
  const b = stats.breakdown;
  const parts = (
    [
      ['commits', b.commits],
      ['pullRequests', b.pullRequests],
      ['reviews', b.reviews],
      ['issues', b.issues],
      ['private', b.private],
    ] as const
  )
    .filter(([, v]) => v > 0)
    .map(([key, v]) => ({ key, label: t.year.parts[key], text: n(v) }));

  // ---------- día más activo ----------
  const peakDate = new Date(Date.UTC(year, 0, 1 + peak));
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' }).format(peakDate);
  const month = new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(peakDate);
  const busiestDate =
    lang === 'es'
      ? `${weekday} ${peakDate.getUTCDate()} de ${month}`
      : new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(peakDate);
  const busiestCount = stats.busiestDay?.count ?? 0;
  const wd = peakDate.getUTCDay();
  const busiestLine = busiestCount >= 30 ? t.busiest.huge : wd === 0 || wd === 6 ? t.busiest.weekend : t.busiest.weekday;

  // ---------- racha y días sin tokens ----------
  const longest = stats.streak?.longest ?? 0;
  const noToken = stats.noTokenDays ?? 0;

  // ---------- horario ----------
  const local = toLocalWeekHours(stats.weekHourUtc ?? [], time.offsetMinutes);
  const habits = timeHabits(local);
  const maxHour = Math.max(1, ...habits.byHour);
  const peakHour = habits.peakHour ?? 0;
  const hourText = (h: number) =>
    lang === 'es'
      ? `${String(h).padStart(2, '0')}:00`
      : new Intl.DateTimeFormat('en', { hour: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 1, h)));
  const band = peakHour < 5 ? t.hours.night : peakHour < 12 ? t.hours.morning : peakHour < 19 ? t.hours.afternoon : t.hours.evening;
  const night = habits.night;
  const nightLine = night === 0 ? t.hours.nightZero : night < Math.max(10, habits.sampled * 0.08) ? t.hours.nightFew : t.hours.nightMany;

  // ---------- viernes ----------
  const friday = habits.fridayLate;
  const fridayMany = friday >= 10 && friday >= habits.sampled * 0.03;
  const fridayLine = friday === 0 ? t.friday.zero : fridayMany ? t.friday.many : t.friday.few;

  // ---------- lenguajes ----------
  const langs = (stats.languages ?? []).filter((l) => l.share > 0).slice(0, 3);
  const top = langs[0];
  const second = langs[1];
  const waffle: number[] = [];
  langs.forEach((l, i) => {
    const cells = Math.max(1, Math.round(l.share * 100));
    for (let k = 0; k < cells && waffle.length < 100; k++) waffle.push(i);
  });
  while (waffle.length < 100) waffle.push(3);
  const about = top ? t.languages.about[top.name] : undefined;
  const langLine = !top
    ? ''
    : about
      ? about
      : top.share >= 0.7 || !second
      ? t.languages.loyal(top.name)
      : top.share >= 0.45
        ? t.languages.lead(top.name, second.name)
        : t.languages.poly;

  // ---------- proyectos (solo repos públicos) ----------
  const own = `${stats.login.toLowerCase()}/`;
  const repos = (stats.topRepos ?? []).filter((r) => r.commits > 0).slice(0, 5);
  const maxCommits = Math.max(1, ...repos.map((r) => r.commits));
  const repoSum = repos.reduce((sum, r) => sum + r.commits, 0);
  const hasProjects = repos.length > 0;
  const projectName = (full: string) => (full.toLowerCase().startsWith(own) ? full.slice(own.length) : full);
  const projectsLine =
    repos.length === 1 ? t.projects.one : repos[0] && repos[0].commits >= repoSum * 0.5 ? t.projects.focus(projectName(repos[0].name)) : t.projects.spread;

  // ---------- mensajes ----------
  const m = stats.messages;
  const fix = m?.fixCount ?? 0;
  const fixLine = fix === 0 ? t.messages.fixZero : fix < 20 ? t.messages.fixFew : fix < 100 ? t.messages.fixSome : t.messages.fixMany;
  const topWord = m?.topWord?.trim() || null;
  const honest = m?.honest ?? null;
  let honestModel: StoryModel['messages']['honest'] = null;
  if (honest) {
    const d = new Date(honest.date);
    const l = new Date(d.getTime() - offsetAt(d) * 60000);
    const mo = new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' }).format(l);
    const hm = new Intl.DateTimeFormat(lang, { hour: lang === 'es' ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: lang === 'es' ? 'h23' : 'h12', timeZone: 'UTC' }).format(l);
    const when = lang === 'es' ? `${l.getUTCDate()} de ${mo}, ${hm}` : `${mo} ${l.getUTCDate()}, ${hm}`;
    honestModel = { message: honest.message, meta: `${when} · ${honest.repo}`, long: honest.message.length > 30 };
  }
  const pool = s.demo.commits;
  const HONEST_ROW = 30;
  const rows = Array.from({ length: 36 }, (_, i) => ({
    hash: fakeHash(i),
    message: i === HONEST_ROW && honest ? honest.message : pool[(i * 7 + 3) % pool.length] ?? 'fix',
  }));

  // ---------- crew ----------
  const members: CrewCard[] = (stats.crew ?? []).slice(0, 3).map((c) => ({
    login: c.login,
    avatarUrl: c.avatarUrl,
    stats: [c.reviews > 0 ? t.crew.reviews(c.reviews, n(c.reviews)) : '', c.coauthored > 0 ? t.crew.coauthored(c.coauthored, n(c.coauthored)) : '']
      .filter(Boolean)
      .join(' · '),
    ident: identicon(c.login),
  }));

  // ---------- IA ----------
  const ai = stats.ai;
  const aiValue = ai && ai.sampled > 0 ? ai.coauthored / ai.sampled : 0;
  const toolEntries = ai
    ? (Object.entries(ai.byTool) as [keyof typeof TOOL_NAMES, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    : [];
  const mainTool = ai && ai.coauthored > 0 ? toolEntries[0]?.[0] : undefined;
  const toolLine = !mainTool || mainTool === 'other' ? null : mainTool === 'copilot' ? t.ai.toolCopilot : t.ai.tool(TOOL_NAMES[mainTool]);
  const aiLine = aiValue === 0 ? t.ai.zero : aiValue < 0.15 ? t.ai.low : aiValue < 0.5 ? t.ai.mid : t.ai.high;
  const toolSum = toolEntries.reduce((a, [, v]) => a + v, 0) || 1;

  // ---------- personaje ----------
  const sampled = habits.sampled;
  let arch: ArchetypeKey = 'builder';
  let evidence = t.archetype.evidence.builder(n(total));
  if (b.reviews > b.commits && b.reviews >= 10) {
    arch = 'reviewer';
    evidence = t.archetype.evidence.reviewer(n(b.reviews), n(b.commits));
  } else if (sampled >= 30 && night / sampled >= 0.2) {
    arch = 'owl';
    evidence = t.archetype.evidence.owl(n(night));
  } else if (ai && ai.sampled >= 20 && aiValue >= 0.5) {
    arch = 'vibe';
    evidence = t.archetype.evidence.vibe(pct(aiValue));
  } else if (sampled >= 30 && friday / sampled >= 0.08) {
    arch = 'friday';
    evidence = t.archetype.evidence.friday(n(friday));
  } else if (m && m.sampled >= 20 && fix / m.sampled >= 0.2) {
    arch = 'firefighter';
    evidence = t.archetype.evidence.firefighter(n(fix));
  } else if (longest >= 21) {
    arch = 'steady';
    evidence = t.archetype.evidence.steady(n(longest));
  }
  const archName = t.archetype[arch].name;

  // ---------- pantallas ----------
  const hasHours = sampled > 0;
  const hasLangs = Boolean(top);
  const hasMessages = Boolean(m && m.sampled > 0);
  const hasCrew = members.length > 0;
  const hasAi = Boolean(ai && ai.sampled > 0);
  const screens: ScreenKey[] = isEmpty
    ? ['cover', 'empty', 'credits']
    : [
        'cover',
        'year',
        ...(busiestCount > 0 ? (['busiest'] as const) : []),
        'streak',
        ...(hasHours ? (['hours', 'friday'] as const) : []),
        ...(hasLangs ? (['languages'] as const) : []),
        ...(hasProjects ? (['projects'] as const) : []),
        ...(hasMessages ? (['messages'] as const) : []),
        ...(hasCrew ? (['crew'] as const) : []),
        ...(hasAi ? (['ai'] as const) : []),
        'archetype',
        'credits',
      ];

  // ---------- créditos ----------
  const c = t.credits;
  const roles: Role[] = [{ role: c.starring, name: stats.name ? `${stats.name} (@${stats.login})` : `@${stats.login}` }];
  if (!isEmpty) {
    if (hasCrew) roles.push({ role: c.costars, name: members.map((x) => `@${x.login}`).join(' · ') });
    if (top) roles.push({ role: c.language, name: top.name });
    roles.push({ role: c.character, name: archName });
    if (hasHours) roles.push({ role: c.schedule, name: c.scheduleValue(hourText(peakHour)) });
    if (mainTool && mainTool !== 'other') roles.push({ role: c.sfx, name: TOOL_NAMES[mainTool] });
  }
  roles.push({ role: c.soundtrack, name: b.commits > 0 ? c.soundtrackValue(b.commits, n(b.commits)) : c.soundtrackAlt(n(total)) });

  return {
    lang,
    year,
    login: stats.login,
    name: stats.name,
    isEmpty,
    screens,
    langColor: top?.color || '#30a14e',
    cover: { kicker: t.cover.kicker(year), title: t.cover.title(year) },
    calendar,
    total: {
      value: total,
      text: n(total),
      unit: t.year.unit(total),
      line: total < 200 ? t.year.few : total < 1000 ? t.year.some : t.year.many,
      parts,
    },
    busiest: { count: busiestCount, text: n(busiestCount), unit: t.busiest.unit(busiestCount), date: busiestDate, line: busiestLine },
    streak: { value: longest, text: n(longest), unit: t.streak.unit(longest), line: longest <= 3 ? t.streak.few : longest < 21 ? t.streak.some : t.streak.many },
    tokens: { value: noToken, text: n(noToken), unit: t.streak.tokensUnit(noToken), line: noToken === 0 ? t.streak.tokensZero : t.streak.tokens },
    hours: {
      has: hasHours,
      peakHour,
      peakText: hourText(peakHour),
      bandLine: band,
      nightValue: night,
      nightText: n(night),
      nightUnit: t.hours.nightUnit(night),
      nightLine,
      blocks: habits.byHour.map((v) => (v > 0 ? Math.max(1, Math.round((v / maxHour) * 8)) : 0)),
    },
    friday: {
      value: friday,
      text: n(friday),
      unit: t.friday.unit(friday),
      line: fridayLine,
      status: friday === 0 ? t.friday.monday : t.friday.ok,
      held: friday === 0,
    },
    languages: {
      has: hasLangs,
      name: top?.name ?? '',
      shareText: top ? t.languages.share(pct(top.share)) : '',
      line: langLine,
      list: langs.map((l) => ({ name: l.name, color: l.color || '#8b949e', pct: pct(l.share) })),
      waffle,
    },
    projects: {
      has: hasProjects,
      items: repos.map((r, i) => ({
        rank: String(i + 1).padStart(2, '0'),
        name: projectName(r.name),
        commits: t.projects.commits(r.commits, n(r.commits)),
        width: Math.max(4, Math.round((r.commits / maxCommits) * 100)),
      })),
      line: projectsLine,
      note: t.projects.note,
    },
    messages: {
      has: hasMessages,
      fixValue: fix,
      fixText: n(fix),
      fixAria: t.messages.fixAria(n(fix)),
      fixLine,
      topWordLine: topWord ? (topWord.toLowerCase() === 'fix' ? t.messages.topWordFix : t.messages.topWord(topWord)) : null,
      honest: honestModel,
      rows,
      honestRow: HONEST_ROW,
    },
    crew: { has: hasCrew, title: members.length === 1 ? t.crew.titleOne : t.crew.title, members },
    ai: {
      has: hasAi,
      value: aiValue,
      pctText: pct(aiValue),
      cells: ai && ai.coauthored > 0 ? Math.max(1, Math.round(aiValue * 100)) : 0,
      toolLine,
      line: aiLine,
      note: t.ai.note(n(ai?.sampled ?? 0)),
      tools: toolEntries.map(([key, v]) => ({ name: key === 'other' ? t.ai.other : TOOL_NAMES[key], text: n(v), share: v / toolSum })),
    },
    archetype: { key: arch, name: archName, line: t.archetype[arch].line, evidence, art: ARCHETYPE_ART[arch] },
    credits: { roles },
  };
}

/** Lee un valor del modelo con una ruta como «hours.peakText» o «credits.roles.3.name». */
export function pick(model: StoryModel, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => (value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined), model);
}
