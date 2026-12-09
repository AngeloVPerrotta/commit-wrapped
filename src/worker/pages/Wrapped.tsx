import type { FC } from 'hono/jsx';
import { raw } from 'hono/html';
import { STRINGS, type Lang } from '../../shared/i18n';
import { iconSvg } from '../../shared/icons';
import { pixelOn, pixelWidth } from '../../shared/pixelfont';
import { shareLinks, type ShareLinks } from '../../shared/share';
import { SCREEN_MS, SCREEN_TONE, buildStory, identicon, type ScreenKey, type StoryModel } from '../../shared/story';
import type { WrappedStats } from '../../shared/wrapped';
import { Layout } from './Layout';
import { ShareRow } from './Share';

export interface WrappedPageProps {
  lang: Lang;
  stats: WrappedStats;
  origin: string;
  repoUrl: string;
  authorUrl: string;
  /** true en /:lang/demo: datos de ejemplo, no se indexa. */
  isSample?: boolean;
  /**
   * Zona horaria con la que se arma el HTML (como `getTimezoneOffset()`, UTC−3 → 180). Por defecto UTC.
   * El navegador vuelve a calcular las horas con la zona de quien mira.
   */
  tzOffset?: number;
  /** og:url con la red de origen (utm_source) si la visita llegó desde un link compartido. */
  ogUrl?: string;
}

type T = (typeof STRINGS)[Lang]['story'];

interface ScreenProps {
  m: StoryModel;
  t: T;
}

/** Marca la historia como interactiva antes de pintar; si el JS no llega, vuelve a la página completa. */
const BOOT =
  "document.documentElement.classList.add('cw-js');setTimeout(function(){if(!window.__cwStory)document.documentElement.classList.remove('cw-js')},12000)";

