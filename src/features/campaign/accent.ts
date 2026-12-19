import { colorTokens, contrastRatio, type Theme } from '../../core/theme/tokens';

/**
 * G3: CSS variables for a campaign's accent color. Text on the accent is dark or white,
 * whichever reads better; the accent as text is only used where it keeps 4.5:1 contrast.
 */
export function accentVariables(accent: string, theme: Theme): Record<string, string> {
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return {};
  const tokens = colorTokens[theme];
  const onAccent = contrastRatio(accent, '#1a1408') >= contrastRatio(accent, '#ffffff') ? '#1a1408' : '#ffffff';
  const accentText = contrastRatio(accent, tokens.surface) >= 4.5 ? accent : tokens.accentText;
  return {
    '--color-accent': accent,
    '--color-on-accent': onAccent,
    '--color-accent-text': accentText,
    '--color-focus': accentText,
  };
}
