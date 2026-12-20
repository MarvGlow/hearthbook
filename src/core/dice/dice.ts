/**
 * Dice formulas (W2): "2W6+3", "W20+5", "2d6+3", "3W6 + 1W4 - 1".
 * "W" (German) and "d" (English) mean the same. Systems differ only in which quick dice the
 * profile offers; the formula syntax is the same for all ("standard").
 */
export interface DiceTerm {
  kind: 'dice';
  sign: 1 | -1;
  count: number;
  sides: number;
}

export interface ConstantTerm {
  kind: 'constant';
  sign: 1 | -1;
  value: number;
}

export type FormulaTerm = DiceTerm | ConstantTerm;

export const MAX_DICE = 100;
export const MAX_SIDES = 1000;

/** Parses a formula; returns null if it is not one. */
export function parseFormula(input: string): FormulaTerm[] | null {
  // "2W6 3" must not turn into "2W63".
  if (/[\dwd]\s+\d/i.test(input)) return null;
  const text = input.replace(/\s+/g, '').toLowerCase();
  if (!text) return null;
  const pattern = /([+-]?)(?:(\d*)[wd](\d+)|(\d+))/gy;
  const terms: FormulaTerm[] = [];
  let index = 0;
  while (index < text.length) {
    pattern.lastIndex = index;
    const match = pattern.exec(text);
    if (!match) return null;
    const [whole, signText, countText, sidesText, constantText] = match;
    // Every term after the first needs a sign: "2w6 3" is not a formula.
    if (terms.length > 0 && !signText) return null;
    const sign = signText === '-' ? -1 : 1;
    if (sidesText !== undefined) {
      const count = countText ? Number.parseInt(countText, 10) : 1;
      const sides = Number.parseInt(sidesText, 10);
      if (count < 1 || count > MAX_DICE || sides < 2 || sides > MAX_SIDES) return null;
      terms.push({ kind: 'dice', sign, count, sides });
    } else {
      terms.push({ kind: 'constant', sign, value: Number.parseInt(constantText ?? '0', 10) });
    }
    index += whole.length;
  }
  return terms.some((t) => t.kind === 'dice') ? terms : null;
}

export interface DiceRollPart {
  term: FormulaTerm;
  /** Single dice results; empty for a constant. */
  rolls: number[];
  subtotal: number;
}

export interface RollResult {
  formula: string;
  parts: DiceRollPart[];
  total: number;
  at: string;
}

/** A random whole number from 1 to `sides`; injectable for tests. */
export type DieRoller = (sides: number) => number;

/** Fair die from the browser's cryptographic random source (no modulo bias). */
export const cryptoDie: DieRoller = (sides) => {
  const buffer = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / sides) * sides;
  let value: number;
  do {
    crypto.getRandomValues(buffer);
    value = buffer[0] ?? 0;
  } while (value >= limit);
  return (value % sides) + 1;
};

export function rollTerms(formula: string, terms: FormulaTerm[], die: DieRoller = cryptoDie): RollResult {
  const parts = terms.map((term): DiceRollPart => {
    if (term.kind === 'constant') return { term, rolls: [], subtotal: term.sign * term.value };
    const rolls = Array.from({ length: term.count }, () => die(term.sides));
    return { term, rolls, subtotal: term.sign * rolls.reduce((a, b) => a + b, 0) };
  });
  return { formula, parts, total: parts.reduce((a, p) => a + p.subtotal, 0), at: new Date().toISOString() };
}

/** Parses and rolls; null if the formula is not valid. */
export function roll(formula: string, die: DieRoller = cryptoDie): RollResult | null {
  const terms = parseFormula(formula);
  return terms ? rollTerms(formatFormula(terms, 'de'), terms, die) : null;
}

/** Writes a formula the way the language writes dice: "2W6+3" (de) or "2d6+3" (en). */
export function formatFormula(terms: FormulaTerm[], language: string): string {
  const letter = language.startsWith('de') ? 'W' : 'd';
  return terms
    .map((t, i) => {
      const sign = t.sign < 0 ? '-' : i > 0 ? '+' : '';
      return t.kind === 'dice' ? `${sign}${t.count > 1 ? t.count : ''}${letter}${t.sides}` : `${sign}${t.value}`;
    })
    .join('');
}

/** "W20" from the profile shown as "d20" in English. */
export function localizeDie(formula: string, language: string): string {
  const terms = parseFormula(formula);
  return terms ? formatFormula(terms, language) : formula;
}

/** "[4, 2] + 3" — the single dice of a roll, for the result line. */
export function describeRoll(result: RollResult): string {
  return result.parts
    .map((p, i) => {
      const sign = p.term.sign < 0 ? '− ' : i > 0 ? '+ ' : '';
      return p.term.kind === 'dice' ? `${sign}[${p.rolls.join(', ')}]` : `${sign}${p.term.value}`;
    })
    .join(' ');
}

/** Highest and lowest possible total, e.g. to scramble numbers during the animation. */
export function range(terms: FormulaTerm[]): { min: number; max: number } {
  let min = 0;
  let max = 0;
  for (const t of terms) {
    const low = t.kind === 'dice' ? t.count : t.value;
    const high = t.kind === 'dice' ? t.count * t.sides : t.value;
    if (t.sign > 0) {
      min += low;
      max += high;
    } else {
      min -= high;
      max -= low;
    }
  }
  return { min, max };
}

export const DICE_HISTORY_LIMIT = 10;
