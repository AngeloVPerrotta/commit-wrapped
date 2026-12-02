// SVG → PNG con resvg (WebAssembly). Sin dependencias del Worker: también corre en Node para medir y probar.
import { Resvg, initWasm, type InitInput } from '@resvg/resvg-wasm';
import { FONT } from './svg';
import { woffToSfnt } from './woff';

export type Rasterize = (svg: string) => Promise<Uint8Array>;

/**
 * Prepara resvg una sola vez por isolate: inicia el WebAssembly y descomprime las fuentes.
 * Si algo falla, el próximo pedido vuelve a intentar.
 */
export function createRasterizer(wasm: InitInput, woffs: (ArrayBuffer | Uint8Array)[]): Rasterize {
  let ready: Promise<Uint8Array[]> | null = null;
  const setup = () =>
    (ready ??= (async () => {
      await initWasm(wasm);
      return Promise.all(woffs.map((font) => woffToSfnt(font)));
    })().catch((error: unknown) => {
      ready = null;
      throw error;
    }));

  return async (svg) => {
    const fontBuffers = await setup();
    const resvg = new Resvg(svg, {
      font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: FONT.body, sansSerifFamily: FONT.body, monospaceFamily: FONT.mono },
    });
    const image = resvg.render();
    const png = image.asPng();
    image.free();
    resvg.free();
    return png;
  };
}
