// resvg y las fuentes empaquetadas dentro del Worker (wrangler importa .wasm como módulo y .woff como datos).
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import bricolage800 from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff';
import geistMono600 from '@fontsource/geist-mono/files/geist-mono-latin-600-normal.woff';
import geist400 from '@fontsource/geist-sans/files/geist-sans-latin-400-normal.woff';
import geist600 from '@fontsource/geist-sans/files/geist-sans-latin-600-normal.woff';
import silkscreen400 from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff';
import { createRasterizer } from './rasterize';

export const svgToPng = createRasterizer(resvgWasm, [bricolage800, geist400, geist600, geistMono600, silkscreen400]);
