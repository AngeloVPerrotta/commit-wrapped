import type { Child, FC } from 'hono/jsx';
import { raw } from 'hono/html';
import type { Lang } from '../../shared/i18n';

export interface Alternate {
  hreflang: string;
  href: string;
}

interface LayoutProps {
  lang: Lang;
  ogLocale: string;
  title: string;
  description: string;
  canonical: string;
  alternates?: Alternate[];
  ogImage?: string;
  jsonLd?: unknown[];
  page: string;
  noindex?: boolean;
  clientData?: unknown;
  children?: Child;
}

/** JSON seguro para meter dentro de <script>: sin "</" que cierre la etiqueta. */
export const safeJson = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

const FONTS =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Geist:wght@400..700&family=Geist+Mono:wght@400;600&family=Silkscreen&display=swap';

export const Layout: FC<LayoutProps> = (p) => (
  <>
    {raw('<!doctype html>')}
    <html lang={p.lang}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>{p.title}</title>
        <meta name="description" content={p.description} />
        {p.noindex ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={p.canonical} />}
        {(p.alternates ?? []).map((a) => (
          <link rel="alternate" hreflang={a.hreflang} href={a.href} />
        ))}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Commit Wrapped" />
        <meta property="og:title" content={p.title} />
        <meta property="og:description" content={p.description} />
        <meta property="og:url" content={p.canonical} />
        <meta property="og:locale" content={p.ogLocale} />
        {p.ogImage ? <meta property="og:image" content={p.ogImage} /> : null}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#0d1117" media="(prefers-color-scheme: dark)" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
        <link rel="stylesheet" href={FONTS} />
        <link rel="stylesheet" href="/assets/main.css" />
        {(p.jsonLd ?? []).map((item) => (
          <script type="application/ld+json">{raw(safeJson(item))}</script>
        ))}
        {p.clientData !== undefined ? (
          <script type="application/json" id="cw-data">
            {raw(safeJson(p.clientData))}
          </script>
        ) : null}
        <script type="module" src="/assets/main.js"></script>
      </head>
      <body data-page={p.page}>{p.children}</body>
    </html>
  </>
);
