import type { FC } from 'hono/jsx';
import { raw } from 'hono/html';
import { renderCard } from '../../shared/card';
import { STRINGS, type Lang } from '../../shared/i18n';
import { iconSvg, type IconName } from '../../shared/icons';
import { SAMPLE } from '../../shared/sample';
import { dayToDate, level } from '../../shared/stats';
import { Brand, Footer } from './Chrome';
import { Layout } from './Layout';

interface LandingProps {
  lang: Lang;
  origin: string;
  repoUrl: string;
  authorUrl: string;
  /** Motivo por el que «Conectar con GitHub» no se completó, si vuelve con ?login=… */
  loginNotice?: 'denied' | 'state' | 'exchange' | 'unavailable';
}

const FEATURE_PATTERNS: Record<string, string> = {
  crew: '100110011',
  tokens: '000010000',
  honest: '001010100',
  ai: '101010101',
};

const SHARE_TARGETS: { icon: IconName; label: string }[] = [
  { icon: 'x', label: 'X' },
  { icon: 'linkedin', label: 'LinkedIn' },
  { icon: 'whatsapp', label: 'WhatsApp' },
  { icon: 'telegram', label: 'Telegram' },
  { icon: 'instagram', label: 'Instagram' },
];

function peakSentence(lang: Lang): string {
  const date = dayToDate(SAMPLE.year, SAMPLE.peakIndex);
  const count = String(SAMPLE.days[SAMPLE.peakIndex] ?? 0);
  if (lang === 'es') {
    const weekday = new Intl.DateTimeFormat('es', { weekday: 'long', timeZone: 'UTC' }).format(date);
    const month = new Intl.DateTimeFormat('es', { month: 'long', timeZone: 'UTC' }).format(date);
    return STRINGS.es.demo.peak(`${weekday} ${date.getUTCDate()} de ${month}`, count);
  }
  const text = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
  return STRINGS.en.demo.peak(text, count);
}

const yearOffset = new Date(Date.UTC(SAMPLE.year, 0, 1)).getUTCDay();

const Phone: FC<{ lang: Lang }> = ({ lang }) => {
  const t = STRINGS[lang].demo;
  const fmt = new Intl.NumberFormat(lang);
  const commits = Array.from({ length: 36 }, (_, i) => (i === 30 ? t.honestCommit : t.commits[(i * 7 + 3) % t.commits.length] ?? 'fix'));
  const hash = (i: number) => ((i * 2654435761) >>> 0).toString(16).padStart(8, '0').slice(0, 7);
  return (
    <div class="phone" data-demo style={`--lang-color:${SAMPLE.topLang.color}`}>
      <button class="phone-screen" type="button" aria-label={t.next}>
        <span class="story-progress" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </span>

        <span class="scene scene-year" data-scene="0">
          <span class="yr-strip" aria-hidden="true">
            {Array.from({ length: yearOffset }, () => (
              <i class="x"></i>
            ))}
            {SAMPLE.days.map((v, i) => (
              <i class={`l${level(v)}${i === SAMPLE.peakIndex ? ' pk' : ''}`}></i>
            ))}
          </span>
          <span class="yr-side">
            <span class="yr-label">{SAMPLE.year}</span>
            <span class="yr-count" data-total={SAMPLE.total}>
              {fmt.format(SAMPLE.total)}
            </span>
            <span class="yr-unit">{t.contributions}</span>
          </span>
          <span class="yr-peak">{peakSentence(lang)}</span>
        </span>

        <span class="scene scene-tokens" data-scene="1" hidden>
          <span class="tk-grid" aria-hidden="true">
            {Array.from({ length: yearOffset }, () => (
              <i class="x"></i>
            ))}
            {SAMPLE.days.map((v) => (
              <i class={v === 0 ? 'z' : `l${level(v)}`}></i>
            ))}
          </span>
          <span class="tk-num" data-target={SAMPLE.noTokenDays}>
            {SAMPLE.noTokenDays}
          </span>
          <span class="tk-label">{t.tokensLabel}</span>
          <span class="tk-joke">{t.tokensJoke}</span>
        </span>

        <span class="scene scene-honest" data-scene="2" hidden>
          <span class="gl-list" aria-hidden="true">
            {commits.map((m, i) => (
              <span class={i === 30 ? 'gl-row hl' : 'gl-row'}>
                <span class="gl-hash">{hash(i + 11)}</span>
                <span class="gl-msg">{m}</span>
              </span>
            ))}
          </span>
          <span class="gl-fade" aria-hidden="true"></span>
          <span class="gl-cap">
            <b>{t.honestTitle}</b>
            <span>
              {t.honestMeta} · «fix» ×{SAMPLE.fixCount}
            </span>
          </span>
        </span>

        <span class="dissolve" aria-hidden="true">
          {Array.from({ length: 144 }, () => (
            <i></i>
          ))}
        </span>
      </button>
    </div>
  );
};

