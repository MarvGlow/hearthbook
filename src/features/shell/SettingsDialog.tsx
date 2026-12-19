import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../core/i18n';
import { useSettings } from '../../core/settings/settingsStore';
import { THEMES } from '../../core/theme/tokens';

interface Props {
  open: boolean;
  onClose: () => void;
}

const themeLabelKey = { dark: 'settings.themeDark', light: 'settings.themeLight' } as const;

export function SettingsDialog({ open, onClose }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const language = useSettings((s) => s.language);
  const theme = useSettings((s) => s.theme);
  const setLanguage = useSettings((s) => s.setLanguage);
  const setTheme = useSettings((s) => s.setTheme);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    // Native <dialog>: Esc closes it and focus stays inside while open.
    <dialog ref={ref} className="settings panel" aria-labelledby="settings-title" onClose={onClose}>
      <h2 id="settings-title">{t('settings.title')}</h2>

      <fieldset className="settings__group">
        <legend className="label">{t('settings.language')}</legend>
        {LANGUAGES.map((lng) => (
          <label key={lng} className="choice">
            <input
              type="radio"
              name="language"
              value={lng}
              checked={language === lng}
              onChange={() => void setLanguage(lng)}
            />
            <span>{t(`language.${lng}`)}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="settings__group">
        <legend className="label">{t('settings.theme')}</legend>
        {THEMES.map((th) => (
          <label key={th} className="choice">
            <input type="radio" name="theme" value={th} checked={theme === th} onChange={() => void setTheme(th)} />
            <span>{t(themeLabelKey[th])}</span>
          </label>
        ))}
      </fieldset>

      <div className="settings__actions">
        <button type="button" className="button button--primary" onClick={onClose}>
          {t('settings.close')}
        </button>
      </div>
    </dialog>
  );
}
