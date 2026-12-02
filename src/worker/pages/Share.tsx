import type { FC } from 'hono/jsx';
import { raw } from 'hono/html';
import { STRINGS, type Lang } from '../../shared/i18n';
import { iconSvg, uiIconSvg } from '../../shared/icons';
import type { ShareLinks } from '../../shared/share';

/**
 * Fila de botones para compartir, al cierre de la historia. Son links reales: funcionan sin JavaScript.
 * Con JavaScript (src/client/share.ts), «Copiar link» copia al portapapeles y «Historias» abre el menú
 * para compartir del celular con la imagen vertical.
 */
export const ShareRow: FC<{ lang: Lang; links: ShareLinks }> = ({ lang, links }) => {
  const t = STRINGS[lang].share;
  const networks = [
    { key: 'x', name: 'X', href: links.x },
    { key: 'linkedin', name: 'LinkedIn', href: links.linkedin },
    { key: 'whatsapp', name: 'WhatsApp', href: links.whatsapp },
    { key: 'telegram', name: 'Telegram', href: links.telegram },
  ] as const;
  return (
    <div class="sh" data-share data-label={t.label} data-copied={t.copied} data-copy-failed={t.copyFailed} data-preparing={t.preparing}>
      <p class="sh-label" role="status" data-share-status>
        {t.label}
      </p>
      <ul class="sh-row">
        {networks.map((n) => (
          <li>
            <a class={`sh-btn sh-${n.key}`} href={n.href} target="_blank" rel="noopener" aria-label={t.on(n.name)} title={n.name}>
              {raw(iconSvg(n.key, 22, 'brand'))}
            </a>
          </li>
        ))}
        <li>
          <a class="sh-btn sh-stories" href={links.storyImage} download={links.fileName} data-share-stories aria-label={t.stories} title={t.stories}>
            {raw(iconSvg('instagram', 22, 'brand'))}
          </a>
        </li>
        <li>
          <a class="sh-btn sh-copy" href={links.link} data-share-copy aria-label={t.copy} title={t.copy}>
            {raw(uiIconSvg('link', 22))}
          </a>
        </li>
        <li>
          <a class="sh-btn sh-download" href={links.storyImage} download={links.fileName} aria-label={t.download} title={t.download}>
            {raw(uiIconSvg('download', 22))}
          </a>
        </li>
      </ul>
    </div>
  );
};
