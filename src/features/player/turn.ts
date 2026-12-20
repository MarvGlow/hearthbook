import type { LocalizedText, SystemProfile } from '../../core/profiles/types';

/** One marker of the action tracker (SP3), e.g. "Aktion" or the second of three PF2e actions. */
export interface TurnSlot {
  /** `${key}:${index}` */
  id: string;
  key: string;
  label: LocalizedText;
  /** Position among slots with the same key (0-based) and how many there are. */
  index: number;
  count: number;
}

/** The markers of a turn from the profile's action economy; `count` repeats one (PF2e: 3 actions). */
export function turnSlots(profile: SystemProfile | undefined): TurnSlot[] {
  const slots: TurnSlot[] = [];
  for (const item of profile?.actionEconomy ?? []) {
    const count = Math.max(1, Math.floor(item.count ?? 1));
    for (let index = 0; index < count; index++) {
      slots.push({ id: `${item.key}:${index}`, key: item.key, label: item.label, index, count });
    }
  }
  return slots;
}

/** Marks a slot as used, or as free again. */
export function toggleSlot(used: readonly string[], slotId: string): string[] {
  return used.includes(slotId) ? used.filter((id) => id !== slotId) : [...used, slotId];
}

/** "Zug beenden": every marker is free again. Ids of slots the profile no longer has are dropped too. */
export function endTurn(): string[] {
  return [];
}

/** Keeps only ids of slots that exist (e.g. after a profile update). */
export function knownUsed(used: readonly string[], slots: readonly TurnSlot[]): string[] {
  const ids = new Set(slots.map((s) => s.id));
  return used.filter((id) => ids.has(id));
}
