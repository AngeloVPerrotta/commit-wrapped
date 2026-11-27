import type { FC } from 'hono/jsx';
import { raw } from 'hono/html';
import { STRINGS, type Lang } from '../../shared/i18n';
import { iconSvg } from '../../shared/icons';

export const Brand: FC<{ lang: Lang }> = ({ lang }) => (
  <a class="brand" href={`/${lang}/`}>
    <span class="brand-mark" aria-hidden="true">
      <i class="l2"></i>
      <i class="l4"></i>
      <i class="l1"></i>
      <i class="l3"></i>
    </span>
    <span class="brand-name">Commit Wrapped</span>
  </a>
);

export const Footer: FC<{ lang: Lang; repoUrl: string; authorUrl: string }> = ({ lang, repoUrl, authorUrl }) => {
  const s = STRINGS[lang].footer;
  const authorHost = authorUrl.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return (
    <footer class="site-footer">
      <div class="wrap footer-inner">
        <Brand lang={lang} />
        <p class="made-by">
          {s.madeBy}{' '}
          <a href={`${authorUrl}/?utm_source=commitwrapped&utm_medium=footer`} rel="noopener">
            {authorHost}
          </a>
        </p>
        <a class="footer-repo" href={repoUrl} rel="noopener">
          {raw(iconSvg('github', 16))}
          {s.repo}
        </a>
        <p class="disclaimer">{s.disclaimer}</p>
      </div>
    </footer>
  );
};
