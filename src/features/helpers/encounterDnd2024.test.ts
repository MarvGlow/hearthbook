import { describe, expect, it } from 'vitest';
import { creatureXp, parseLevel, partyBudget, rateEncounter, XP_BUDGET_PER_CHARACTER } from './encounterDnd2024';

describe('encounter calculator D&D 2024 (R4)', () => {
  it('uses the XP budget per character from the SRD 5.2', () => {
    expect(XP_BUDGET_PER_CHARACTER[1]).toEqual({ low: 50, moderate: 75, high: 100 });
    expect(XP_BUDGET_PER_CHARACTER[3]).toEqual({ low: 150, moderate: 225, high: 400 });
    expect(XP_BUDGET_PER_CHARACTER[5]).toEqual({ low: 500, moderate: 750, high: 1100 });
    expect(XP_BUDGET_PER_CHARACTER[10]).toEqual({ low: 1600, moderate: 2300, high: 3100 });
    expect(XP_BUDGET_PER_CHARACTER[20]).toEqual({ low: 6400, moderate: 13200, high: 22000 });
    expect(Object.keys(XP_BUDGET_PER_CHARACTER)).toHaveLength(20);
  });

  it('adds up the budget of each character', () => {
    expect(partyBudget([3, 3, 3, 3])).toEqual({ low: 600, moderate: 900, high: 1600 });
    // Mixed levels: 2 × level 5 + 1 × level 4.
    expect(partyBudget([5, 5, 4])).toEqual({ low: 1250, moderate: 1875, high: 2700 });
  });

  it('reads XP or the challenge rating of a creature', () => {
    expect(creatureXp(700, '3')).toBe(700);
    expect(creatureXp('', '3')).toBe(700);
    expect(creatureXp(undefined, '1/4')).toBe(50);
    expect(creatureXp('', '0,5')).toBe(100);
    expect(creatureXp('', 'HG 1/8')).toBe(25);
    expect(creatureXp('1.100', '')).toBe(1100);
    expect(creatureXp('', '')).toBeUndefined();
  });

  it('rates an example encounter: 4 characters of level 3 against 1 × CR 3 and 2 × CR 1/4', () => {
    const budget = partyBudget([3, 3, 3, 3]);
    const xp = creatureXp('', '3')! + 2 * creatureXp('', '1/4')!;
    expect(xp).toBe(800);
    expect(rateEncounter(xp, budget)).toBe('moderate');
  });

  it('rates each band and the edges', () => {
    const budget = partyBudget([1, 1, 1, 1, 1]); // 250 / 375 / 500
    expect(rateEncounter(0, budget)).toBe('none');
    expect(rateEncounter(250, budget)).toBe('low');
    expect(rateEncounter(251, budget)).toBe('moderate');
    expect(rateEncounter(375, budget)).toBe('moderate');
    expect(rateEncounter(500, budget)).toBe('high');
    expect(rateEncounter(501, budget)).toBe('above');
  });

  it('finds the level in the class text', () => {
    expect(parseLevel('Waldläuferin 3')).toBe(3);
    expect(parseLevel('Kämpfer 5 / Magier 2')).toBe(7);
    expect(parseLevel('Bardin')).toBeUndefined();
    expect(parseLevel('')).toBeUndefined();
  });
});
