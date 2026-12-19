import { create } from 'zustand';
import { db } from '../db/database';
import i18n, { DEFAULT_LANGUAGE, isLanguage, type Language } from '../i18n';
import { applyTheme, DEFAULT_THEME, isTheme, type Theme } from '../theme/tokens';

export const APP_SETTINGS_KEY = 'app';

export interface AppSettings {
  language: Language;
  theme: Theme;
}

export const defaultSettings: AppSettings = { language: DEFAULT_LANGUAGE, theme: DEFAULT_THEME };

interface SettingsState extends AppSettings {
  loaded: boolean;
  load: () => Promise<void>;
  setLanguage: (language: Language) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

/** Keeps only known values, so a damaged or outdated record never breaks start-up. */
export function sanitizeSettings(raw: unknown): AppSettings {
  const value = (raw ?? {}) as Partial<Record<keyof AppSettings, unknown>>;
  return {
    language: isLanguage(value.language) ? value.language : defaultSettings.language,
    theme: isTheme(value.theme) ? value.theme : defaultSettings.theme,
  };
}

async function applyAll(settings: AppSettings): Promise<void> {
  applyTheme(settings.theme);
  document.documentElement.lang = settings.language;
  await i18n.changeLanguage(settings.language);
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
    const next = { language, theme: get().theme };
    set({ language });
    await applyAll(next);
    await persist(next);
  },

  setTheme: async (theme) => {
    const next = { language: get().language, theme };
    set({ theme });
    await applyAll(next);
    await persist(next);
  },
}));