export const Landing: FC<LandingProps> = ({ lang, origin, repoUrl, authorUrl, loginNotice }) => {
  const s = STRINGS[lang];
  const canonical = `${origin}/${lang}/`;
  const card = renderCard(
    { user: s.hero.placeholder, year: SAMPLE.year, total: SAMPLE.total, streak: SAMPLE.streak, noTokenDays: SAMPLE.noTokenDays, topLang: SAMPLE.topLang, days: SAMPLE.days },
    lang,
    'light',
  );
  const cardDark = renderCard(
    { user: s.hero.placeholder, year: SAMPLE.year, total: SAMPLE.total, streak: SAMPLE.streak, noTokenDays: SAMPLE.noTokenDays, topLang: SAMPLE.topLang, days: SAMPLE.days },
    lang,
    'dark',
  );
  const user = s.hero.placeholder;
  const snippet = [
    `<a href="${origin}/${lang}/u/${user}">`,
    `  <picture>`,
    `    <source media="(prefers-color-scheme: dark)" srcset="${origin}/card/${user}.svg?theme=dark&lang=${lang}">`,
    `    <img alt="Commit Wrapped 2026" src="${origin}/card/${user}.svg?lang=${lang}">`,
    `  </picture>`,
    `</a>`,
  ].join('\n');

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Commit Wrapped',
      url: canonical,
      description: s.meta.description,
      inLanguage: lang,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      author: { '@type': 'Person', name: 'Angelo Perrotta', url: authorUrl },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: s.faq.items.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
    },
  ];

  return (
    <Layout
      lang={lang}
      ogLocale={s.ogLocale}
      title={s.meta.title}
      description={s.meta.description}
      canonical={canonical}
      ogImage={`${origin}/og/default.png?lang=${lang}`}
      ogImageAlt={`Commit Wrapped · ${s.og.tagline}`}
      alternates={[
        { hreflang: 'es', href: `${origin}/es/` },
        { hreflang: 'en', href: `${origin}/en/` },
        { hreflang: 'x-default', href: `${origin}/` },
      ]}
      jsonLd={jsonLd}
      page="landing"
      clientData={{ lang, invalid: s.hero.invalid, copied: s.readme.copied }}
    >
      <a class="skip" href="#main">
        {s.nav.skip}
      </a>
      <header class="topbar wrap">
        <Brand lang={lang} />
        <nav class="topnav" aria-label="Commit Wrapped">
          <a class="lang-switch" href={`/${lang === 'es' ? 'en' : 'es'}/`} hreflang={lang === 'es' ? 'en' : 'es'} data-set-lang={lang === 'es' ? 'en' : 'es'}>
            {s.nav.switchTo}
          </a>
          <a class="star-link" href={repoUrl} rel="noopener">
            {raw(iconSvg('github', 16))}
            <span>{s.nav.star}</span>
          </a>
        </nav>
      </header>

      <main id="main">
        <section class="hero" aria-labelledby="hero-title">
          <canvas class="hero-grid" data-word={String(SAMPLE.year)} aria-hidden="true"></canvas>
          <div class="wrap hero-body">
            <div class="hero-copy">
              <p class="eyebrow">{s.hero.eyebrow}</p>
              <h1 id="hero-title">
                {s.hero.titleA}
                <mark>{s.hero.titleMark}</mark>
                {s.hero.titleB}
              </h1>
              <p class="lead">{s.hero.sub}</p>

              {loginNotice ? (
                <p class="login-notice" role="status">
                  {s.hero.loginNotice[loginNotice]}
                </p>
              ) : null}
              <form class="start" action={`/${lang}/u/`} method="get" novalidate>
                <label class="field-label" for="user">
                  {s.hero.inputLabel}
                </label>
                <div class="field-row">
                  <div class="field">
                    <span class="prefix" aria-hidden="true">
                      github.com/
                    </span>
                    <input
                      id="user"
                      name="user"
                      type="text"
                      placeholder={s.hero.placeholder}
                      autocomplete="username"
                      autocapitalize="none"
                      spellcheck={false}
                      maxlength={60}
                      required
                    />
                  </div>
                  <button type="submit" class="btn-primary">
                    {s.hero.cta}
                    <span aria-hidden="true"> →</span>
                  </button>
                </div>
                <p class="form-error" role="alert" hidden></p>
              </form>

              <div class="connect">
                <span>{s.hero.privateQ}</span>
                <a class="btn-ghost" href={`/auth/github?lang=${lang}`}>
                  {raw(iconSvg('github', 18))}
                  {s.hero.connect}
                </a>
                <p class="connect-note">{s.hero.connectNote}</p>
              </div>

              <ul class="trust">
                {s.hero.trust.map((item) => (
                  <li>{item}</li>
                ))}
              </ul>
            </div>

            <figure class="hero-demo">
              <Phone lang={lang} />
              <figcaption>
                <b>{s.demo.title}.</b> {s.demo.sub} <span class="sample-tag">{s.demo.sample}</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <section class="features wrap" aria-labelledby="features-title">
          <h2 id="features-title">{s.features.title}</h2>
          <ul class="feature-grid">
            {s.features.items.map((f) => (
              <li class="feature">
                <span class="mini-grid" aria-hidden="true">
                  {(FEATURE_PATTERNS[f.key] ?? '000000000').split('').map((bit, i) => (
                    <i class={bit === '1' ? (i % 2 ? 'l3' : 'l4') : 'l0'}></i>
                  ))}
                </span>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section class="readme wrap" aria-labelledby="readme-title">
          <div class="readme-copy">
            <h2 id="readme-title">{s.readme.title}</h2>
            <p>{s.readme.body}</p>
            <div class="snippet">
              <div class="snippet-head">
                <span>{s.readme.snippetLabel}</span>
                <button type="button" class="copy-btn" data-copy-target="readme-snippet">
                  {s.readme.copy}
                </button>
              </div>
              <pre id="readme-snippet" tabindex={0}>
                <code>{snippet}</code>
              </pre>
            </div>
          </div>
          <div class="readme-card">
            <div class="card-light">{raw(card)}</div>
            <div class="card-dark">{raw(cardDark)}</div>
            <span class="sample-tag">{s.demo.sample}</span>
          </div>
        </section>

        <section class="share wrap" aria-labelledby="share-title">
          <h2 id="share-title">{s.share.title}</h2>
          <p>{s.share.body}</p>
          <ul class="share-row">
            {SHARE_TARGETS.map((target) => (
              <li class={`share-chip share-${target.icon}`}>
                {raw(iconSvg(target.icon, 22, 'brand'))}
                <span>{target.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section class="faq wrap" aria-labelledby="faq-title">
          <h2 id="faq-title">{s.faq.title}</h2>
          <div class="faq-list">
            {s.faq.items.map((item) => (
              <details>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <Footer lang={lang} repoUrl={repoUrl} authorUrl={authorUrl} />
    </Layout>
  );
};
