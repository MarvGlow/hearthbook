/**
 * Design tokens (docs/STYLE.md). Colors are applied as CSS custom properties,
 * so components only ever use var(--…).
 */
export const THEMES = ['dark', 'light'] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = 'dark';

export interface ColorTokens {
  bg: string;
  surface: string;
  raised: string;
  line: string;
  lineStrong: string;
  text: string;
  textMuted: string;
  heading: string;
  /** Fill color for primary buttons and active states. */
  accent: string;
  /** Text on top of the accent fill. */
  onAccent: string;
  /** Accent used as text or outline on bg/surface. */
  accentText: string;
  activeBg: string;
  good: string;
  warn: string;
  critical: string;
  /** Text on a critical fill (delete buttons). */
  onCritical: string;
  focus: string;
}

export const colorTokens: Record<Theme, ColorTokens> = {
  dark: {
    bg: '#14161b',
    surface: '#1d2028',
    raised: '#252935',
    line: '#2e3340',
    lineStrong: '#3a4050',
    text: '#e8e9ee',
    textMuted: '#a7adba',
    heading: '#f3f1ea',
    accent: '#e3a94f',
    onAccent: '#1a1408',
    accentText: '#e3a94f',
    activeBg: '#3a3222',
    good: '#5fa86b',
    warn: '#d9a441',
    critical: '#d0644f',
    onCritical: '#1a0a06',
    focus: '#f0c27a',
  },
  light: {
    bg: '#f5f4f0',
    surface: '#ffffff',
    raised: '#ebe9e3',
    line: '#dedbd2',
    lineStrong: '#c5c1b6',
    text: '#1f2128',
    textMuted: '#525866',
    heading: '#15171c',
    accent: '#e3a94f',
    onAccent: '#1a1408',
    accentText: '#855610',
    activeBg: '#f4e5c8',
    good: '#3b7a46',
    warn: '#8f6510',
    critical: '#b04530',
    onCritical: '#ffffff',
    focus: '#855610',
  },
};

/** Player mode accent (docs/STYLE.md); used from stage 4 on. */
export const playerAccent = { accent: '#5fa86b', onAccent: '#0d1a10' } as const;

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

function toCssName(key: string): string {
  return `--color-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

/** Writes the color tokens of a theme onto an element (default: <html>). */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  for (const [key, value] of Object.entries(colorTokens[theme])) {
    root.style.setProperty(toCssName(key), value);
  }
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colorTokens[theme].bg);
}

// WCAG 2.x relative luminance and contrast ratio.
function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
