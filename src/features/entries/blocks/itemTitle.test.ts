import { describe, expect, it } from 'vitest';
import { getProfile, getTemplate, localize } from '../../../core/profiles/registry';
import { itemTitle } from './itemTitle';

const lt = (text: Parameters<typeof localize>[0]) => localize(text, 'de');

describe('hover texts of fixed items', () => {
  it('shows the calculation of a derived value', () => {
    const block = getTemplate(getProfile('cthulhu'), 'player-character')!.blocks.find((b) => b.key === 'hp')!;
    expect(itemTitle(block.items![0], lt)).toBe('Trefferpunkte: (KO + GR) ÷ 10, abgerundet');
  });

  it('falls back to the full name without a hint', () => {
    expect(itemTitle({ key: 'x', label: { de: 'Wert', en: 'Value' } }, lt)).toBe('Wert');
    expect(itemTitle(undefined, lt)).toBeUndefined();
  });
});
