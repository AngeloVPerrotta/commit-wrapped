import { describe, expect, it } from 'vitest';
import { SAMPLE_WRAPPED } from '../src/shared/sample';
import { OG_HEIGHT, OG_WIDTH, STORY_HEIGHT, STORY_WIDTH, fitSize, imageDataFromStats, renderDefaultOgSvg, renderOgSvg, renderStorySvg } from '../src/worker/og/svg';
import { woffToSfnt } from '../src/worker/og/woff';

const data = imageDataFromStats({ ...SAMPLE_WRAPPED, login: 'octo<cat>' });

describe('imágenes para compartir', () => {
  it('la vista previa mide 1200 × 630 y lleva sitio, firma y aviso', () => {
    const svg = renderOgSvg(data, 'es');
    expect(svg).toContain(`width="${OG_WIDTH}" height="${OG_HEIGHT}"`);
    expect(svg).toContain('commitwrapped.xyz');
    expect(svg).toContain('Hecho por angeloperrotta.com.ar');
    expect(svg).toContain('No afiliado a GitHub, Inc.');
    expect(svg).toContain('contribuciones en GitHub');
    expect(svg).toContain('TypeScript');
  });

  it('la historia mide 1080 × 1920 y lleva sitio, firma y aviso', () => {
    const svg = renderStorySvg(data, 'en');
    expect(svg).toContain(`width="${STORY_WIDTH}" height="${STORY_HEIGHT}"`);
    expect(svg).toContain('commitwrapped.xyz');
    expect(svg).toContain('Made by angeloperrotta.com.ar');
    expect(svg).toContain('Not affiliated with GitHub, Inc.');
    expect(svg).toContain('March 14');
  });

  it('la imagen de la landing también lleva firma y aviso', () => {
    const svg = renderDefaultOgSvg('en');
    expect(svg).toContain('commitwrapped.xyz');
    expect(svg).toContain('Made by angeloperrotta.com.ar');
    expect(svg).toContain('Not affiliated with GitHub, Inc.');
  });

  it('escapa el usuario y el lenguaje', () => {
    const evil = { ...data, topLang: { name: '<script>', color: '"red', share: 1 } };
    for (const svg of [renderOgSvg(evil, 'es'), renderStorySvg(evil, 'es')]) {
      expect(svg).toContain('@octo&lt;cat&gt;');
      expect(svg).not.toContain('<cat>');
      expect(svg).not.toContain('<script>');
      expect(svg).not.toContain('fill=""red"');
    }
  });

  it('funciona sin lenguaje, sin día pico y con el año vacío', () => {
    const empty = { ...data, total: 0, days: new Array(365).fill(0), topLang: null, busiest: null, streak: 0, noTokenDays: 365 };
    expect(renderOgSvg(empty, 'es')).toContain('365');
    expect(renderStorySvg(empty, 'en')).toContain('0 days');
  });

  it('achica la letra de textos largos', () => {
    expect(fitSize('corto', 600, 34, 0.6)).toBe(34);
    expect(fitSize('a'.repeat(40), 600, 34, 0.6)).toBeLessThan(34);
  });
});

/** Arma un WOFF de prueba con una tabla comprimida y otra sin comprimir. */
async function fakeWoff(tables: { tag: string; data: Uint8Array; compress: boolean }[]): Promise<Uint8Array> {
  const deflate = async (data: Uint8Array) =>
    new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const stored = await Promise.all(tables.map(async (t) => (t.compress ? deflate(t.data) : t.data)));
  const dirEnd = 44 + tables.length * 20;
  const offsets: number[] = [];
  let size = dirEnd;
  for (const d of stored) {
    offsets.push(size);
    size += (d.length + 3) & ~3;
  }
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  v.setUint32(0, 0x774f4646);
  v.setUint32(4, 0x00010000);
  v.setUint32(8, size);
  v.setUint16(12, tables.length);
  tables.forEach((t, i) => {
    const at = 44 + i * 20;
    v.setUint32(at, [...t.tag].reduce((n, ch) => (n << 8) | ch.charCodeAt(0), 0) >>> 0);
    v.setUint32(at + 4, offsets[i]!);
    v.setUint32(at + 8, stored[i]!.length);
    v.setUint32(at + 12, t.data.length);
    v.setUint32(at + 16, 1234 + i);
    out.set(stored[i]!, offsets[i]!);
  });
  return out;
}

describe('fuentes WOFF', () => {
  it('se descomprimen a un TTF con las mismas tablas', async () => {
    const glyf = new Uint8Array(500).map((_, i) => i % 7);
    const head = new Uint8Array([1, 2, 3, 4, 5]);
    const ttf = await woffToSfnt(await fakeWoff([{ tag: 'glyf', data: glyf, compress: true }, { tag: 'head', data: head, compress: false }]));
    const view = new DataView(ttf.buffer, ttf.byteOffset, ttf.byteLength);
    expect(view.getUint32(0)).toBe(0x00010000);
    expect(view.getUint16(4)).toBe(2);
    const table = (i: number) => {
      const at = 12 + i * 16;
      return { checksum: view.getUint32(at + 4), data: ttf.slice(view.getUint32(at + 8), view.getUint32(at + 8) + view.getUint32(at + 12)) };
    };
    expect(Array.from(table(0).data)).toEqual(Array.from(glyf));
    expect(Array.from(table(1).data)).toEqual(Array.from(head));
    expect(table(1).checksum).toBe(1235);
  });

  it('rechaza archivos que no son WOFF', async () => {
    await expect(woffToSfnt(new Uint8Array(64))).rejects.toThrow();
  });
});
