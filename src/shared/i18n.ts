// Textos de la interfaz. Cada idioma se escribe por separado, no se traduce del otro.
// Español: neutro para Latinoamérica y España, con tuteo y sin modismos regionales.

/** Datos ya formateados para el texto del post. */
export interface SharePostData {
  year: number;
  total: string;
  totalN: number;
  lang: string | null;
  tokens: string;
  tokensN: number;
}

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
    connectNote: 'Suma tus contribuciones privadas como cantidades, que se verán en tu link. Solo lectura: nunca vemos tu código ni los nombres de tus repos.',
    trust: ['Gratis', 'Sin registrarte', 'Código abierto'],
    invalid: 'Ese usuario no parece válido. Usa letras, números y guiones.',
    /** Aviso en la landing cuando «Conectar con GitHub» no se completó (?login=…). */
    loginNotice: {
      denied: 'Cancelaste la conexión con GitHub. Puedes ver tu Wrapped igual, solo con tu usuario.',
      state: 'La conexión con GitHub venció. Vuelve a intentarlo.',
      exchange: 'GitHub no respondió a tiempo. Vuelve a intentarlo en un momento.',
      unavailable: 'Conectar con GitHub no está disponible ahora. Usa tu usuario.',
    },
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
    /** Fila de botones en el cierre de la historia. */
    label: 'Compártelo',
    on: (network: string) => `Compartir en ${network}`,
    stories: 'Compartir en historias',
    copy: 'Copiar link',
    copied: 'Link copiado',
    copyFailed: 'No se pudo copiar. Mantén presionado el botón para copiar el link.',
    download: 'Descargar imagen',
    preparing: 'Preparando la imagen…',
    /** Texto del post. Se arma con los datos de la persona; el link va aparte. */
    post: (d: SharePostData): string => {
      const contrib = `${d.total} ${d.totalN === 1 ? 'contribución' : 'contribuciones'}`;
      const tokens = d.tokensN === 0 ? 'cero días sin tokens' : `${d.tokens} ${d.tokensN === 1 ? 'día' : 'días'} sin tokens`;
      return d.lang
        ? `Mi ${d.year} en GitHub: ${contrib}, ${d.lang} como lenguaje principal y ${tokens} 🟩`
        : `Mi ${d.year} en GitHub: ${contrib} y ${tokens} 🟩`;
    },
    postEmpty: (year: number) => `Mi ${year} en GitHub, contado como una historia.`,
    postSample: 'Así se ve un año en GitHub contado como una historia.',
    crew: (list: string, n: number) => (n === 1 ? `Mi crew del año: ${list}. ¿Ya viste el tuyo?` : `Mi crew del año: ${list}. ¿Ya vieron el suyo?`),
    invite: 'Haz el tuyo:',
    inviteAfterLink: 'Haz el tuyo en Commit Wrapped.',
  },
  /** Imágenes para compartir (Open Graph e historias). */
  og: {
    contributions: (n: number): string => (n === 1 ? 'contribución en GitHub' : 'contribuciones en GitHub'),
    topLang: 'Lenguaje',
    streak: 'Racha',
    noTokens: 'Días sin tokens',
    busiest: 'Día más activo',
    days: (n: number, count: string) => (n === 1 ? '1 día' : `${count} días`),
    madeBy: 'Hecho por',
    disclaimer: 'No afiliado a GitHub, Inc.',
    tagline: 'Tu año en GitHub, contado como una historia.',
    sub: 'Tu GitHub Wrapped 2026: gratis, en español y listo para compartir.',
    firstHalf: 'Enero a junio',
    secondHalf: 'Julio a diciembre',
  },
  faq: {
    title: 'Preguntas frecuentes',
    items: [
      { q: '¿Es oficial de GitHub?', a: 'No. Commit Wrapped es un proyecto independiente y de código abierto que usa la API pública de GitHub.' },
      { q: '¿Qué datos usa?', a: 'Con tu usuario, solo datos públicos: contribuciones, repositorios públicos, pull requests y reviews. Si conectas tu cuenta, también la cantidad de contribuciones privadas, nunca su contenido.' },
      { q: 'Mi gráfico está casi vacío. ¿Qué hago?', a: 'Si programas en repos privados, conecta tu cuenta con GitHub o activa «Private contributions» en la configuración de tu perfil.' },
      { q: '¿Cada cuánto se actualiza?', a: 'Los datos públicos, una vez por día hasta el 31 de diciembre de 2026. Si conectaste tu cuenta, se actualiza cada vez que vuelves a conectarla.' },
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
    madeBy: 'hecho por',
  },
  /** Páginas de estado de /u/:usuario cuando no hay Wrapped para mostrar. */
  state: {
    queuedTitle: 'Hay mucha gente armando su Wrapped',
    queuedBody: (minutes: number) =>
      `GitHub nos pidió esperar un poco. Esta página se vuelve a cargar sola en ${minutes === 1 ? '1 minuto' : `${minutes} minutos`}.`,
    errorTitle: 'No pudimos traer tus datos de GitHub',
    errorBody: 'Puede ser algo pasajero. Prueba de nuevo en unos minutos.',
    missingTitle: (user: string) => `No encontramos a @${user} en GitHub`,
    missingBody: 'Revisa cómo está escrito el usuario. Las organizaciones no tienen Wrapped, solo las personas.',
    retry: 'Probar de nuevo',
    back: 'Volver al inicio',
  },
  notFound: { title: 'Esta página no existe', body: 'Puede que el link esté mal escrito.', back: 'Volver al inicio' },
  /** La historia de 12 pantallas. Los chistes tienen variantes por rango: cero, pocos y muchos. */
  story: {
    sample: 'Datos de ejemplo',
    disclaimer: 'No afiliado a GitHub, Inc.',
    ui: {
      label: (login: string, year: number) => `Commit Wrapped ${year} de @${login}`,
      prev: 'Pantalla anterior',
      next: 'Pantalla siguiente',
      pause: 'Pausar',
      resume: 'Seguir',
      mute: 'Silenciar la música',
      close: 'Volver al inicio',
      position: (i: number, n: number) => `Pantalla ${i} de ${n}`,
    },
    cover: {
      kicker: (year: number) => `Commit Wrapped ${year}`,
      title: (year: number) => `Tu ${year} en GitHub`,
      start: 'Empezar',
      avatarAlt: (login: string) => `Avatar de @${login}`,
    },
    year: {
      kicker: 'Tu año en 3 segundos',
      unit: (n: number): string => (n === 1 ? 'contribución' : 'contribuciones'),
      parts: { commits: 'commits', pullRequests: 'pull requests', reviews: 'reviews', issues: 'issues', private: 'privadas' },
      few: 'Cada cuadradito es un día. Y todos cuentan.',
      some: 'Y eso sin contar lo que se perdió en algún force push.',
      many: 'Más de mil. Tu teclado ya pidió vacaciones.',
    },
    busiest: {
      kicker: 'Tu día más activo',
      unit: (n: number): string => (n === 1 ? 'contribución en un solo día' : 'contribuciones en un solo día'),
      huge: '¿Deadline, hackatón o pura inspiración? Solo tú lo sabes.',
      weekend: 'Era fin de semana. Tu código no se enteró.',
      weekday: (weekday: string) => `Parecía un ${weekday} cualquiera.`,
    },
    streak: {
      kicker: 'Tu racha más larga',
      unit: (n: number): string => (n === 1 ? 'día seguido' : 'días seguidos'),
      few: 'Lo tuyo son los sprints cortos.',
      some: 'Ni el CI corrió tan seguido.',
      many: 'Una línea verde en tu gráfico que da envidia.',
      tokensUnit: (n: number): string => (n === 1 ? 'día sin tokens' : 'días sin tokens'),
      tokens: 'Los días sin commits no fueron pereza: te quedaste sin tokens.',
      tokensZero: 'Cero días sin tokens. ¿Plan ilimitado o pura disciplina?',
    },
    hours: {
      kicker: 'Tu horario',
      peak: 'Hora pico',
      morning: 'Café, commit y repetir. Lo tuyo son las mañanas.',
      afternoon: 'Horario de oficina. Más o menos.',
      evening: 'Cuando el resto cierra el editor, tú haces push.',
      night: 'De madrugada el código compila mejor. Eso dicen.',
      nightUnit: (n: number): string => (n === 1 ? 'commit entre la medianoche y las 5' : 'commits entre la medianoche y las 5'),
      nightZero: 'Cero commits de madrugada. Tu yo del futuro te lo agradece.',
      nightFew: 'Alguna noche larga. Nada grave.',
      nightMany: 'Las 3 de la mañana también son horario laboral, ¿no?',
      axis: ['0 h', '6 h', '12 h', '18 h'],
      note: 'En tu hora local.',
    },
    friday: {
      kicker: 'Viernes desde las 18',
      unit: (n: number): string => (n === 1 ? 'commit un viernes desde las 18' : 'commits un viernes desde las 18'),
      command: 'git push origin main',
      steps: ['build', 'tests', 'deploy'],
      ok: 'listo',
      monday: 'el lunes',
      zero: 'Ni un commit un viernes a última hora. Producción te lo agradece.',
      few: 'Pocos, pero valientes. Deploy en viernes y viviste para contarlo.',
      many: '«En mi máquina funciona», dijiste. Y era viernes.',
    },
    languages: {
      kicker: 'Tu lenguaje del año',
      share: (pct: string) => `${pct} de tu código`,
      loyal: (name: string) => `Tú y ${name}: una relación seria.`,
      lead: (name: string, second: string) => `${name} manda, pero ${second} también opina.`,
      poly: 'Políglota: ningún lenguaje se quedó con la mitad.',
      other: 'Otros',
    },
    messages: {
      kicker: 'Tus mensajes de commit',
      fixAria: (count: string) => `«fix» ${count} veces`,
      fixZero: 'Cero «fix». O no rompes nada o lo llamas de otra forma.',
      fixFew: 'Unos cuantos «fix». Lo normal en un repo sano.',
      fixSome: 'Y cada uno iba a ser el último.',
      fixMany: 'A esta altura, «fix» ya es tu firma.',
      topWord: (word: string) => `Tu palabra favorita: «${word}».`,
      topWordFix: 'Tu palabra favorita: «fix». Nadie se sorprende.',
      honest: 'Tu commit más honesto del año',
    },
    crew: {
      kicker: 'Tu crew',
      title: 'Las personas con las que más programaste este año',
      titleOne: 'La persona con la que más programaste este año',
      reviews: (n: number, count: string) => (n === 1 ? '1 review' : `${count} reviews`),
      coauthored: (n: number, count: string) => (n === 1 ? '1 commit a cuatro manos' : `${count} commits a cuatro manos`),
      tag: 'Etiqueta a tu crew cuando compartas. Seguro quieren ver su Wrapped.',
    },
    ai: {
      kicker: 'Tu año con IA',
      label: 'de tus commits con coautor IA',
      tool: (name: string) => `Tu copiloto principal: ${name}.`,
      toolCopilot: 'Tu copiloto principal: Copilot. Literal.',
      other: 'Otras',
      zero: 'Cero coautores IA. Todo a mano, como en los viejos tiempos.',
      low: 'Un poco de ayuda y mucho de tu cosecha.',
      mid: 'Vibe coding con moderación.',
      high: 'Más de la mitad con IA. Vibe coding de nivel profesional.',
      note: (count: string) => `Sobre ${count} commits revisados.`,
    },
    archetype: {
      kicker: 'Tu personaje del año',
      why: 'Por qué',
      reviewer: { name: 'Modo reviewer', line: 'Revisas más de lo que commiteas. Tu LGTM vale oro.' },
      owl: { name: 'Modo búho', line: 'Tu mejor código aparece cuando el resto duerme.' },
      vibe: { name: 'Modo vibe coding', line: 'Tú pones la idea y la IA pone las teclas. Y funciona.' },
      friday: { name: 'Modo viernes', line: 'Para ti, el viernes es un día más. Producción no opina lo mismo.' },
      firefighter: { name: 'Modo apagaincendios', line: 'Llegas, apagas el incendio y haces push. Siempre hay otro.' },
      steady: { name: 'Modo constante', line: 'Un poco cada día. Como el interés compuesto, pero en commits.' },
      builder: { name: 'Modo artesanal', line: 'Commit a commit, sin hacer ruido. Así se construye.' },
      evidence: {
        reviewer: (reviews: string, commits: string) => `${reviews} reviews contra ${commits} commits`,
        owl: (count: string) => `${count} commits de madrugada`,
        vibe: (pct: string) => `${pct} de tus commits con coautor IA`,
        friday: (count: string) => `${count} commits un viernes desde las 18`,
        firefighter: (count: string) => `«fix» × ${count}`,
        steady: (count: string) => `${count} días seguidos`,
        builder: (count: string) => `${count} contribuciones`,
      },
    },
    credits: {
      title: 'UN AÑO DE CÓDIGO',
      starring: 'Protagonista',
      costars: 'Co-protagonistas',
      language: 'Lenguaje principal',
      character: 'Personaje',
      schedule: 'Horario de rodaje',
      scheduleValue: (hour: string) => `alrededor de las ${hour}`,
      sfx: 'Efectos especiales',
      soundtrack: 'Banda sonora',
      soundtrackValue: (n: number, count: string) => (n === 1 ? 'tu único commit' : `tus ${count} commits`),
      soundtrackAlt: (count: string) => `tus ${count} contribuciones`,
      joke: 'Ningún servidor resultó dañado durante el rodaje. Bueno, casi ninguno.',
      madeBy: 'Hecho por',
      star: 'Dale una estrella',
      starNote: 'Si te gustó, dale una estrella al repo. Es opcional, como los tests.',
      makeYours: 'Haz el tuyo',
      replay: 'Ver de nuevo',
    },
    empty: {
      kicker: 'Tu gráfico público',
      title: 'Casi no vemos actividad pública este año.',
      body: 'Si programas en repos privados, GitHub no muestra esas contribuciones a menos que lo actives.',
      step1: 'Activa «Private contributions» en la configuración de tu perfil de GitHub y vuelve mañana.',
      step2: 'O conecta tu cuenta: sumamos tus contribuciones privadas, solo como cantidad.',
      settings: 'Abrir la configuración',
      connect: 'Conectar con GitHub',
      privacy: 'Nunca vemos tu código ni los nombres de tus repos privados.',
    },
  },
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
    connectNote: 'Adds your private contributions as counts, which show up on your link. Read-only: we never see your code or your repo names.',
    trust: ['Free', 'No sign-up', 'Open source'],
    invalid: "That username doesn't look right. Use letters, numbers and hyphens.",
    loginNotice: {
      denied: 'You cancelled the GitHub connection. You can still see your Wrapped with just your username.',
      state: 'The GitHub connection expired. Please try again.',
      exchange: "GitHub didn't answer in time. Try again in a moment.",
      unavailable: "Connecting GitHub isn't available right now. Use your username instead.",
    },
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
    label: 'Share it',
    on: (network) => `Share on ${network}`,
    stories: 'Share to stories',
    copy: 'Copy link',
    copied: 'Link copied',
    copyFailed: "Couldn't copy. Long-press the button to copy the link.",
    download: 'Download image',
    preparing: 'Getting the image ready…',
    post: (d) => {
      const contrib = `${d.total} ${d.totalN === 1 ? 'contribution' : 'contributions'}`;
      const tokens = d.tokensN === 0 ? 'zero days out of tokens' : `${d.tokens} ${d.tokensN === 1 ? 'day' : 'days'} out of tokens`;
      return d.lang
        ? `My ${d.year} on GitHub: ${contrib}, mostly ${d.lang}, and ${tokens} 🟩`
        : `My ${d.year} on GitHub: ${contrib} and ${tokens} 🟩`;
    },
    postEmpty: (year) => `My ${year} on GitHub, told as a story.`,
    postSample: 'This is what a year on GitHub looks like as a story.',
    crew: (list) => `My crew this year: ${list}. Seen yours yet?`,
    invite: 'Make yours:',
    inviteAfterLink: 'Make yours on Commit Wrapped.',
  },
  og: {
    contributions: (n) => (n === 1 ? 'contribution on GitHub' : 'contributions on GitHub'),
    topLang: 'Language',
    streak: 'Streak',
    noTokens: 'Out-of-tokens days',
    busiest: 'Busiest day',
    days: (n, count) => (n === 1 ? '1 day' : `${count} days`),
    madeBy: 'Made by',
    disclaimer: 'Not affiliated with GitHub, Inc.',
    tagline: 'Your year on GitHub, told as a story.',
    sub: 'Your GitHub Wrapped 2026: free and ready to share.',
    firstHalf: 'January to June',
    secondHalf: 'July to December',
  },
  faq: {
    title: 'Questions',
    items: [
      { q: 'Is this official from GitHub?', a: 'No. Commit Wrapped is an independent, open source project built on the public GitHub API.' },
      { q: 'What data does it use?', a: 'With just your username, public data only: contributions, public repositories, pull requests and reviews. If you connect your account, it also counts private contributions, never their content.' },
      { q: 'My graph is almost empty. What now?', a: 'If you code in private repos, connect your GitHub account or turn on “Private contributions” in your profile settings.' },
      { q: 'How often does it update?', a: 'Public data updates once a day until December 31, 2026. If you connected your account, it updates every time you connect again.' },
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
    madeBy: 'made by',
  },
  state: {
    queuedTitle: 'Lots of people are making their Wrapped',
    queuedBody: (minutes: number) =>
      `GitHub asked us to slow down for a bit. This page reloads by itself in ${minutes === 1 ? '1 minute' : `${minutes} minutes`}.`,
    errorTitle: "We couldn't get your GitHub data",
    errorBody: 'It may be a hiccup. Try again in a few minutes.',
    missingTitle: (user: string) => `We couldn't find @${user} on GitHub`,
    missingBody: 'Check the spelling. Organizations don’t get a Wrapped, only people do.',
    retry: 'Try again',
    back: 'Back to home',
  },
  notFound: { title: "This page doesn't exist", body: 'The link may be mistyped.', back: 'Back to home' },
  story: {
    sample: 'Sample data',
    disclaimer: 'Not affiliated with GitHub, Inc.',
    ui: {
      label: (login, year) => `@${login}'s Commit Wrapped ${year}`,
      prev: 'Previous screen',
      next: 'Next screen',
      pause: 'Pause',
      resume: 'Resume',
      mute: 'Mute music',
      close: 'Back to home',
      position: (i, n) => `Screen ${i} of ${n}`,
    },
    cover: {
      kicker: (year) => `Commit Wrapped ${year}`,
      title: (year) => `Your ${year} on GitHub`,
      start: 'Start',
      avatarAlt: (login) => `@${login}'s avatar`,
    },
    year: {
      kicker: 'Your year in 3 seconds',
      unit: (n) => (n === 1 ? 'contribution' : 'contributions'),
      parts: { commits: 'commits', pullRequests: 'pull requests', reviews: 'reviews', issues: 'issues', private: 'private' },
      few: 'Every square is a day. Every one of them counts.',
      some: 'Not counting whatever got lost in a force push.',
      many: 'Over a thousand. Your keyboard is asking for a vacation.',
    },
    busiest: {
      kicker: 'Your busiest day',
      unit: (n) => (n === 1 ? 'contribution in a single day' : 'contributions in a single day'),
      huge: 'Deadline, hackathon or pure inspiration? Only you know.',
      weekend: "It was the weekend. Your code didn't get the memo.",
      weekday: (weekday) => `It looked like just another ${weekday}.`,
    },
    streak: {
      kicker: 'Your longest streak',
      unit: (n) => (n === 1 ? 'day in a row' : 'days in a row'),
      few: 'Short sprints are your thing.',
      some: 'Not even CI ran that often.',
      many: 'A green line on your graph worth bragging about.',
      tokensUnit: (n) => (n === 1 ? 'day out of tokens' : 'days out of tokens'),
      tokens: "Days without commits weren't laziness. You ran out of tokens.",
      tokensZero: 'Zero days out of tokens. Unlimited plan or pure discipline?',
    },
    hours: {
      kicker: 'Your hours',
      peak: 'Peak hour',
      morning: "Coffee, commit, repeat. You're a morning coder.",
      afternoon: 'Office hours. Roughly.',
      evening: 'When everyone else closes their editor, you push.',
      night: 'Code compiles better after midnight. Allegedly.',
      nightUnit: (n) => (n === 1 ? 'commit between midnight and 5 AM' : 'commits between midnight and 5 AM'),
      nightZero: 'Zero commits after midnight. Future you says thanks.',
      nightFew: 'A few late nights. Nothing serious.',
      nightMany: '3 AM counts as business hours, right?',
      axis: ['12 AM', '6 AM', '12 PM', '6 PM'],
      note: 'In your local time.',
    },
    friday: {
      kicker: 'Fridays after 6 PM',
      unit: (n) => (n === 1 ? 'commit on a Friday after 6 PM' : 'commits on a Friday after 6 PM'),
      command: 'git push origin main',
      steps: ['build', 'tests', 'deploy'],
      ok: 'done',
      monday: 'monday',
      zero: 'Not a single late Friday commit. Production thanks you.',
      few: 'Few, but brave. You deployed on a Friday and lived to tell.',
      many: '“Works on my machine,” you said. On a Friday.',
    },
    languages: {
      kicker: 'Your language of the year',
      share: (pct) => `${pct} of your code`,
      loyal: (name) => `You and ${name}: it's serious.`,
      lead: (name, second) => `${name} runs the show, but ${second} gets a say.`,
      poly: 'Polyglot: no language got even half.',
      other: 'Other',
    },
    messages: {
      kicker: 'Your commit messages',
      fixAria: (count) => `“fix” ${count} times`,
      fixZero: 'Zero “fix”. Either nothing breaks or you call it something else.',
      fixFew: 'A few “fix”. Perfectly healthy repo behavior.',
      fixSome: 'And every single one was going to be the last.',
      fixMany: 'At this point, “fix” is your signature.',
      topWord: (word) => `Your favorite word: “${word}”.`,
      topWordFix: 'Your favorite word: “fix”. Nobody is surprised.',
      honest: 'Your most honest commit of the year',
    },
    crew: {
      kicker: 'Your crew',
      title: 'The people you coded with the most this year',
      titleOne: 'The person you coded with the most this year',
      reviews: (n, count) => (n === 1 ? '1 review' : `${count} reviews`),
      coauthored: (n, count) => (n === 1 ? '1 co-authored commit' : `${count} co-authored commits`),
      tag: "Tag your crew when you share. They'll want theirs.",
    },
    ai: {
      kicker: 'Your year with AI',
      label: 'of your commits had an AI co-author',
      tool: (name) => `Your main copilot: ${name}.`,
      toolCopilot: 'Your main copilot: Copilot. Literally.',
      other: 'Other',
      zero: 'Zero AI co-authors. Handcrafted, old school.',
      low: 'A little help, mostly your own work.',
      mid: 'Vibe coding, in moderation.',
      high: 'More than half with AI. Professional-grade vibe coding.',
      note: (count) => `Based on ${count} commits checked.`,
    },
    archetype: {
      kicker: 'Your character of the year',
      why: 'Why',
      reviewer: { name: 'The reviewer', line: 'You review more than you commit. Your LGTM is worth gold.' },
      owl: { name: 'The night owl', line: 'Your best code shows up while everyone else is asleep.' },
      vibe: { name: 'The vibe coder', line: 'You bring the idea, AI brings the keystrokes. It works.' },
      friday: { name: 'The Friday deployer', line: 'To you, Friday is just another day. Production disagrees.' },
      firefighter: { name: 'The firefighter', line: "You show up, put out the fire, push. There's always another one." },
      steady: { name: 'The steady one', line: 'A little every day. Compound interest, but for commits.' },
      builder: { name: 'The craftsperson', line: "Commit by commit, no fuss. That's how things get built." },
      evidence: {
        reviewer: (reviews, commits) => `${reviews} reviews vs. ${commits} commits`,
        owl: (count) => `${count} commits after midnight`,
        vibe: (pct) => `${pct} of your commits with an AI co-author`,
        friday: (count) => `${count} commits on Friday evenings`,
        firefighter: (count) => `“fix” × ${count}`,
        steady: (count) => `${count} days in a row`,
        builder: (count) => `${count} contributions`,
      },
    },
    credits: {
      title: 'A YEAR OF CODE',
      starring: 'Starring',
      costars: 'Co-starring',
      language: 'Lead language',
      character: 'Character',
      schedule: 'Shooting schedule',
      scheduleValue: (hour) => `around ${hour}`,
      sfx: 'Special effects',
      soundtrack: 'Original soundtrack',
      soundtrackValue: (n, count) => (n === 1 ? 'your one commit' : `your ${count} commits`),
      soundtrackAlt: (count) => `your ${count} contributions`,
      joke: 'No servers were harmed in the making of this year. Well, almost none.',
      madeBy: 'Made by',
      star: 'Star the repo',
      starNote: 'Liked it? Give the repo a star. Optional, like tests.',
      makeYours: 'Make yours',
      replay: 'Watch again',
    },
    empty: {
      kicker: 'Your public graph',
      title: 'We can barely see any public activity this year.',
      body: 'If you code in private repos, GitHub hides those contributions unless you turn them on.',
      step1: 'Turn on “Private contributions” in your GitHub profile settings, then come back tomorrow.',
      step2: 'Or connect your account: we add your private contributions, as numbers only.',
      settings: 'Open settings',
      connect: 'Connect GitHub',
      privacy: 'We never see your code or the names of your private repos.',
    },
  },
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
