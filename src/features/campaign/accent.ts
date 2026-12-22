import { colorTokens, contrastRatio, type Theme } from '../../core/theme/tokens';

const MIN_CONTRAST = 4.5;
/** Share of the accent in the background of a selection. */
const SELECTION_SHARE: Record<Theme, number> = { dark: 0.18, light: 0.22 };

/** Mixes two #rrggbb colors; `share` is the part of the second one (0–1). */
export function mix(from: string, to: string, share: number): string {
  const part = (hex: string, at: number) => Number.parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) => Math.round(part(from, at) + (part(to, at) - part(from, at)) * share))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** The first of 20 steps from `from` to `to` that is good enough; otherwise `to`. */
function firstStep(from: string, to: string, ok: (color: string) => boolean): string {
  for (let step = 0; step < 20; step++) {
    const color = mix(from, to, step / 20);
    if (ok(color)) return color;
  }
  return to;
}

/**
 * G3: CSS variables for a campaign's accent color. Text on the accent is dark or white,
 * whichever reads better. As text, the accent keeps its hue: it gets lighter (dark theme) or
 * darker (light theme) until it has 4.5:1 contrast on every background, also on a selection,
 * which is tinted with the same accent.
 */
export function accentVariables(accent: string, theme: Theme): Record<string, string> {
  if (!/^#[0-9a-f]{6}$/i.test(accent)) return {};
  const tokens = colorTokens[theme];
  // Warm dark or white; for the few medium colors where neither is enough, black always is.
  const onAccent =
    ['#1a1408', '#ffffff'].sort((a, b) => contrastRatio(accent, b) - contrastRatio(accent, a)).find((c) => contrastRatio(accent, c) >= MIN_CONTRAST) ??
    '#000000';
  const activeBg = firstStep(
    mix(tokens.surface, accent, SELECTION_SHARE[theme]),
    tokens.surface,
    (color) => contrastRatio(tokens.textMuted, color) >= MIN_CONTRAST,
  );
  const backgrounds = [tokens.bg, tokens.surface, tokens.raised, activeBg];
  const accentText = firstStep(accent, theme === 'dark' ? '#ffffff' : '#000000', (color) =>
    backgrounds.every((background) => contrastRatio(color, background) >= MIN_CONTRAST),
  );
  return {
    '--color-accent': accent,
    '--color-on-accent': onAccent,
    '--color-accent-text': accentText,
    '--color-active-bg': activeBg,
    '--color-focus': accentText,
  };
}
