import { describe, expect, it } from 'vitest';
import { getProfile } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import { adjustResource } from './playerRepo';
import { endTurn, knownUsed, toggleSlot, turnSlots } from './turn';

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
    expect(endTurn()).toEqual([]);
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
