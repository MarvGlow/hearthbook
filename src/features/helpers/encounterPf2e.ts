/**
 * Helper "encounter-pf2e" (R5): XP budget by threat (trivial … extreme) for the party size,
 * against the XP of each creature by its level compared with the party level.
 * Elite adjustments count as one level higher, weak ones as one level lower.
 *
 * Numbers from the Pathfinder Second Edition encounter-building rules (game mechanics under the
 * ORC License, Paizo Inc.), no rule texts.
 */
export { parseLevel } from './encounterDnd2024';

export type Threat = 'trivial' | 'low' | 'moderate' | 'severe' | 'extreme';
export const THREATS: readonly Threat[] = ['trivial', 'low', 'moderate', 'severe', 'extreme'];

/** Budget for four characters and the change per character more or fewer. */
export const BUDGET_FOUR: Readonly<Record<Threat, { budget: number; perCharacter: number }>> = {
  trivial: { budget: 40, perCharacter: 10 },
  low: { budget: 60, perCharacter: 20 },
  moderate: { budget: 80, perCharacter: 20 },
  severe: { budget: 120, perCharacter: 30 },
  extreme: { budget: 160, perCharacter: 40 },
};

export function partyBudget(partySize: number): Record<Threat, number> {
  const diff = partySize - 4;
  return Object.fromEntries(
    THREATS.map((threat) => [threat, Math.max(0, BUDGET_FOUR[threat].budget + diff * BUDGET_FOUR[threat].perCharacter)]),
  ) as Record<Threat, number>;
}

/** XP of one creature by (creature level − party level), −4 … +4. Lower counts nothing; higher has no value. */
export const XP_BY_LEVEL_DIFFERENCE: Readonly<Record<number, number>> = {
  [-4]: 10,
  [-3]: 15,
  [-2]: 20,
  [-1]: 30,
  0: 40,
  1: 60,
  2: 80,
  3: 120,
  4: 160,
};

export type Adjustment = -1 | 0 | 1;

/** XP of a creature; undefined when it is more than four levels above the party (beyond the table). */
export function creatureXpPf2e(creatureLevel: number, partyLevel: number, adjustment: Adjustment = 0): number | undefined {
  const diff = Math.round(creatureLevel + adjustment - partyLevel);
  if (diff < -4) return 0;
  return XP_BY_LEVEL_DIFFERENCE[diff];
}

/** Level of a creature from a value like "3", "-1", "Stufe 5" or "−1". */
export function parseCreatureLevel(value: number | string | undefined): number | undefined {
  const match = /[-−]?\d+/.exec(String(value ?? ''));
  return match ? Number(match[0].replace('−', '-')) : undefined;
}

export type Rating = 'none' | Threat | 'above';

/** The lowest threat whose budget the XP fits in. */
export function ratePf2e(xp: number, budget: Record<Threat, number>): Rating {
  if (xp <= 0) return 'none';
  for (const threat of THREATS) if (xp <= budget[threat]) return threat;
  return 'above';
}
