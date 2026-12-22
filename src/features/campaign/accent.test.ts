import { describe, expect, it } from 'vitest';
import { BUNDLED_PROFILES } from '../../core/profiles/registry';
import { colorTokens, contrastRatio, THEMES } from '../../core/theme/tokens';
import { accentVariables, mix } from './accent';

const accents = [
  ...BUNDLED_PROFILES.map((p) => p.presets.accent),
  '#5fa86b',
  '#8a2f2f',
  '#2b4f8a',
  '#f5f0a0',
  '#0000ff',
  '#000000',
  '#ffffff',
];

describe('campaign accent', () => {
  it.each(accents)('keeps text readable for %s in both themes', (accent) => {
    for (const theme of THEMES) {
      const c = colorTokens[theme];
      const vars = accentVariables(accent, theme);
      const active = vars['--color-active-bg']!;
      expect(contrastRatio(vars['--color-on-accent']!, accent)).toBeGreaterThanOrEqual(4.5);
      for (const background of [c.bg, c.surface, c.raised, active]) {
        expect(contrastRatio(vars['--color-accent-text']!, background), `${theme} accent on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(c.text, active), `${theme} text on selection`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.textMuted, active), `${theme} muted on selection`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps an accent that is readable already and the hue of one that is not', () => {
    expect(accentVariables('#e3a94f', 'dark')['--color-accent-text']).toBe('#e3a94f');
    const violet = accentVariables('#7a5cc4', 'dark')['--color-accent-text']!;
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(violet.slice(at, at + 2), 16)) as [number, number, number];
    expect(violet).not.toBe('#7a5cc4');
    expect(b).toBeGreaterThan(r);
    expect(r).toBeGreaterThan(g);
  });

  it('mixes colors', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#14161b', '#ffffff', 0)).toBe('#14161b');
  });

  it('ignores invalid colors', () => {
    expect(accentVariables('rot', 'dark')).toEqual({});
  });
});
