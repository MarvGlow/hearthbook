import { describe, expect, it } from 'vitest';
import { creatureXp, multiplier, partyThresholds, rate2014, XP_THRESHOLDS } from './encounterDnd2014';
import { creatureXpPf2e, parseCreatureLevel, partyBudget, ratePf2e } from './encounterPf2e';

describe('encounter calculator D&D 2014 (R5)', () => {
  it('has thresholds for every level', () => {
    expect(Object.keys(XP_THRESHOLDS)).toHaveLength(20);
    expect(XP_THRESHOLDS[1]).toEqual({ easy: 25, medium: 50, hard: 75, deadly: 100 });
    expect(XP_THRESHOLDS[20]).toEqual({ easy: 2800, medium: 5700, hard: 8500, deadly: 12700 });
  });

  it('uses the multiplier for the number of opponents and the party size', () => {
    expect(multiplier(1, 4)).toBe(1);
    expect(multiplier(2, 4)).toBe(1.5);
    expect(multiplier(4, 4)).toBe(2);
    expect(multiplier(8, 4)).toBe(2.5);
    expect(multiplier(12, 4)).toBe(3);
    expect(multiplier(15, 4)).toBe(4);
    expect(multiplier(1, 2)).toBe(1.5);
    expect(multiplier(15, 2)).toBe(5);
    expect(multiplier(1, 6)).toBe(0.5);
  });

  it('rates an example: 4 characters of level 3 against 1 × CR 2 and 2 × CR 1/4', () => {
    // 450 + 2 × 50 = 550 XP; 3 opponents → × 2 = 1100 adjusted XP.
    const thresholds = partyThresholds([3, 3, 3, 3]);
    expect(thresholds).toEqual({ easy: 300, medium: 600, hard: 900, deadly: 1600 });
    const xp = (creatureXp('', '2') ?? 0) + 2 * (creatureXp('', '1/4') ?? 0);
    expect(xp).toBe(550);
    expect(rate2014(xp * multiplier(3, 4), thresholds)).toBe('hard');
    expect(rate2014(100, thresholds)).toBe('trivial');
    expect(rate2014(0, thresholds)).toBe('none');
  });
});

describe('encounter calculator Pathfinder 2e (R5)', () => {
  it('adjusts the budget to the party size', () => {
    expect(partyBudget(4)).toEqual({ trivial: 40, low: 60, moderate: 80, severe: 120, extreme: 160 });
    expect(partyBudget(5)).toEqual({ trivial: 50, low: 80, moderate: 100, severe: 150, extreme: 200 });
    expect(partyBudget(3)).toEqual({ trivial: 30, low: 40, moderate: 60, severe: 90, extreme: 120 });
  });

  it('gives XP by level difference; elite and weak shift the level by one', () => {
    expect(creatureXpPf2e(3, 3)).toBe(40);
    expect(creatureXpPf2e(1, 3)).toBe(20);
    expect(creatureXpPf2e(5, 3)).toBe(80);
    expect(creatureXpPf2e(3, 3, 1)).toBe(60);
    expect(creatureXpPf2e(3, 3, -1)).toBe(30);
    expect(creatureXpPf2e(-3, 3)).toBe(0);
    expect(creatureXpPf2e(8, 3)).toBeUndefined();
    expect(parseCreatureLevel('Stufe −1')).toBe(-1);
    expect(parseCreatureLevel(4)).toBe(4);
  });

  it('rates an example: 4 characters of level 1 against a level 2 creature and two level −1 creatures', () => {
    // 60 + 2 × 20 = 100 XP → severe (up to 120).
    const xp = (creatureXpPf2e(2, 1) ?? 0) + 2 * (creatureXpPf2e(-1, 1) ?? 0);
    expect(xp).toBe(100);
    expect(ratePf2e(xp, partyBudget(4))).toBe('severe');
    expect(ratePf2e(200, partyBudget(4))).toBe('above');
  });
});
