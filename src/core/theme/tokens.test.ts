import { describe, expect, it } from 'vitest';
import { applyTheme, colorTokens, contrastRatio, THEMES } from './tokens';

describe('color tokens', () => {
  it('computes the WCAG contrast ratio', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  it.each(THEMES)('%s theme keeps text contrast of at least 4.5:1', (theme) => {
    const c = colorTokens[theme];
    const pairs: [string, string, string][] = [
      ['text on bg', c.text, c.bg],
      ['text on surface', c.text, c.surface],
      ['text on raised', c.text, c.raised],
      ['muted on bg', c.textMuted, c.bg],
      ['muted on surface', c.textMuted, c.surface],
      ['muted on raised', c.textMuted, c.raised],
      ['heading on surface', c.heading, c.surface],
      ['on-accent on accent', c.onAccent, c.accent],
      ['accent text on surface', c.accentText, c.surface],
      ['text on active', c.text, c.activeBg],
      ['accent text on active', c.accentText, c.activeBg],
      ['on-critical on critical', c.onCritical, c.critical],
      ['good on surface', c.good, c.surface],
      ['warn on surface', c.warn, c.surface],
    ];
    for (const [name, fg, bg] of pairs) {
      expect(contrastRatio(fg, bg), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('writes tokens as CSS variables', () => {
    applyTheme('light');
    const root = document.documentElement;
    expect(root.dataset.theme).toBe('light');
    expect(root.style.getPropertyValue('--color-bg')).toBe(colorTokens.light.bg);
    expect(root.style.getPropertyValue('--color-text-muted')).toBe(colorTokens.light.textMuted);
  });
});
