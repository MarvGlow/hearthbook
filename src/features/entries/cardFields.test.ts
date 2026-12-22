import { describe, expect, it } from 'vitest';
import { linkMarker } from '../../core/links/richText';
import { getProfile, getTemplate, localize } from '../../core/profiles/registry';
import { cardFieldTexts } from './cardFields';

describe('card fields', () => {
  it('shows the status of a Cthulhu clue (R8)', () => {
    const coc = getProfile('cthulhu')!;
    const clue = getTemplate(coc, 'clue');
    expect(clue?.statusOptions?.map((o) => localize(o, 'de'))).toEqual(['offen', 'gefunden']);
    const entry = { blocks: { where: { kind: 'text' as const, value: 'Im Tagebuch des Kapitäns' } }, status: 'gefunden' };
    expect(cardFieldTexts(entry, clue, (x) => localize(x, 'de'))).toEqual(['gefunden', 'Im Tagebuch des Kapitäns']);
  });

  it('shows linked entries by name', () => {
    const clue = getTemplate(getProfile('cthulhu'), 'clue');
    const entry = { blocks: { where: { kind: 'text' as const, value: `Bei ${linkMarker('x1')}` } } };
    expect(cardFieldTexts(entry, clue, (x) => localize(x, 'de'), (id) => (id === 'x1' ? 'Merla' : undefined))).toEqual(['Bei Merla']);
  });
});
