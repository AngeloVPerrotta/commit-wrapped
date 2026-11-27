// Tipografía de 5 × 7 celdas para dibujar números con cuadraditos de contribución.
export const FONT5: Record<string, readonly string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

/** Ancho en celdas de un texto: 5 por carácter más 1 de separación. */
export const pixelWidth = (text: string): number => Math.max(0, text.length * 6 - 1);

/** true si la celda (col, row) del texto está encendida. */
export function pixelOn(text: string, col: number, row: number): boolean {
  if (row < 0 || row > 6 || col < 0 || col >= pixelWidth(text)) return false;
  const glyph = FONT5[text[Math.floor(col / 6)] ?? ''];
  const dc = col % 6;
  return dc < 5 && glyph?.[row]?.[dc] === '1';
}