const safeAvatar = (url: string, size: number): string => {
  if (!/^https:\/\//.test(url)) return '';
  return /avatars\.githubusercontent\.com/.test(url) ? `${url}${url.includes('?') ? '&' : '?'}s=${size}` : url;
};

/** Números dibujados con cuadraditos de contribución (tipografía de 5 × 7). */
const PixelNum: FC<{ text: string; cls: string }> = ({ text, cls }) => {
  const cols = pixelWidth(text);
  const cells = [];
  for (let row = 0; row < 7; row++) for (let col = 0; col < cols; col++) cells.push(pixelOn(text, col, row));
  return (
    <span class={`px-num ${cls}`} style={`--cols:${cols}`} aria-hidden="true">
      {cells.map((on, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        return on ? <i class={`on l${3 + ((col * 7 + row * 3) % 2)}`} data-c={String(col)} data-r={String(row)}></i> : <i></i>;
      })}
    </span>
  );
};

const Avatar: FC<{ url: string; login: string; alt: string; size: number; eager?: boolean; cls?: string }> = ({ url, login, alt, size, eager, cls }) => {
  const src = safeAvatar(url, size * 2);
  return (
    <span class={`st-avatar ${cls ?? ''}`} role={src ? undefined : 'img'} aria-label={src ? undefined : alt}>
      <span class="ident" aria-hidden="true">
        {identicon(login).map((v) => (
          <i class={v ? `l${v}` : ''}></i>
        ))}
      </span>
      {src ? (
        <img src={src} alt={alt} width={size} height={size} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerpolicy="no-referrer" />
      ) : null}
    </span>
  );
};

/** Calendario del año. `kind` = «v» (7 columnas, para la pantalla 2) u «h» (53 columnas, como GitHub). */
const Calendar: FC<{ m: StoryModel; kind: 'v' | 'h'; cls: string }> = ({ m, kind, cls }) => {
  const { offset, levels, through, peak, streak } = m.calendar;
  return (
    <span class={`st-cal st-cal-${kind} ${cls}`} aria-hidden="true">
      {Array.from({ length: offset }, () => (
        <i class="x"></i>
      ))}
      {levels.map((lvl, i) => {
        const names = [i > through ? 'f' : `l${lvl}`];
        if (kind === 'v' && i === peak) names.push('pk');
        if (kind === 'h' && streak && i >= streak[0] && i <= streak[1]) names.push('st');
        if (kind === 'h' && lvl === 0 && i <= through) names.push('z');
        return <i class={names.join(' ')}></i>;
      })}
    </span>
  );
};

const Screen: FC<{ k: ScreenKey; children?: unknown; style?: string }> = ({ k, children, style }) => (
  <section class={`st-screen st-${k}`} id={`s-${k}`} data-screen={k} data-tone={SCREEN_TONE[k]} data-ms={String(SCREEN_MS[k])} aria-labelledby={`h-${k}`} style={style}>
    <div class="st-in">{children as never}</div>
  </section>
);

const Bind: FC<{ k: string; v: string; cls?: string }> = ({ k, v, cls }) => (
  <span data-bind={k} class={cls}>
    {v}
  </span>
);

// ---------- pantallas ----------

const Cover: FC<ScreenProps & { stats: WrappedStats; isSample?: boolean }> = ({ m, t, stats, isSample }) => (
  <Screen k="cover">
    {isSample ? (
      <div class="cv-head">
        <span class="sample-tag">{t.sample}</span>
      </div>
    ) : null}
    <PixelNum text={String(m.year)} cls="cv-year" />
    <div class="cv-who">
      <Avatar url={stats.avatarUrl} login={stats.login} alt={t.cover.avatarAlt(stats.login)} size={88} eager cls="cv-avatar" />
      <div class="cv-names">
        <h1 id="h-cover" class="cv-title">
          {m.cover.title}
        </h1>
        <p class="cv-login">@{stats.login}</p>
      </div>
    </div>
    <div class="cv-start">
      <a class="btn-primary st-start" href={`#s-${m.screens[1] ?? 'credits'}`} data-start>
        <span class="st-play" aria-hidden="true"></span>
        {t.cover.start}
      </a>
      <p class="cv-disclaimer">{t.disclaimer}</p>
    </div>
  </Screen>
);

const Year: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="year">
    <Calendar m={m} kind="v" cls="y3-cal" />
    <div class="y3-side">
      <p class="st-kicker" id="h-year">
        {t.year.kicker}
      </p>
      <p class="y3-count">
        <span class="y3-num" data-count={String(m.total.value)} style={`--len:${m.total.text.length}`}>
          {m.total.text}
        </span>
        <span class="y3-unit">{m.total.unit}</span>
      </p>
      <p class="y3-date" aria-hidden="true">
        {String(m.year)}
      </p>
      {m.total.parts.length ? (
        <ul class="y3-parts">
          {m.total.parts.map((p) => (
            <li>
              <b>{p.text}</b> {p.label}
            </li>
          ))}
        </ul>
      ) : null}
      <p class="st-line y3-line">{m.total.line}</p>
    </div>
  </Screen>
);

const Busiest: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="busiest">
    <p class="st-kicker" id="h-busiest">
      {t.busiest.kicker}
    </p>
    <p class="bz-count">
      <PixelNum text={String(m.busiest.count)} cls="bz-num" />
      <span class="sr-only">{m.busiest.text} </span>
      <span class="bz-unit">{m.busiest.unit}</span>
    </p>
    <p class="bz-date">{m.busiest.date}</p>
    <p class="st-line bz-line">{m.busiest.line}</p>
  </Screen>
);

const Streak: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="streak">
    <p class="st-kicker" id="h-streak">
      {t.streak.kicker}
    </p>
    <p class="sk-big">
      <span class="st-num sk-num" data-count={String(m.streak.value)}>
        {m.streak.text}
      </span>
      <span class="sk-unit">{m.streak.unit}</span>
    </p>
    <p class="st-line sk-line">{m.streak.line}</p>
    <Calendar m={m} kind="h" cls="sk-cal" />
    <p class="sk-tokens">
      <span class="st-num sk-tnum" data-count={String(m.tokens.value)}>
        {m.tokens.text}
      </span>
      <span class="sk-tunit">{m.tokens.unit}</span>
    </p>
    <p class="st-line sk-tline">{m.tokens.line}</p>
  </Screen>
);

