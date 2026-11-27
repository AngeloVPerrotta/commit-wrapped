/**
 * Normaliza lo que la persona escribe (usuario, @usuario o link de GitHub) y valida el formato de GitHub:
 * 1 a 39 caracteres, letras, números y guiones simples, sin guion al principio ni al final.
 */
export function normalizeLogin(raw: string): string | null {
  const cleaned =
    raw
      .trim()
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
      .replace(/^github\.com\//i, '')
      .replace(/^@/, '')
      .split(/[/?#\s]/)[0] ?? '';
  return /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i.test(cleaned) ? cleaned : null;
}
