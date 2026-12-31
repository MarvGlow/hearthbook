import { create } from 'zustand';
import { db } from '../db/database';
import i18n, { DEFAULT_LANGUAGE, isLanguage, type Language } from '../i18n';
import { applyTheme, DEFAULT_THEME, isTheme, type Theme } from '../theme/tokens';

export const APP_SETTINGS_KEY = 'app';

/** Width of player mode: by the window, always one column, or side by side also on smaller windows. */
export const PLAYER_LAYOUTS = ['auto', 'narrow', 'wide'] as const;
export type PlayerLayout = (typeof PLAYER_LAYOUTS)[number];

export interface AppSettings {
  language: Language;
  theme: Theme;
  /** S8/G10: warn when a campaign's last backup is older than 7 days. */
  backupReminder: boolean;
  playerLayout: PlayerLayout;
}

export const defaultSettings: AppSettings = { language: DEFAULT_LANGUAGE, theme: DEFAULT_THEME, backupReminder: true, playerLayout: 'auto' };

interface SettingsState extends AppSettings {
  loaded: boolean;
  load: () => Promise<void>;
  setLanguage: (language: Language) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
  setBackupReminder: (on: boolean) => Promise<void>;
  setPlayerLayout: (layout: PlayerLayout) => Promise<void>;
}

/** Keeps only known values, so a damaged or outdated record never breaks start-up. */
export function sanitizeSettings(raw: unknown): AppSettings {
  const value = (raw ?? {}) as Partial<Record<keyof AppSettings, unknown>>;
  return {
    language: isLanguage(value.language) ? value.language : defaultSettings.language,
    theme: isTheme(value.theme) ? value.theme : defaultSettings.theme,
    backupReminder: typeof value.backupReminder === 'boolean' ? value.backupReminder : defaultSettings.backupReminder,
    playerLayout: PLAYER_LAYOUTS.find((x) => x === value.playerLayout) ?? defaultSettings.playerLayout,
  };
}

async function applyAll(settings: AppSettings): Promise<void> {
  applyTheme(settings.theme);
  document.documentElement.lang = settings.language;
  await i18n.changeLanguage(settings.language);
}

function current(state: AppSettings): AppSettings {
  return { language: state.language, theme: state.theme, backupReminder: state.backupReminder, playerLayout: state.playerLayout };
}

async function persist(settings: AppSettings): Promise<void> {
  await db.settings.put({ key: APP_SETTINGS_KEY, value: settings });
}

export const useSettings = create<SettingsState>()((set, get) => ({
  ...defaultSettings,
  loaded: false,

  load: async () => {
    let settings = defaultSettings;
    try {
      const record = await db.settings.get(APP_SETTINGS_KEY);
      settings = sanitizeSettings(record?.value);
    } catch (error) {
      console.error('Could not read settings, using defaults', error);
    }
    await applyAll(settings);
    set({ ...settings, loaded: true });
  },

  setLanguage: async (language) => {
    const next = { ...current(get()), language };
    set({ language });
    await applyAll(next);
    await persist(next);
  },

  setTheme: async (theme) => {
    const next = { ...current(get()), theme };
    set({ theme });
    await applyAll(next);
    await persist(next);
  },

  setBackupReminder: async (backupReminder) => {
    const next = { ...current(get()), backupReminder };
    set({ backupReminder });
    await persist(next);
  },

  setPlayerLayout: async (playerLayout) => {
    const next = { ...current(get()), playerLayout };
    set({ playerLayout });
    await persist(next);
  },
}));
