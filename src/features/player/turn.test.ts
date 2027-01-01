import { describe, expect, it } from 'vitest';
import { getProfile } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import { adjustResource } from './playerRepo';
import { emptyTurn, endTurn, knownUsed, playCard, readTurn, toggleSlot, turnSlots, type TurnState } from './turn';

const cardUse = (profile: SystemProfile, key: string) => (profile.lists.actions ?? []).find((a) => a.key === key)!.use!;

describe('action tracker (SP3)', () => {
  it('takes the markers from the profile', () => {
    const slots = turnSlots(getProfile('dnd-2024'));
    expect(slots.map((s) => s.key)).toEqual(['action', 'bonus', 'reaction', 'move']);
  });

  it('repeats a marker by its count (e.g. three actions plus a reaction)', () => {
    const profile = {
      actionEconomy: [
        { key: 'action', label: 'Aktion', count: 3 },
        { key: 'reaction', label: 'Reaktion' },
      ],
    } as unknown as SystemProfile;
    const slots = turnSlots(profile);
    expect(slots.map((s) => s.id)).toEqual(['action:0', 'action:1', 'action:2', 'reaction:0']);
    expect(slots[1]).toMatchObject({ index: 1, count: 3 });
  });

  it('has no markers without an action economy', () => {
    expect(turnSlots(getProfile('custom'))).toEqual([]);
  });

  it('marks, frees and resets with "Zug beenden"', () => {
    let used = toggleSlot([], 'action:0');
    used = toggleSlot(used, 'move:0');
    expect(used).toEqual(['action:0', 'move:0']);
    used = toggleSlot(used, 'action:0');
    expect(used).toEqual(['move:0']);
    expect(endTurn({ ...emptyTurn(), used })).toEqual(emptyTurn());
  });

  it('gives a fourth action for exactly one turn after Vorbereiten', () => {
    const profile = getProfile('wilderfeast')!;
    const use = cardUse(profile, 'prepare');
    const actions = (turn: TurnState) => turnSlots(profile, turn.extra).length;
    const prepared = playCard(emptyTurn(), turnSlots(profile), use)!;
    expect(prepared).toEqual({ used: ['action:0'], extra: {}, next: { action: 1 } });
    // Once per turn.
    expect(playCard(prepared, turnSlots(profile), use)).toBeNull();
    const next = endTurn(prepared);
    expect(actions(next)).toBe(4);
    expect(turnSlots(profile, next.extra).at(-1)).toMatchObject({ id: 'action:3', extra: true });
    expect(actions(endTurn(next))).toBe(3);
  });

  it('needs enough free markers for a card', () => {
    const profile = getProfile('wilderfeast')!;
    const use = cardUse(profile, 'repair');
    expect(playCard({ ...emptyTurn(), used: ['action:0', 'action:1'] }, turnSlots(profile), use)).toBeNull();
    expect(playCard({ ...emptyTurn(), used: ['action:1'] }, turnSlots(profile), use)?.used).toEqual(['action:1', 'action:0', 'action:2']);
  });

  it('reads turns stored by earlier versions', () => {
    expect(readTurn(['action:0'])).toEqual({ ...emptyTurn(), used: ['action:0'] });
    expect(readTurn(undefined)).toEqual(emptyTurn());
    expect(readTurn({ used: ['a'], extra: { action: 1, x: 'y' }, next: null })).toEqual({ used: ['a'], extra: { action: 1 }, next: {} });
  });

  it('drops markers the profile does not have', () => {
    const slots = turnSlots(getProfile('dnd-2024'));
    expect(knownUsed(['action:0', 'gone:0'], slots)).toEqual(['action:0']);
  });
});

describe('resources (SP2)', () => {
  const hp = { kind: 'resources' as const, items: [{ key: 'hp', current: 20, max: 28 }] };

  it('takes damage and healing within 0 and the maximum', () => {
    expect(adjustResource(hp, 'hp', -5)).toEqual({ kind: 'resources', items: [{ key: 'hp', current: 15, max: 28 }] });
    expect(adjustResource(hp, 'hp', -50).kind === 'resources' && adjustResource(hp, 'hp', -50)).toMatchObject({
      items: [{ current: 0 }],
    });
    expect(adjustResource(hp, 'hp', 99)).toMatchObject({ items: [{ current: 28 }] });
  });

  it('only stops at 0 without a maximum', () => {
    const free = { kind: 'resources' as const, items: [{ key: 'luck', current: 2, max: 0 }] };
    expect(adjustResource(free, 'luck', 5)).toMatchObject({ items: [{ current: 7 }] });
  });
});
