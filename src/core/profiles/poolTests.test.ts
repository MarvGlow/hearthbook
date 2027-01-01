import { describe, expect, it } from 'vitest';
import { testMatcher } from './poolTests';
import { getProfile } from './registry';

const wild = getProfile('wilderfeast');
const found = (text: string, rules: boolean, language = 'de') =>
  (testMatcher(wild, language, rules)?.(text) ?? []).flatMap((s) => (s.kind === 'test' ? [[s.value, s.ref] as const] : []));

describe('tests named in texts', () => {
  it('finds style and skill, inflected or in capitals', () => {
    expect(found('Probe auf Trickreicher Handwerk, dann MÄCHTIGER GRIFF.', false)).toEqual([
      ['Trickreicher Handwerk', { style: 'tricky', skill: 'craft' }],
      ['MÄCHTIGER GRIFF', { style: 'mighty', skill: 'grab' }],
    ]);
    expect(found('Make a Precise Strike.', false, 'en')).toEqual([['Precise Strike', { style: 'precise', skill: 'strike' }]]);
  });

  it('takes a single term only in rule texts', () => {
    expect(found('Er führt den Schlag und macht sich auf die Suche.', false)).toEqual([]);
    expect(found('Lege eine Probe auf Handwerk ab.', true)).toEqual([['Handwerk', { skill: 'craft' }]]);
    expect(found('Das geht schnell, der Handwerker lacht.', true)).toEqual([]);
  });

  it('is off for systems without styles behind the dice', () => {
    expect(testMatcher(getProfile('dnd-2024'), 'de', true)).toBeUndefined();
  });
});
