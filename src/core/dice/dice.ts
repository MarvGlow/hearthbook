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
  /** Advantage/disadvantage: the die that was rolled as well but does not count. */
  dropped?: number[];
  subtotal: number;
}

/** W3: roll the die twice, keep the higher (advantage) or the lower (disadvantage) result. */
export type AdvantageMode = 'advantage' | 'disadvantage';

export interface PoolOutcome {
  successOn: number;
  /** Results of the pool dice (e.g. W6). */
  poolRolls: number[];
  poolSides: number;
  /** Result of the action die (e.g. W8), if one was rolled. */
  actionRoll?: number;
  actionSides?: number;
}

export interface RollResult {
  formula: string;
  parts: DiceRollPart[];
  /** Sum, or the number of successes for a pool. */
  total: number;
  at: string;
  mode?: AdvantageMode;
  pool?: PoolOutcome;
  /** Stage 6 (ZG5): result of a random table or generator; `formula` is its name, the total is not shown. */
  resultText?: string;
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

/** Sides of a die written like "W20" or "d20"; undefined if it is not a single die. */
export function dieSides(die: string): number | undefined {
  const terms = parseFormula(die);
  const first = terms?.[0];
  return terms?.length === 1 && first?.kind === 'dice' && first.count === 1 ? first.sides : undefined;
}

/**
 * True if advantage/disadvantage can apply: the formula has exactly one single die
 * with the profile's sides (e.g. "W20+5", not "2W20").
 */
export function canApplyAdvantage(terms: FormulaTerm[], sides: number): boolean {
  const dice = terms.filter((t) => t.kind === 'dice');
  return dice.length === 1 && dice[0]?.kind === 'dice' && dice[0].count === 1 && dice[0].sides === sides;
}

export function rollTerms(
  formula: string,
  terms: FormulaTerm[],
  die: DieRoller = cryptoDie,
  mode?: AdvantageMode,
): RollResult {
  const twice = mode !== undefined && terms.filter((t) => t.kind === 'dice').length === 1;
  const parts = terms.map((term): DiceRollPart => {
    if (term.kind === 'constant') return { term, rolls: [], subtotal: term.sign * term.value };
    if (twice && term.count === 1) {
      const a = die(term.sides);
      const b = die(term.sides);
      const kept = mode === 'advantage' ? Math.max(a, b) : Math.min(a, b);
      const dropped = kept === a ? b : a;
      return { term, rolls: [kept], dropped: [dropped], subtotal: term.sign * kept };
    }
    const rolls = Array.from({ length: term.count }, () => die(term.sides));
    return { term, rolls, subtotal: term.sign * rolls.reduce((a, b) => a + b, 0) };
  });
  return {
    formula,
    parts,
    total: parts.reduce((a, p) => a + p.subtotal, 0),
    at: new Date().toISOString(),
    ...(twice && mode ? { mode } : {}),
  };
}

/**
 * W3: a dice pool (e.g. Wilderfeast): `count` pool dice plus an optional action die;
 * every die showing `successOn` or more is a success. The total is the number of successes.
 */
/**
 * Number of pool dice actually rolled: an action die the profile lists in `replacing`
 * (Wilderfeast: going wild) takes the place of one pool die.
 */
export function poolDiceCount(typed: number, actionDie: string | undefined, replacing: string[] | undefined): number {
  const n = Math.max(1, Math.floor(typed) || 1);
  return actionDie && replacing?.includes(actionDie) ? n - 1 : n;
}

export function rollPool(
  count: number,
  poolSides: number,
  successOn: number,
  actionSides?: number,
  die: DieRoller = cryptoDie,
): RollResult {
  const n = Math.max(0, Math.min(MAX_DICE, Math.floor(count)));
  const poolRolls = Array.from({ length: n }, () => die(poolSides));
  const actionRoll = actionSides ? die(actionSides) : undefined;
  // Only pool dice count as successes; the action die measures how good a success is ([A]).
  const successes = poolRolls.filter((r) => r >= successOn).length;
  const pool: PoolOutcome = {
    successOn,
    poolRolls,
    poolSides,
    ...(actionRoll !== undefined && actionSides ? { actionRoll, actionSides } : {}),
  };
  const formula = `${n}W${poolSides}${actionSides ? `+W${actionSides}` : ''}`;
  return { formula, parts: [], total: successes, at: new Date().toISOString(), pool };
}

/** Parses and rolls; null if the formula is not valid. */
export function roll(formula: string, die: DieRoller = cryptoDie): RollResult | null {
  const terms = parseFormula(formula);
  return terms ? rollTerms(formatFormula(terms, 'de'), terms, die) : null;
}

export interface Amount {
  terms: FormulaTerm[];
  factor: number;
}

export const MAX_FACTOR = 1_000_000;

/** A formula with an optional factor: "2W6 × 10" (also "x" and "*"); null if it is not one. */
export function parseAmount(input: string): Amount | null {
  const match = /^(.*?)(?:\s*[×x*]\s*(\d+))?\s*$/i.exec(input.trim());
  const terms = parseFormula(match?.[1] ?? '');
  const factor = match?.[2] === undefined ? 1 : Number.parseInt(match[2], 10);
  return terms && factor >= 1 && factor <= MAX_FACTOR ? { terms, factor } : null;
}

export function rollAmount(amount: Amount, die: DieRoller = cryptoDie): number {
  return rollTerms('', amount.terms, die).total * amount.factor;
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

/** "[4, 2] + 3" — the single dice of a roll, for the result line. A dropped die stands in parentheses: "[17, (4)] + 5". */
export function describeRoll(result: RollResult): string {
  if (result.pool) {
    const { poolRolls, actionRoll } = result.pool;
    return `[${poolRolls.join(', ')}]${actionRoll !== undefined ? ` + [${actionRoll}]` : ''}`;
  }
  return result.parts
    .map((p, i) => {
      const sign = p.term.sign < 0 ? '− ' : i > 0 ? '+ ' : '';
      if (p.term.kind !== 'dice') return `${sign}${p.term.value}`;
      const dropped = (p.dropped ?? []).map((d) => `(${d})`);
      return `${sign}[${[...p.rolls.map(String), ...dropped].join(', ')}]`;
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
