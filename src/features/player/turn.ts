import type { ActionUseDef, LocalizedText, SystemProfile } from '../../core/profiles/types';

/** One marker of the action tracker (SP3), e.g. "Aktion" or the second of three PF2e actions. */
export interface TurnSlot {
  /** `${key}:${index}` */
  id: string;
  key: string;
  label: LocalizedText;
  /** Position among slots with the same key (0-based) and how many there are. */
  index: number;
  count: number;
  /** Only in this turn (Wilderfeast: after Vorbereiten). */
  extra?: boolean;
}

/** The own turn as it is kept on the device. */
export interface TurnState {
  /** Ids of used markers. */
  used: string[];
  /** Additional markers of this turn, and those already earned for the next one, by key. */
  extra: Record<string, number>;
  next: Record<string, number>;
}

export const emptyTurn = (): TurnState => ({ used: [], extra: {}, next: {} });

/** Reads a stored turn; earlier versions kept only the list of used markers. */
export function readTurn(raw: unknown): TurnState {
  const strings = (value: unknown) => (Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []);
  if (Array.isArray(raw)) return { ...emptyTurn(), used: strings(raw) };
  const value = (raw ?? {}) as Partial<Record<keyof TurnState, unknown>>;
  const counts = (x: unknown) =>
    Object.fromEntries(
      Object.entries(typeof x === 'object' && x !== null ? x : {}).filter(
        (pair): pair is [string, number] => typeof pair[1] === 'number' && pair[1] > 0,
      ),
    );
  return { used: strings(value.used), extra: counts(value.extra), next: counts(value.next) };
}

/** The markers of a turn from the profile's action economy; `count` repeats one (PF2e: 3 actions). */
export function turnSlots(profile: SystemProfile | undefined, extra: Readonly<Record<string, number>> = {}): TurnSlot[] {
  const slots: TurnSlot[] = [];
  for (const item of profile?.actionEconomy ?? []) {
    const normal = Math.max(1, Math.floor(item.count ?? 1));
    const count = normal + (extra[item.key] ?? 0);
    for (let index = 0; index < count; index++) {
      slots.push({ id: `${item.key}:${index}`, key: item.key, label: item.label, index, count, ...(index >= normal ? { extra: true } : {}) });
    }
  }
  return slots;
}

/** Marks a slot as used, or as free again. */
export function toggleSlot(used: readonly string[], slotId: string): string[] {
  return used.includes(slotId) ? used.filter((id) => id !== slotId) : [...used, slotId];
}

/** "Zug beenden": every marker is free again; what was earned for the next turn is there for exactly that one. */
export function endTurn(turn: TurnState): TurnState {
  return { used: [], extra: turn.next, next: {} };
}

/** Uses an action card: takes the first free markers it costs; null if there are not enough. */
export function playCard(turn: TurnState, slots: readonly TurnSlot[], use: ActionUseDef): TurnState | null {
  const used = knownUsed(turn.used, slots);
  for (const [key, count] of Object.entries(use.slots ?? {})) {
    const free = slots.filter((s) => s.key === key && !used.includes(s.id)).slice(0, count);
    if (free.length < count) return null;
    used.push(...free.map((s) => s.id));
  }
  const next = { ...turn.next };
  for (const [key, count] of Object.entries(use.nextTurn ?? {})) {
    // Counts once per turn.
    if ((next[key] ?? 0) >= count) return null;
    next[key] = count;
  }
  return { ...turn, used, next };
}

/** Keeps only ids of slots that exist (e.g. after a profile update). */
export function knownUsed(used: readonly string[], slots: readonly TurnSlot[]): string[] {
  const ids = new Set(slots.map((s) => s.id));
  return used.filter((id) => ids.has(id));
}
