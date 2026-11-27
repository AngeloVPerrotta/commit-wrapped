// Textos de la interfaz. Cada idioma se escribe por separado, no se traduce del otro.
// Español: neutro para Latinoamérica y España, con tuteo y sin modismos regionales.

export const LANGS = ['es', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (value: string | null | undefined): value is Lang => value === 'es' || value === 'en';

const es = {
  locale: 'es',
  ogLocale: 'es_LA',
  meta: {
    title: 'Commit Wrapped: tu GitHub Wrapped 2026 en español',
    description:
      'Tu año en GitHub contado como una historia: contribuciones, tu crew, tus días sin tokens y tus mejores mensajes de commit. Gratis y listo para compartir.',
  },
  nav: { star: 'Dale una estrella', switchTo: 'English', skip: 'Ir al contenido' },
  hero: {
    eyebrow: 'Edición 2026',
    titleA: 'Tu 2026 en GitHub, contado como una ',
    titleMark: 'historia',
    titleB: '.',
    sub: 'Contribuciones, tu crew, tus días sin tokens y tus peores mensajes de commit. En un minuto y listo para compartir.',
    inputLabel: 'Tu usuario de GitHub',
    placeholder: 'tu-usuario',
    cta: 'Ver mi Wrapped',
    privateQ: '¿Programas en repos privados?',
    connect: 'Conectar con GitHub',
    connectNote: 'Suma tus contribuciones privadas. Solo lectura: nunca vemos tu código.',
    trust: ['Gratis', 'Sin registrarte', 'Código abierto'],
    invalid: 'Ese usuario no parece válido. Usa letras, números y guiones.',
  },
  demo: {
    title: 'Así se ve tu año',
    sub: 'Doce pantallas con música, a tu ritmo. Toca el teléfono para avanzar.',
    sample: 'Datos de ejemplo',
    contributions: 'contribuciones',
    peak: (weekdayDate: string, count: string) => `Tu día más activo: ${weekdayDate}, con ${count} contribuciones.`,
    tokensLabel: 'días sin tokens',
    tokensJoke: 'No es que no quisieras programar.',
    honestTitle: 'Tu commit más honesto del año',
    honestMeta: '14 de agosto, 03:12',
    honestCommit: 'no sé qué hice pero funciona',
    commits: [
      'fix', 'fix 2', 'ahora sí', 'wip', 'revert "ahora sí"', 'typo', 'cambios', 'final', 'final final', 'asdf',
      'update', 'esto no debería funcionar', 'arreglo lo que rompí ayer', 'please work', '.', 'fix (de verdad)',
      'quito console.log', 'agrego console.log', 'refactor (perdón)', "merge branch 'main' into main", 'probando',
      'va así', 'cosas',
    ],
    next: 'Siguiente pantalla',
  },
  features: {
    title: 'Lo que vas a ver',
    items: [
      { key: 'crew', title: 'Tu crew', body: 'Las tres personas con las que más programaste. Al compartir, las etiquetas y ellas hacen el suyo.' },
      { key: 'tokens', title: 'Días sin tokens', body: 'Los días sin commits no fueron pereza: te quedaste sin tokens. Los contamos igual.' },
      { key: 'honest', title: 'Tu commit más honesto', body: 'Cuántas veces escribiste «fix», a qué hora programas y el mensaje que mejor te define.' },
      { key: 'ai', title: 'Tu año con IA', body: 'Qué parte de tus commits tuvo coautor IA: Claude, Copilot, Cursor y compañía.' },
    ],
  },
  readme: {
    title: 'Llévalo a tu README',
    body: 'Una tarjeta que se actualiza sola hasta el 31 de diciembre. La pegas en tu perfil de GitHub y queda ahí todo el año.',
    copy: 'Copiar markdown',
    copied: 'Copiado',
    snippetLabel: 'Markdown para tu README',
  },
  share: {
    title: 'Compártelo donde quieras',
    body: 'Cada red recibe su formato: historia vertical, post para el feed o link con vista previa.',
  },
  faq: {
    title: 'Preguntas frecuentes',
    items: [
      { q: '¿Es oficial de GitHub?', a: 'No. Commit Wrapped es un proyecto independiente y de código abierto que usa la API pública de GitHub.' },
      { q: '¿Qué datos usa?', a: 'Con tu usuario, solo datos públicos: contribuciones, repositorios públicos, pull requests y reviews. Si conectas tu cuenta, también la cantidad de contribuciones privadas, nunca su contenido.' },
      { q: 'Mi gráfico está casi vacío. ¿Qué hago?', a: 'Si programas en repos privados, conecta tu cuenta con GitHub o activa «Private contributions» en la configuración de tu perfil.' },
      { q: '¿Cada cuánto se actualiza?', a: 'Una vez por día, hasta el 31 de diciembre de 2026.' },
      { q: '¿Cuánto cuesta?', a: 'Nada. Si te gusta, dale una estrella al repositorio.' },
    ],
  },
  footer: {
    madeBy: 'Hecho por',
    repo: 'Código abierto en GitHub',
    disclaimer: 'Commit Wrapped es un proyecto independiente y no está afiliado a GitHub, Inc.',
  },
  card: {
    heading: 'COMMIT WRAPPED',
    contributions: 'contribuciones en GitHub',
    streak: 'RACHA',
    days: (n: number) => (n === 1 ? '1 día' : `${n} días`),
    topLang: 'LENGUAJE',
    noTokens: 'DÍAS SIN TOKENS',
  },
  soon: {
    title: (user: string) => `El Wrapped de @${user} se está armando`,
    body: 'Lanzamos el jueves 3 de diciembre. Vuelve ese día y lo ves completo.',
    back: 'Volver al inicio',
  },
  notFound: { title: 'Esta página no existe', body: 'Puede que el link esté mal escrito.', back: 'Volver al inicio' },
};

export type Strings = typeof es;

const en: Strings = {
  locale: 'en',
  ogLocale: 'en_US',
  meta: {
    title: 'Commit Wrapped: your GitHub Wrapped 2026',
    description:
      'Your year on GitHub told as a story: contributions, your crew, your out-of-tokens days and your best commit messages. Free and ready to share.',
  },
  nav: { star: 'Star it', switchTo: 'Español', skip: 'Skip to content' },
  hero: {
    eyebrow: '2026 edition',
    titleA: 'Your 2026 on GitHub, told as a ',
    titleMark: 'story',
    titleB: '.',
    sub: 'Contributions, your crew, your out-of-tokens days and your worst commit messages. One minute, ready to share.',
    inputLabel: 'Your GitHub username',
    placeholder: 'your-username',
    cta: 'See my Wrapped',
    privateQ: 'Do you code in private repos?',
    connect: 'Connect GitHub',
    connectNote: 'Adds your private contributions. Read-only: we never see your code.',
    trust: ['Free', 'No sign-up', 'Open source'],
    invalid: "That username doesn't look right. Use letters, numbers and hyphens.",
  },
  demo: {
    title: 'This is your year',
    sub: 'Twelve screens with music, at your own pace. Tap the phone to move on.',
    sample: 'Sample data',
    contributions: 'contributions',
    peak: (weekdayDate: string, count: string) => `Your busiest day: ${weekdayDate}, with ${count} contributions.`,
    tokensLabel: 'days out of tokens',
    tokensJoke: "It's not that you didn't want to code.",
    honestTitle: 'Your most honest commit of the year',
    honestMeta: 'August 14, 3:12 AM',
    honestCommit: 'no idea what I did but it works',
    commits: [
      'fix', 'fix 2', 'ok now it works', 'wip', 'revert "ok now it works"', 'typo', 'changes', 'final', 'final final',
      'asdf', 'update', 'this should not work', "fix what I broke yesterday", 'please work', '.', 'fix (for real)',
      'remove console.log', 'add console.log', 'refactor (sorry)', "merge branch 'main' into main", 'testing',
      'ship it', 'stuff',
    ],
    next: 'Next screen',
  },
  features: {
    title: "What you'll see",
    items: [
      { key: 'crew', title: 'Your crew', body: "The three people you coded with the most. Tag them when you share and they'll make theirs." },
      { key: 'tokens', title: 'Out-of-tokens days', body: "Days without commits weren't laziness. You ran out of tokens. We count them anyway." },
      { key: 'honest', title: 'Your most honest commit', body: 'How many times you wrote “fix”, when you code, and the message that sums you up.' },
      { key: 'ai', title: 'Your year with AI', body: 'How many of your commits had an AI co-author: Claude, Copilot, Cursor and friends.' },
    ],
  },
  readme: {
    title: 'Put it on your README',
    body: 'A card that updates itself until December 31. Paste it on your GitHub profile and it stays there all year.',
    copy: 'Copy markdown',
    copied: 'Copied',
    snippetLabel: 'Markdown for your README',
  },
  share: {
    title: 'Share it anywhere',
    body: 'Every network gets its own format: a vertical story, a feed post or a link with a preview.',
  },
  faq: {
    title: 'Questions',
    items: [
      { q: 'Is this official from GitHub?', a: 'No. Commit Wrapped is an independent, open source project built on the public GitHub API.' },
      { q: 'What data does it use?', a: 'With just your username, public data only: contributions, public repositories, pull requests and reviews. If you connect your account, it also counts private contributions, never their content.' },
      { q: 'My graph is almost empty. What now?', a: 'If you code in private repos, connect your GitHub account or turn on “Private contributions” in your profile settings.' },
      { q: 'How often does it update?', a: 'Once a day, until December 31, 2026.' },
      { q: 'How much does it cost?', a: 'Nothing. If you like it, star the repository.' },
    ],
  },
  footer: {
    madeBy: 'Made by',
    repo: 'Open source on GitHub',
    disclaimer: 'Commit Wrapped is an independent project and is not affiliated with GitHub, Inc.',
  },
  card: {
    heading: 'COMMIT WRAPPED',
    contributions: 'contributions on GitHub',
    streak: 'STREAK',
    days: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    topLang: 'LANGUAGE',
    noTokens: 'OUT-OF-TOKENS DAYS',
  },
  soon: {
    title: (user: string) => `@${user}'s Wrapped is on its way`,
    body: 'We launch on Thursday, December 3. Come back that day to see all of it.',
    back: 'Back to home',
  },
  notFound: { title: "This page doesn't exist", body: 'The link may be mistyped.', back: 'Back to home' },
};

export const STRINGS: Record<Lang, Strings> = { es, en };

/** Países donde, si el navegador no dice nada útil, mostramos español. */
export const SPANISH_COUNTRIES = new Set([
  'AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'ES', 'GQ', 'GT', 'HN', 'MX', 'NI', 'PA', 'PE', 'PR', 'PY', 'SV', 'UY', 'VE',
]);

/**
 * Elige el idioma: 1) el que la persona ya eligió (cookie), 2) el idioma del navegador,
 * 3) el país de la conexión, 4) inglés.
 */
export function detectLang(input: { cookie?: string | null; acceptLanguage?: string | null; country?: string | null }): Lang {
  if (isLang(input.cookie)) return input.cookie;
  const ranked = (input.acceptLanguage ?? '')
    .split(',')
    .map((part, order) => {
      const [tag = '', ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { base: tag.toLowerCase().slice(0, 2), q: q ? Number(q.slice(2)) || 0 : 1, order };
    })
    .filter((entry) => entry.base && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.order - b.order);
  for (const entry of ranked) if (isLang(entry.base)) return entry.base;
  if (input.country && SPANISH_COUNTRIES.has(input.country.toUpperCase())) return 'es';
  return 'en';
}

export { normalizeLogin } from './login';
