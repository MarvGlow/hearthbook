import { useTranslation } from 'react-i18next';
import type { Id } from '../../core/model/types';
import { useUi } from '../../core/ui/store';

export interface CreatedEntry {
  id: Id;
  name: string;
}

/** "Angelegt: Name" with a button that opens the new entry. */
export function EntryCreated({ entry }: { entry: CreatedEntry }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="button button--small"
      aria-label={t('generators.openCreatedLabel', { name: entry.name })}
      onClick={() => {
        const ui = useUi.getState();
        ui.setGeneratorTab(null);
        ui.openEntry(entry.id);
      }}
    >
      {t('generators.openCreated')}
    </button>
  );
}