const Hours: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="hours">
    <p class="st-kicker" id="h-hours">
      {t.hours.kicker}
    </p>
    <p class="hr-peak">
      <span class="hr-label">{t.hours.peak}</span>
      <Bind k="hours.peakText" v={m.hours.peakText} cls="hr-time" />
    </p>
    <p class="st-line hr-band">
      <Bind k="hours.bandLine" v={m.hours.bandLine} />
    </p>
    <div class="hr-chart" aria-hidden="true">
      <div class="hr-cols" data-hours>
        {m.hours.blocks.map((lit, h) => (
          <span class={`hr-col${h === m.hours.peakHour ? ' pk' : ''}${h < 5 ? ' nt' : ''}`}>
            <span class="hr-stack">
              {Array.from({ length: 8 }, (_, k) => (
                <i class={7 - k < lit ? 'on' : ''}></i>
              ))}
            </span>
          </span>
        ))}
      </div>
      <div class="hr-axis">
        {t.hours.axis.map((label) => (
          <span>{label}</span>
        ))}
      </div>
    </div>
    <p class="hr-night">
      <Bind k="hours.nightText" v={m.hours.nightText} cls="hr-night-num" /> <Bind k="hours.nightUnit" v={m.hours.nightUnit} />
    </p>
    <p class="st-line hr-night-line">
      <Bind k="hours.nightLine" v={m.hours.nightLine} />
    </p>
    <p class="st-note">{t.hours.note}</p>
  </Screen>
);

const Friday: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="friday">
    <p class="st-kicker" id="h-friday">
      {t.friday.kicker}
    </p>
    <p class="fr-big">
      <Bind k="friday.text" v={m.friday.text} cls="st-num fr-num" />
      <Bind k="friday.unit" v={m.friday.unit} cls="fr-unit" />
    </p>
    <div class={`fr-term${m.friday.held ? ' is-held' : ''}`} aria-hidden="true" data-friday>
      <span class="fr-dots">
        <i></i>
        <i></i>
        <i></i>
      </span>
      <span class="fr-cmd">
        <span class="fr-prompt">$</span> <span class="fr-typed">{t.friday.command}</span>
      </span>
      {t.friday.steps.map((step, i) => (
        <span class="fr-step">
          <span class="fr-name">{step}</span>
          <span class="fr-prog">
            {Array.from({ length: 10 }, () => (
              <i></i>
            ))}
          </span>
          {i === t.friday.steps.length - 1 ? <Bind k="friday.status" v={m.friday.status} cls="fr-ok" /> : <span class="fr-ok">{t.friday.ok}</span>}
        </span>
      ))}
    </div>
    <p class="st-line fr-line">
      <Bind k="friday.line" v={m.friday.line} />
    </p>
  </Screen>
);

const Languages: FC<ScreenProps> = ({ m, t }) => {
  const l = m.languages;
  const colors = l.list.map((x, i) => `--w${i}:${x.color}`).join(';');
  return (
    <Screen k="languages" style={`--lang:${m.langColor}`}>
      <p class="st-kicker" id="h-languages">
        {t.languages.kicker}
      </p>
      <p class="lg-name" style={`--len:${Math.max(6, l.name.length)}`}>
        <span>{l.name}</span>
      </p>
      <p class="lg-share">{l.shareText}</p>
      <span class="lg-waffle" style={colors} aria-hidden="true">
        {l.waffle.map((w) => (
          <i class={w < 3 ? `w${w}` : ''}></i>
        ))}
      </span>
      <ul class="lg-list">
        {l.list.map((x) => (
          <li>
            <i style={`background:${x.color}`}></i>
            <span>{x.name}</span>
            <b>{x.pct}</b>
          </li>
        ))}
      </ul>
      <p class="st-line lg-line">{l.line}</p>
    </Screen>
  );
};

