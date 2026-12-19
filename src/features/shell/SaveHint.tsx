import { useTranslation } from 'react-i18next';
import { useSaveStatus } from '../../core/ui/saveStatus';
import { clockTime } from '../../core/ui/time';

/** G4: no save button, but a visible "Gespeichert ✓ hh:mm". */
export function SaveHint() {
  const { t, i18n } = useTranslation();
  const savedAt = useSaveStatus((s) => s.savedAt);
  const error = useSaveStatus((s) => s.error);

  if (error) {
    return (
      <span className="save-hint save-hint--error" role="alert">
        {t('header.saveError', { message: error })}
      </span>
    );
  }
  return (
    <span className="save-hint" role="status">
      {savedAt ? t('header.saved', { time: clockTime(savedAt, i18n.language) }) : t('header.allSaved')}
    </span>
  );
}
