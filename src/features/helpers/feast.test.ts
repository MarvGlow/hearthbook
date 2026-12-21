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
    styles: { kind: 'values', items: [{ key: 's1', label: 'Wild', value: 3 }, { key: 's2', label: 'Listig', value: 1 }] },
    skills: { kind: 'values', items: [{ key: 'k1', label: 'Klettern', value: 2 }] },
    traits: { kind: 'abilities', items: [{ name: 'Säurespucke', text: '' }, { name: 'Zäh', text: '' }] },
  },
};
const wilder: E = {
  type: 'player-character',
  blocks: {
    styles: { kind: 'values', items: [{ key: 'x', label: 'wild', value: 2 }, { key: 'y', label: 'Listig', value: 2 }] },
    skills: { kind: 'values', items: [{ key: 'z', label: 'Kochen', value: 3 }] },
    traits: { kind: 'abilities', items: [{ name: 'zäh', text: '' }] },
  },
};

describe('feast comparison Wilderfeast (R7)', () => {
  it('matches styles and skills by name and marks where the monster has more', () => {
    const result = compareFeast(monster, wilder, wf, 'de');
    expect(result.groups.map((g) => g.label)).toEqual(['Styles', 'Skills']);
    expect(result.groups[0]!.rows).toEqual([
      { name: 'Wild', monster: 3, wilder: 2, monsterAhead: true },
      { name: 'Listig', monster: 1, wilder: 2, monsterAhead: false },
    ]);
    expect(result.groups[1]!.rows).toEqual([
      { name: 'Klettern', monster: 2, wilder: undefined, monsterAhead: true },
      { name: 'Kochen', monster: undefined, wilder: 3, monsterAhead: false },
    ]);
    expect(result.monsterOnlyTraits).toEqual(['Säurespucke']);
  });
});
