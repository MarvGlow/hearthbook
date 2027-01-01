import { useEffect, useRef, useState } from 'react';
import { getRootHandle, pickDirectory, requestAccess, saveRootHandle, supportsFolderAccess } from '../../core/fs/folderAccess';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../core/i18n';
import { PLAYER_LAYOUTS, useSettings } from '../../core/settings/settingsStore';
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
  const backupReminder = useSettings((s) => s.backupReminder);
  const setBackupReminder = useSettings((s) => s.setBackupReminder);
  const playerLayout = useSettings((s) => s.playerLayout);
  const setPlayerLayout = useSettings((s) => s.setPlayerLayout);
  const [rootName, setRootName] = useState<string | undefined>();
  const canUseFolders = supportsFolderAccess();

  useEffect(() => {
    if (open) void getRootHandle().then((handle) => setRootName(handle?.name));
  }, [open]);

  async function chooseRoot() {
    const current = await getRootHandle();
    const handle = await pickDirectory('hearthbook-root', current);
    if (!handle || !(await requestAccess(handle))) return;
    await saveRootHandle(handle);
    setRootName(handle.name);
  }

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

      <fieldset className="settings__group">
        <legend className="label">{t('settings.playerLayout')}</legend>
        {PLAYER_LAYOUTS.map((layout) => (
          <label key={layout} className="choice">
            <input
              type="radio"
              name="playerLayout"
              value={layout}
              checked={playerLayout === layout}
              onChange={() => void setPlayerLayout(layout)}
            />
            <span>{t(`settings.playerLayouts.${layout}`)}</span>
          </label>
        ))}
        <p className="muted small settings__hint">{t('settings.playerLayoutHint')}</p>
      </fieldset>

      <fieldset className="settings__group settings__group--column">
        <legend className="label">{t('settings.folder')}</legend>
        {canUseFolders ? (
          <>
            <p>{rootName ? t('settings.folderName', { name: rootName }) : t('settings.folderNone')}</p>
            <button type="button" className="button" onClick={() => void chooseRoot()}>
              {rootName ? t('settings.folderChange') : t('settings.folderChoose')}
            </button>
            <p className="muted small">{t('settings.folderHint')}</p>
          </>
        ) : (
          <p className="muted small">{t('settings.folderUnsupported')}</p>
        )}
      </fieldset>

      <fieldset className="settings__group">
        <legend className="label">{t('settings.backupReminder')}</legend>
        <label className="choice">
          <input
            type="checkbox"
            checked={backupReminder}
            onChange={(event) => void setBackupReminder(event.target.checked)}
          />
          <span>{t('settings.backupReminderOn')}</span>
        </label>
      </fieldset>

      <div className="settings__actions">
        <button type="button" className="button button--primary" onClick={onClose}>
          {t('settings.close')}
        </button>
      </div>
    </dialog>
  );
}
