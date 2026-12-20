import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { EntryPeek } from '../table/TableView';

/**
 * While planning a session, a linked or pinned entry slides in from the side in detail level
 * "compact", so the plan stays where it is. Not modal: the plan can still be edited.
 */
export function EntryDrawer() {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const peekId = useUi((s) => s.peekId);
  const closePeek = useUi((s) => s.closePeek);
  const entry = peekId ? byId.get(peekId) : undefined;

  useEffect(() => {
    if (!entry) return;
    function onKey(event: KeyboardEvent) {
      // Fields and dialogs handle their own Escape first.
      if (event.key === 'Escape' && !event.defaultPrevented) closePeek();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, closePeek]);

  if (!entry) return null;
  return (
    <aside className="entry-drawer panel" aria-label={t('sessions.previewLabel')}>
      <EntryPeek key={entry.id} entry={entry} />
    </aside>
  );
}
