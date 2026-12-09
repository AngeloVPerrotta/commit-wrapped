// Genera las imágenes Open Graph fijas de la landing (una por idioma) en public/og/.
// En el plan gratis de Cloudflare no se pueden armar imágenes en el Worker (cuestan más de 10 ms de CPU),
// así que se generan acá y se sirven como archivos estáticos.
//
//   npm run og:static
import { mkdirSync, writeFileSync } from 'node:fs';
import { svgToPng } from '../src/worker/og/render';
import { renderDefaultOgSvg } from '../src/worker/og/svg';

mkdirSync('public/og', { recursive: true });
for (const lang of ['es', 'en'] as const) {
  const png = await svgToPng(renderDefaultOgSvg(lang));
  writeFileSync(`public/og/landing-${lang}.png`, png);
  console.log(`public/og/landing-${lang}.png · ${Math.round(png.byteLength / 1024)} KB`);
}
