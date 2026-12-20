import { describe, expect, it } from 'vitest';
import { cryptoDie, describeRoll, formatFormula, localizeDie, parseFormula, range, roll } from './dice';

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
