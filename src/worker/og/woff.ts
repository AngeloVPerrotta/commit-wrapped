// WOFF (versión 1) a TTF/OTF. resvg solo lee fuentes sin comprimir y los paquetes @fontsource traen WOFF.
// Cada tabla de un WOFF es la misma tabla del TTF, comprimida con zlib si así ocupa menos.

const inflate = async (data: Uint8Array): Promise<Uint8Array> => {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

export async function woffToSfnt(input: ArrayBuffer | Uint8Array): Promise<Uint8Array> {
  const src = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(src.buffer, src.byteOffset, src.byteLength);
  if (view.getUint32(0) !== 0x774f4646) throw new Error('No es un archivo WOFF'); // 'wOFF'
  const flavor = view.getUint32(4);
  const numTables = view.getUint16(12);

  const tables: { tag: number; checksum: number; data: Uint8Array }[] = [];
  for (let i = 0; i < numTables; i++) {
    const at = 44 + i * 20;
    const tag = view.getUint32(at);
    const offset = view.getUint32(at + 4);
    const compLength = view.getUint32(at + 8);
    const origLength = view.getUint32(at + 12);
    const checksum = view.getUint32(at + 16);
    const raw = src.subarray(offset, offset + compLength);
    const data = compLength < origLength ? await inflate(raw) : raw;
    if (data.length !== origLength) throw new Error('Tabla WOFF dañada');
    tables.push({ tag, checksum, data });
  }

  const headerSize = 12 + numTables * 16;
  const total = tables.reduce((sum, t) => sum + ((t.data.length + 3) & ~3), headerSize);
  const out = new Uint8Array(total);
  const w = new DataView(out.buffer);
  const exp = Math.floor(Math.log2(numTables));
  const searchRange = 2 ** exp * 16;
  w.setUint32(0, flavor);
  w.setUint16(4, numTables);
  w.setUint16(6, searchRange);
  w.setUint16(8, exp);
  w.setUint16(10, numTables * 16 - searchRange);

  let offset = headerSize;
  tables.forEach((t, i) => {
    const at = 12 + i * 16;
    w.setUint32(at, t.tag);
    w.setUint32(at + 4, t.checksum);
    w.setUint32(at + 8, offset);
    w.setUint32(at + 12, t.data.length);
    out.set(t.data, offset);
    offset += (t.data.length + 3) & ~3;
  });
  return out;
}