const Projects: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="projects">
    <p class="st-kicker" id="h-projects">
      {t.projects.kicker}
    </p>
    <ol class="pj-list">
      {m.projects.items.map((p) => (
        <li class="pj-item" style={`--w:${p.width}%`}>
          <span class="pj-rank">{p.rank}</span>
          <span class="pj-who">
            <b>{p.name}</b>
            <span>{p.commits}</span>
          </span>
          <i class="pj-bar" aria-hidden="true"></i>
        </li>
      ))}
    </ol>
    <p class="st-line pj-line">{m.projects.line}</p>
    <p class="pj-note">{m.projects.note}</p>
  </Screen>
);

const Messages: FC<ScreenProps> = ({ m, t }) => {
  const msg = m.messages;
  return (
    <Screen k="messages">
      <p class="st-kicker" id="h-messages">
        {t.messages.kicker}
      </p>
      <p class="ms-fix" role="img" aria-label={msg.fixAria} style={`--len:${4 + msg.fixText.length}`}>
        <span class="ms-word">fix</span>
        <span class="ms-x">×</span>
        <span class="ms-count" data-count={String(msg.fixValue)}>
          {msg.fixText}
        </span>
      </p>
      <p class="st-line ms-line">{msg.fixLine}</p>
      {msg.topWordLine ? <p class="ms-top">{msg.topWordLine}</p> : null}
      {msg.honest ? (
        <>
          <div class="ms-log" aria-hidden="true">
            <div class="ms-list" style={`--hl:${msg.honestRow}`}>
              {msg.rows.map((row, i) => (
                <span class={i === msg.honestRow ? 'ms-row hl' : 'ms-row'}>
                  <span class="ms-hash">{row.hash}</span>
                  <span class="ms-msg">{row.message}</span>
                </span>
              ))}
            </div>
          </div>
          <div class="ms-cap">
            <p class="ms-title">{t.messages.honest}</p>
            <p class={msg.honest.long ? 'ms-quote' : 'ms-quote sr-only'}>«{msg.honest.message}»</p>
            <p class="ms-meta">
              <Bind k="messages.honest.meta" v={msg.honest.meta} />
            </p>
          </div>
        </>
      ) : null}
    </Screen>
  );
};

const Crew: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="crew">
    <p class="st-kicker">{t.crew.kicker}</p>
    <h2 class="st-title" id="h-crew">
      {m.crew.title}
    </h2>
    <ol class="cw-list">
      {m.crew.members.map((c, i) => (
        <li class="cw-item">
          <span class="cw-rank">{String(i + 1).padStart(2, '0')}</span>
          <Avatar url={c.avatarUrl} login={c.login} alt={t.cover.avatarAlt(c.login)} size={64} cls="cw-avatar" />
          <span class="cw-who">
            <b>@{c.login}</b>
            {c.stats ? <span>{c.stats}</span> : null}
          </span>
        </li>
      ))}
    </ol>
    <p class="st-line cw-tag">{t.crew.tag}</p>
  </Screen>
);

const Ai: FC<ScreenProps> = ({ m, t }) => {
  const a = m.ai;
  return (
    <Screen k="ai">
      <p class="st-kicker" id="h-ai">
        {t.ai.kicker}
      </p>
      <div class="ai-top">
        <span class="ai-waffle" aria-hidden="true">
          {Array.from({ length: 100 }, (_, i) => (
            <i class={i < a.cells ? 'a' : 'h'}></i>
          ))}
        </span>
        <p class="ai-big">
          <span class="st-num ai-num" data-pct={String(a.value)}>
            {a.pctText}
          </span>
          <span class="ai-label">{t.ai.label}</span>
        </p>
      </div>
      {a.tools.length ? (
        <ul class="ai-tools">
          {a.tools.map((tool) => (
            <li style={`--s:${tool.share.toFixed(3)}`}>
              <span>{tool.name}</span>
              <span class="ai-bar">
                <i></i>
              </span>
              <b>{tool.text}</b>
            </li>
          ))}
        </ul>
      ) : null}
      {a.toolLine ? <p class="ai-tool">{a.toolLine}</p> : null}
      <p class="st-line ai-line">{a.line}</p>
      <p class="st-note">{a.note}</p>
    </Screen>
  );
};

