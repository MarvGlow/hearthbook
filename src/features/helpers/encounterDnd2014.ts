/**
 * Helper "encounter-dnd2014" (R5): XP thresholds per character (easy / medium / hard / deadly)
 * against the opponents' XP times a multiplier for their number, adjusted for the party size.
 *
 * Only the numbers of the D&D 5e (2014) encounter rules, no rule texts. XP by challenge rating are
 * the same as in the System Reference Document 5.1 (CC-BY-4.0), see `creatureXp`.
 */
export { creatureXp, parseLevel } from './encounterDnd2024';

export interface Thresholds {
  easy: number;
  medium: number;
  hard: number;
  deadly: number;
}

/** XP thresholds per character, by character level 1–20. */
export const XP_THRESHOLDS: Readonly<Record<number, Thresholds>> = {
  1: { easy: 25, medium: 50, hard: 75, deadly: 100 },
  2: { easy: 50, medium: 100, hard: 150, deadly: 200 },
  3: { easy: 75, medium: 150, hard: 225, deadly: 400 },
  4: { easy: 125, medium: 250, hard: 375, deadly: 500 },
  5: { easy: 250, medium: 500, hard: 750, deadly: 1100 },
  6: { easy: 300, medium: 600, hard: 900, deadly: 1400 },
  7: { easy: 350, medium: 750, hard: 1100, deadly: 1700 },
  8: { easy: 450, medium: 900, hard: 1400, deadly: 2100 },
  9: { easy: 550, medium: 1100, hard: 1600, deadly: 2400 },
  10: { easy: 600, medium: 1200, hard: 1900, deadly: 2800 },
  11: { easy: 800, medium: 1600, hard: 2400, deadly: 3600 },
  12: { easy: 1000, medium: 2000, hard: 3000, deadly: 4500 },
  13: { easy: 1100, medium: 2200, hard: 3400, deadly: 5100 },
  14: { easy: 1250, medium: 2500, hard: 3800, deadly: 5700 },
  15: { easy: 1400, medium: 2800, hard: 4300, deadly: 6400 },
  16: { easy: 1600, medium: 3200, hard: 4800, deadly: 7200 },
  17: { easy: 2000, medium: 3900, hard: 5900, deadly: 8800 },
  18: { easy: 2100, medium: 4200, hard: 6300, deadly: 9500 },
  19: { easy: 2400, medium: 4900, hard: 7300, deadly: 10900 },
  20: { easy: 2800, medium: 5700, hard: 8500, deadly: 12700 },
};

export function partyThresholds(levels: number[]): Thresholds {
  return levels.reduce<Thresholds>(
    (sum, level) => {
      const row = XP_THRESHOLDS[Math.max(1, Math.min(20, Math.round(level)))];
      return row
        ? { easy: sum.easy + row.easy, medium: sum.medium + row.medium, hard: sum.hard + row.hard, deadly: sum.deadly + row.deadly }
        : sum;
    },
    { easy: 0, medium: 0, hard: 0, deadly: 0 },
  );
}

const MULTIPLIERS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5] as const;

/**
 * Multiplier for the number of opponents: 1 → ×1, 2 → ×1.5, 3–6 → ×2, 7–10 → ×2.5, 11–14 → ×3, 15+ → ×4.
 * Fewer than three characters use the next higher multiplier, six or more the next lower one.
 */
export function multiplier(foes: number, partySize: number): number {
  if (foes <= 0) return 1;
  let index = foes === 1 ? 1 : foes === 2 ? 2 : foes <= 6 ? 3 : foes <= 10 ? 4 : foes <= 14 ? 5 : 6;
  if (partySize > 0 && partySize < 3) index += 1;
  else if (partySize >= 6) index -= 1;
  return MULTIPLIERS[Math.max(0, Math.min(MULTIPLIERS.length - 1, index))] ?? 1;
}

export type Difficulty2014 = 'none' | 'trivial' | 'easy' | 'medium' | 'hard' | 'deadly';

/** The highest threshold the adjusted XP reaches. */
export function rate2014(adjustedXp: number, thresholds: Thresholds): Difficulty2014 {
  if (adjustedXp <= 0) return 'none';
  if (adjustedXp >= thresholds.deadly) return 'deadly';
  if (adjustedXp >= thresholds.hard) return 'hard';
  if (adjustedXp >= thresholds.medium) return 'medium';
  if (adjustedXp >= thresholds.easy) return 'easy';
  return 'trivial';
}
