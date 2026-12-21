import { describe, expect, it } from 'vitest';
import {
  canApplyAdvantage,
  cryptoDie,
  describeRoll,
  dieSides,
  formatFormula,
  localizeDie,
  parseFormula,
  poolDiceCount,
  range,
  roll,
  rollPool,
  rollTerms,
} from './dice';

/** Die that returns the given results in order. */
function fixed(...results: number[]) {
  let i = 0;
  return () => results[i++ % results.length] ?? 1;
}

describe('dice formulas', () => {
  it('reads German and English notation alike', () => {
    expect(parseFormula('2W6+3')).toEqual([
      { kind: 'dice', sign: 1, count: 2, sides: 6 },
      { kind: 'constant', sign: 1, value: 3 },
    ]);
    expect(parseFormula('2d6+3')).toEqual(parseFormula('2W6+3'));
    expect(parseFormula(' w20 + 5 ')).toEqual([
      { kind: 'dice', sign: 1, count: 1, sides: 20 },
      { kind: 'constant', sign: 1, value: 5 },
    ]);
  });

  it('reads several terms and minus', () => {
    expect(parseFormula('3W6+1W4-1')).toEqual([
      { kind: 'dice', sign: 1, count: 3, sides: 6 },
      { kind: 'dice', sign: 1, count: 1, sides: 4 },
      { kind: 'constant', sign: -1, value: 1 },
    ]);
  });

  it('refuses what is not a formula', () => {
    for (const bad of ['', 'abc', '5', '2W', 'W1', '2W6 3', '2W6++3', '0W6', '101W6', 'W20x']) {
      expect(parseFormula(bad), bad).toBeNull();
    }
  });

  it('rolls and adds up', () => {
    const result = roll('2W6+3', fixed(4, 2));
    expect(result?.total).toBe(9);
    expect(result?.parts[0]?.rolls).toEqual([4, 2]);
    expect(describeRoll(result!)).toBe('[4, 2] + 3');
  });

  it('subtracts dice and constants', () => {
    expect(roll('W20-2', fixed(1))?.total).toBe(-1);
    expect(roll('W8-W4', fixed(5, 3))?.total).toBe(2);
  });

  it('writes the formula per language', () => {
    const terms = parseFormula('2d6+3')!;
    expect(formatFormula(terms, 'de')).toBe('2W6+3');
    expect(formatFormula(terms, 'en')).toBe('2d6+3');
    expect(localizeDie('W20', 'en')).toBe('d20');
  });

  it('knows the range of a formula', () => {
    expect(range(parseFormula('2W6+3')!)).toEqual({ min: 5, max: 15 });
    expect(range(parseFormula('W6-W4')!)).toEqual({ min: -3, max: 5 });
  });

  it('crypto die stays within its sides', () => {
    for (let i = 0; i < 500; i++) {
      const value = cryptoDie(6);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });
});

describe('advantage and disadvantage (W3)', () => {
  const terms = parseFormula('W20+5')!;

  it('only applies to a single die of the profile', () => {
    expect(dieSides('W20')).toBe(20);
    expect(dieSides('2W6')).toBeUndefined();
    expect(canApplyAdvantage(terms, 20)).toBe(true);
    expect(canApplyAdvantage(parseFormula('2W20')!, 20)).toBe(false);
    expect(canApplyAdvantage(parseFormula('W20+W4')!, 20)).toBe(false);
    expect(canApplyAdvantage(parseFormula('W6+2')!, 20)).toBe(false);
  });

  it('keeps the higher die with advantage and shows the other one', () => {
    const result = rollTerms('W20+5', terms, fixed(4, 17), 'advantage');
    expect(result.total).toBe(22);
    expect(result.mode).toBe('advantage');
    expect(describeRoll(result)).toBe('[17, (4)] + 5');
  });

  it('keeps the lower die with disadvantage', () => {
    const result = rollTerms('W20+5', terms, fixed(4, 17), 'disadvantage');
    expect(result.total).toBe(9);
    expect(describeRoll(result)).toBe('[4, (17)] + 5');
  });
});

describe('dice pool (W3)', () => {
  it('counts every pool die at or above the success value; the action die never counts', () => {
    const result = rollPool(4, 6, 5, 8, fixed(6, 2, 5, 1, 7));
    expect(result.total).toBe(2);
    expect(result.pool).toEqual({ successOn: 5, poolRolls: [6, 2, 5, 1], poolSides: 6, actionRoll: 7, actionSides: 8 });
    expect(result.formula).toBe('4W6+W8');
    expect(describeRoll(result)).toBe('[6, 2, 5, 1] + [7]');
  });

  it('works without an action die', () => {
    const result = rollPool(2, 6, 5, undefined, fixed(5, 4));
    expect(result.total).toBe(1);
    expect(result.pool?.actionRoll).toBeUndefined();
  });
});

describe('action die replacing a pool die (stage 5)', () => {
  it('a listed action die takes the place of one pool die', () => {
    expect(poolDiceCount(4, 'W20', ['W20'])).toBe(3);
    expect(poolDiceCount(4, 'W8', ['W20'])).toBe(4);
    expect(poolDiceCount(4, undefined, ['W20'])).toBe(4);
    expect(poolDiceCount(1, 'W20', ['W20'])).toBe(0);
  });

  it('the action die never counts as a success', () => {
    const result = rollPool(2, 6, 5, 20, fixed(5, 2, 20));
    expect(result.total).toBe(1);
    expect(result.pool?.actionRoll).toBe(20);
  });
});