const Archetype: FC<ScreenProps> = ({ m, t }) => (
  <Screen k="archetype">
    <p class="st-kicker">{t.archetype.kicker}</p>
    <span class="ar-art" data-art aria-hidden="true">
      {m.archetype.art.join('').split('').map((ch) => (
        <i class={ch === '.' ? '' : `a${ch}`}></i>
      ))}
    </span>
    <h2 class="ar-name" id="h-archetype">
      <Bind k="archetype.name" v={m.archetype.name} />
    </h2>
    <p class="st-line ar-line">
      <Bind k="archetype.line" v={m.archetype.line} />
    </p>
    <p class="ar-why">
      <span>{t.archetype.why}</span> <Bind k="archetype.evidence" v={m.archetype.evidence} cls="ar-evidence" />
    </p>
  </Screen>
);

const Empty: FC<ScreenProps & { lang: Lang }> = ({ m, t, lang }) => (
  <Screen k="empty">
    <p class="st-kicker">{t.empty.kicker}</p>
    <Calendar m={m} kind="h" cls="em-cal" />
    <h2 class="st-title" id="h-empty">
      {t.empty.title}
    </h2>
    <p class="st-body">{t.empty.body}</p>
    <ol class="em-steps">
      <li>
        {t.empty.step1}{' '}
        <a href="https://github.com/settings/profile" rel="noopener">
          {t.empty.settings}
        </a>
      </li>
      <li>{t.empty.step2}</li>
    </ol>
    <a class="btn-primary em-connect" href={`/auth/github?lang=${lang}`}>
      {raw(iconSvg('github', 18))}
      {t.empty.connect}
    </a>
    <p class="st-note">{t.empty.privacy}</p>
  </Screen>
);

const Credits: FC<ScreenProps & { lang: Lang; repoUrl: string; authorUrl: string; links: ShareLinks }> = ({ m, t, lang, repoUrl, authorUrl, links }) => {
  const c = t.credits;
  const host = authorUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return (
    <Screen k="credits">
      <div class="cr-roll">
        <div class="cr-list">
          <p class="cr-title" id="h-credits">
            {c.title}
          </p>
          {m.credits.roles.map((r, i) => (
            <p class="cr-item">
              <span class="cr-role">{r.role}</span>
              <Bind k={`credits.roles.${i}.name`} v={r.name} cls="cr-name" />
            </p>
          ))}
          <p class="cr-joke">{c.joke}</p>
        </div>
      </div>
      <div class="cr-end">
        <p class="cr-made">
          <span>{c.madeBy}</span>{' '}
          <a href={`${authorUrl.replace(/\/$/, '')}/?utm_source=commitwrapped&utm_medium=story`} rel="noopener">
            {host}
          </a>
        </p>
        <ShareRow lang={lang} links={links} />
        <div class="cr-actions">
          <a class="cr-star" href={repoUrl} rel="noopener">
            {raw(iconSvg('github', 18))}
            {c.star}
          </a>
          <a class="btn-primary cr-make" href={`/${lang}/`}>
            {c.makeYours}
          </a>
        </div>
        <p class="cr-note">{c.starNote}</p>
        <p class="cr-foot">
          <button class="cr-replay" type="button" data-replay hidden>
            {c.replay}
          </button>
          <span>{t.disclaimer}</span>
        </p>
      </div>
    </Screen>
  );
};

// ---------- página ----------

const ICONS = {
  pause:
    '<svg class="i-pause" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1"/><rect x="9.5" y="2" width="3.5" height="12" rx="1"/></svg>' +
    '<svg class="i-play" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 2.6v10.8c0 .8.9 1.3 1.6.8l8-5.4c.6-.4.6-1.2 0-1.6l-8-5.4C4.9 1.3 4 1.8 4 2.6z"/></svg>',
  sound:
    '<svg viewBox="0 0 20 16" width="20" height="16" aria-hidden="true"><path d="M1 5.5h3L8 2v12L4 10.5H1z"/><g class="i-eq"><rect x="11" y="6" width="2" height="4" rx="1"/><rect x="14.5" y="3.5" width="2" height="9" rx="1"/><rect x="18" y="5" width="2" height="6" rx="1"/></g><g class="i-off"><path d="M11.5 5.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/></g></svg>',
};

