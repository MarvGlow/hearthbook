import { describe, expect, it } from 'vitest';
import type { Entry } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { compareFeast } from './feast';

type E = Pick<Entry, 'type' | 'blocks'>;
const wf = getProfile('wilderfeast')!;

/** Invented names and numbers. */
const monster: E = {
  type: 'creature',
  blocks: {
    styles: { kind: 'values', items: [{ key: 'mighty', value: 3 }, { key: 'tricky', value: 1 }] },
    skills: { kind: 'values', items: [{ key: 'traversal', value: 2 }] },
    traits: { kind: 'abilities', items: [{ name: 'Säurespucke', text: '' }, { name: 'Zäh', text: '' }] },
  },
};
const wilder: E = {
  type: 'player-character',
  blocks: {
    styles: { kind: 'values', items: [{ key: 'mighty', value: 2 }, { key: 'tricky', value: 2 }] },
    skills: { kind: 'values', items: [{ key: 'craft', value: 3 }] },
    traits: { kind: 'abilities', items: [{ name: 'zäh', text: '' }] },
  },
};

describe('feast comparison Wilderfeast (R7)', () => {
  it('matches styles and skills by key and marks where the monster has more', () => {
    const result = compareFeast(monster, wilder, wf, 'de');
    expect(result.groups.map((g) => g.label)).toEqual(['Stile', 'Fertigkeiten']);
    expect(result.groups[0]!.rows).toEqual([
      { name: 'Mächtig', monster: 3, wilder: 2, monsterAhead: true },
      { name: 'Trickreich', monster: 1, wilder: 2, monsterAhead: false },
    ]);
    expect(result.groups[1]!.rows).toEqual([
      { name: 'Handwerk', monster: undefined, wilder: 3, monsterAhead: false },
      { name: 'Durchquerung', monster: 2, wilder: undefined, monsterAhead: true },
    ]);
    expect(result.monsterOnlyTraits).toEqual(['Säurespucke']);
  });
});
