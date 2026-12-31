import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/database';
import i18n from '../i18n';
import { APP_SETTINGS_KEY, defaultSettings, sanitizeSettings, useSettings } from './settingsStore';

describe('settings', () => {
  beforeEach(async () => {
    await db.settings.clear();
    useSettings.setState({ ...defaultSettings, loaded: false });
  });

  it('starts in German with the dark theme', async () => {
    await useSettings.getState().load();
    expect(useSettings.getState()).toMatchObject({ language: 'de', theme: 'dark', loaded: true });
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('keeps language and theme across a restart', async () => {
    await useSettings.getState().load();
    await useSettings.getState().setLanguage('en');
    await useSettings.getState().setTheme('light');

    // Simulate a restart: forget the in-memory state and load again.
    useSettings.setState({ ...defaultSettings, loaded: false });
    await useSettings.getState().load();

    expect(useSettings.getState()).toMatchObject({ language: 'en', theme: 'light' });
    expect(i18n.language).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('falls back to defaults for unknown stored values', async () => {
    await db.settings.put({ key: APP_SETTINGS_KEY, value: { language: 'xx', theme: 42 } });
    await useSettings.getState().load();
    expect(useSettings.getState()).toMatchObject(defaultSettings);
  });

  it('sanitizes missing values', () => {
    expect(sanitizeSettings(undefined)).toEqual(defaultSettings);
    expect(sanitizeSettings({ theme: 'light' })).toEqual({ ...defaultSettings, theme: 'light' });
    expect(sanitizeSettings({ playerLayout: 'wide' }).playerLayout).toBe('wide');
    expect(sanitizeSettings({ playerLayout: 'huge' }).playerLayout).toBe('auto');
  });
});
