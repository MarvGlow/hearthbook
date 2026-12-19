import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../../core/theme/tokens';
import { accentVariables } from './accent';

describe('campaign accent', () => {
  it.each(['#e3a94f', '#6fa3c7', '#2b4f8a', '#f5f0a0'])('keeps readable text for %s', (accent) => {
    for (const theme of ['dark', 'light'] as const) {
      const vars = accentVariables(accent, theme);
      expect(contrastRatio(vars['--color-on-accent']!, accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('ignores invalid colors', () => {
    expect(accentVariables('rot', 'dark')).toEqual({});
  });
});
