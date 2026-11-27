import type { FC } from 'hono/jsx';
import { STRINGS, type Lang } from '../../shared/i18n';
import { Brand, Footer } from './Chrome';
import { Layout } from './Layout';

interface MessageProps {
  lang: Lang;
  title: string;
  body: string;
  back: string;
  origin: string;
  path: string;
  repoUrl: string;
  authorUrl: string;
  /** Botón principal opcional (por ejemplo «Probar de nuevo»). */
  action?: { label: string; href: string };
}

/** Página simple de un mensaje (fila, error, no encontrado). No se indexa. */
export const Message: FC<MessageProps> = (p) => (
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
      <div class="message-actions">
        {p.action ? (
          <a class="btn-primary" href={p.action.href}>
            {p.action.label}
          </a>
        ) : null}
        <a class={p.action ? 'btn-ghost' : 'btn-primary'} href={`/${p.lang}/`}>
          {p.back}
        </a>
      </div>
    </main>
    <Footer lang={p.lang} repoUrl={p.repoUrl} authorUrl={p.authorUrl} />
  </Layout>
);
