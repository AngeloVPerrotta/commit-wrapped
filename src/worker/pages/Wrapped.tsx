import type { FC } from 'hono/jsx';
import { STRINGS, type Lang } from '../../shared/i18n';
import type { WrappedStats } from '../../shared/wrapped';
import { Layout } from './Layout';

export interface WrappedPageProps {
  lang: Lang;
  stats: WrappedStats;
  origin: string;
  repoUrl: string;
  authorUrl: string;
  /** true en /:lang/demo: datos de ejemplo, no se indexa. */
  isSample?: boolean;
}

// Lugar reservado para la historia de 12 pantallas (la arma el agente story-frontend).
export const WrappedPage: FC<WrappedPageProps> = ({ lang, stats, origin, isSample }) => (
  <Layout
    lang={lang}
    ogLocale={STRINGS[lang].ogLocale}
    title={`@${stats.login} · Commit Wrapped ${stats.year}`}
    description={STRINGS[lang].meta.description}
    canonical={`${origin}/${lang}/u/${stats.login}`}
    page="wrapped"
    noindex={isSample}
    clientData={{ lang, stats }}
  >
    <main id="main" class="wrap message">
      <h1>
        @{stats.login} · {stats.total}
      </h1>
    </main>
  </Layout>
);
