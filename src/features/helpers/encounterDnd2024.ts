/**
 * Helper "encounter-dnd2024" (R4): XP budget per character and level (Low / Moderate / High)
 * times the characters, compared with the XP of the opponents.
 *
 * Numbers from the System Reference Document 5.2 by Wizards of the Coast LLC,
 * licensed under CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/).
 */

export interface Budget {
  low: number;
  moderate: number;
  high: number;
}

/** XP budget per character, by character level 1–20. */
export const XP_BUDGET_PER_CHARACTER: Readonly<Record<number, Budget>> = {
  1: { low: 50, moderate: 75, high: 100 },
  2: { low: 100, moderate: 150, high: 200 },
  3: { low: 150, moderate: 225, high: 400 },
  4: { low: 250, moderate: 375, high: 500 },
  5: { low: 500, moderate: 750, high: 1100 },
  6: { low: 600, moderate: 1000, high: 1400 },
  7: { low: 750, moderate: 1300, high: 1700 },
  8: { low: 1000, moderate: 1700, high: 2100 },
  9: { low: 1300, moderate: 2000, high: 2600 },
  10: { low: 1600, moderate: 2300, high: 3100 },
  11: { low: 1900, moderate: 2900, high: 4100 },
  12: { low: 2200, moderate: 3700, high: 4700 },
  13: { low: 2600, moderate: 4200, high: 5400 },
  14: { low: 2900, moderate: 4900, high: 6200 },
  15: { low: 3300, moderate: 5400, high: 7800 },
  16: { low: 3800, moderate: 6100, high: 9800 },
  17: { low: 4500, moderate: 7200, high: 11700 },
  18: { low: 5000, moderate: 8700, high: 14200 },
  19: { low: 5500, moderate: 10700, high: 17200 },
  20: { low: 6400, moderate: 13200, high: 22000 },
};

/** XP by challenge rating. CR 0 counts 10 XP (creatures with an attack); enter 0 XP directly if needed. */
export const XP_BY_CR: Readonly<Record<string, number>> = {
  '0': 10,
  '1/8': 25,
  '1/4': 50,
  '1/2': 100,
  '1': 200,
  '2': 450,
  '3': 700,
  '4': 1100,
  '5': 1800,
  '6': 2300,
  '7': 2900,
  '8': 3900,
  '9': 5000,
  '10': 5900,
  '11': 7200,
  '12': 8400,
  '13': 10000,
  '14': 11500,
  '15': 13000,
  '16': 15000,
  '17': 18000,
  '18': 20000,
  '19': 22000,
  '20': 25000,
  '21': 33000,
  '22': 41000,
  '23': 50000,
  '24': 62000,
  '25': 75000,
  '26': 90000,
  '27': 105000,
  '28': 120000,
  '29': 135000,
  '30': 155000,
};

const CR_DECIMALS: Record<string, string> = { '0.125': '1/8', '0.25': '1/4', '0.5': '1/2' };

/** XP of a creature: its XP value if entered, else from its challenge rating ("1/4", "3", "HG 3 (700 EP)"). */
export function creatureXp(xp: number | string | undefined, cr: number | string | undefined): number | undefined {
  const xpText = String(xp ?? '').replace(/[.\s]/g, '').trim();
  if (xpText !== '' && /^\d+$/.test(xpText)) return Number(xpText);
  const crText = String(cr ?? '').trim().replace(',', '.');
  const match = /(\d+\s*\/\s*\d+|\d+(?:\.\d+)?)/.exec(crText);
  if (!match?.[1]) return undefined;
  const key = match[1].replace(/\s/g, '');
  return XP_BY_CR[CR_DECIMALS[key] ?? key];
}

/** Level from a free text like "Waldläuferin 3" or "Kämpfer 5 / Magier 2" (sum of all numbers, 1–20). */
export function parseLevel(classLevel: string | undefined): number | undefined {
  const numbers = (classLevel ?? '').match(/\d+/g);
  if (!numbers) return undefined;
  const sum = numbers.reduce((a, n) => a + Number(n), 0);
  return sum >= 1 && sum <= 20 ? sum : undefined;
}

/** Budget of the whole party: sum of the budgets of each character's level. */
export function partyBudget(levels: number[]): Budget {
  return levels.reduce<Budget>(
    (sum, level) => {
      const row = XP_BUDGET_PER_CHARACTER[Math.max(1, Math.min(20, Math.round(level)))];
      return row
        ? { low: sum.low + row.low, moderate: sum.moderate + row.moderate, high: sum.high + row.high }
        : sum;
    },
    { low: 0, moderate: 0, high: 0 },
  );
}

export type EncounterRating = 'none' | 'low' | 'moderate' | 'high' | 'above';

/**
 * Where the opponents' XP falls: within the low budget, up to moderate, up to high, or above high.
 * A budget is what an encounter of that difficulty may spend.
 */
export function rateEncounter(xp: number, budget: Budget): EncounterRating {
  if (xp <= 0) return 'none';
  if (xp <= budget.low) return 'low';
  if (xp <= budget.moderate) return 'moderate';
  if (xp <= budget.high) return 'high';
  return 'above';
}
