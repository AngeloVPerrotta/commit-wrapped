import type { FC } from 'hono/jsx';
import { STRINGS, type Lang } from '../../shared/i18n';
import { Brand, Footer } from './Chrome';
import { Layout } from './Layout';

/** Página simple de un mensaje (próximamente, no encontrado). No se indexa. */
export const Message: FC<{ lang: Lang; title: string; body: string; back: string; origin: string; path: string; repoUrl: string; authorUrl: string }> = (p) => (
  <Layout
    lang={p.lang}
    ogLocale={STRINGS[p.lang].ogLocale}
    title={`${p.title} · Commit Wrapped`}
    description={p.body}
    canonical={`${p.origin}${p.path}`}
    page="message"
    noindex
  >
    <header class="topbar wrap">
      <Brand lang={p.lang} />
    </header>
    <main id="main" class="wrap message">
      <h1>{p.title}</h1>
      <p class="lead">{p.body}</p>
      <a class="btn-primary" href={`/${p.lang}/`}>
        {p.back}
      </a>
    </main>
    <Footer lang={p.lang} repoUrl={p.repoUrl} authorUrl={p.authorUrl} />
  </Layout>
);