export const WrappedPage: FC<WrappedPageProps> = ({ lang, stats, origin, repoUrl, authorUrl, isSample, tzOffset, ogUrl }) => {
  const s = STRINGS[lang];
  const t = s.story;
  const m = buildStory(stats, lang, { offsetMinutes: tzOffset ?? 0 });
  const links = shareLinks({ origin, lang, stats, isSample });
  // Plan gratis de Cloudflare: la vista previa es una imagen fija por idioma (public/og, generada con `npm run og:static`).
  const ogImage = `${origin}/og/landing-${lang}.png`;
  const screen = (k: ScreenKey) => {
    switch (k) {
      case 'cover':
        return <Cover m={m} t={t} stats={stats} isSample={isSample} />;
      case 'year':
        return <Year m={m} t={t} />;
      case 'busiest':
        return <Busiest m={m} t={t} />;
      case 'streak':
        return <Streak m={m} t={t} />;
      case 'hours':
        return <Hours m={m} t={t} />;
      case 'friday':
        return <Friday m={m} t={t} />;
      case 'languages':
        return <Languages m={m} t={t} />;
      case 'projects':
        return <Projects m={m} t={t} />;
      case 'messages':
        return <Messages m={m} t={t} />;
      case 'crew':
        return <Crew m={m} t={t} />;
      case 'ai':
        return <Ai m={m} t={t} />;
      case 'archetype':
        return <Archetype m={m} t={t} />;
      case 'empty':
        return <Empty m={m} t={t} lang={lang} />;
      case 'credits':
        return <Credits m={m} t={t} lang={lang} repoUrl={repoUrl} authorUrl={authorUrl} links={links} />;
    }
  };

  return (
    <Layout
      lang={lang}
      ogLocale={s.ogLocale}
      title={`@${stats.login} · Commit Wrapped ${stats.year}`}
      description={s.meta.description}
      canonical={`${origin}/${lang}/u/${stats.login}`}
      ogUrl={ogUrl}
      ogImage={ogImage}
      ogImageAlt={t.ui.label(stats.login, stats.year)}
      page="wrapped"
      noindex={isSample}
      clientData={{ lang, stats }}
    >
      <script>{raw(BOOT)}</script>
      <main id="main" class="story" data-story aria-label={t.ui.label(stats.login, stats.year)} style={`--lang-color:${m.langColor}`}>
        <canvas class="st-backdrop" aria-hidden="true"></canvas>
        <div class="st-stage">
          <button class="st-nav st-prev" type="button" data-prev aria-label={t.ui.prev}>
            <span aria-hidden="true">←</span>
          </button>
          <div class="st-frame" data-tone="paper">
            <div class="st-top">
              <div class="st-progress" aria-hidden="true">
                {m.screens.slice(1).map(() => (
                  <i></i>
                ))}
              </div>
              <div class="st-bar">
                <a class="st-brand" href={`/${lang}/`} aria-label={t.ui.close}>
                  <span class="brand-mark" aria-hidden="true">
                    <i class="l2"></i>
                    <i class="l4"></i>
                    <i class="l1"></i>
                    <i class="l3"></i>
                  </span>
                  <span class="st-wordmark">Commit Wrapped</span>
                </a>
                {isSample ? <span class="sample-tag st-sample">{t.sample}</span> : null}
                <span class="st-tools">
                  <button class="st-btn st-pause" type="button" data-pause aria-label={t.ui.pause} data-label-pause={t.ui.pause} data-label-resume={t.ui.resume}>
                    {raw(ICONS.pause)}
                  </button>
                  <button class="st-btn st-mute" type="button" data-mute aria-pressed="false" aria-label={t.ui.mute}>
                    {raw(ICONS.sound)}
                  </button>
                </span>
              </div>
            </div>
            <div class="st-screens">{m.screens.map(screen)}</div>
            <canvas class="st-dissolve" aria-hidden="true" hidden></canvas>
          </div>
          <button class="st-nav st-next" type="button" data-next aria-label={t.ui.next}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <p class="sr-only" aria-live="polite" data-live></p>
      </main>
    </Layout>
  );
};
