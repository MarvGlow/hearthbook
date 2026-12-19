/** "12" → 12, "" → "", "12 m" → "12 m": numbers stay numbers, everything else text. */
export function parseValue(raw: string): number | string {
  const trimmed = raw.trim().replace(/^[−–]/, '-');
  if (trimmed === '') return '';
  const n = Number(trimmed.replace(',', '.'));
  return Number.isFinite(n) && /^[+-]?\d+([.,]\d+)?$/.test(trimmed) ? n : raw.trim();
}

export function toInt(raw: string, fallback = 0): number {
  const n = Number.parseInt(raw.replace(/^[−–]/, '-'), 10);
  return Number.isFinite(n) ? n : fallback;
}
