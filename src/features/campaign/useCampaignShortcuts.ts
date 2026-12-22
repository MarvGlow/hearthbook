import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useUi } from '../../core/ui/store';
import { toast } from '../../core/ui/toast';
import { saveCampaignFile } from '../transfer/actions';
import { useCampaign } from './CampaignContext';

/**
 * G8: Ctrl+K search, Ctrl+N new entry, Ctrl+S save campaign file, Alt+←/→ back/forward.
 * Player mode has no search and no new-entry dialog: there only Ctrl+S and Alt+←/→ apply.
 */
export function useCampaignShortcuts(mode: 'gm' | 'player' = 'gm'): void {
  const { t } = useTranslation();
  const { campaign } = useCampaign();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const ui = useUi.getState();
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      if (mode === 'gm' && mod && !event.altKey && key === 'k') {
        event.preventDefault();
        ui.setSearchOpen(true);
      } else if (mode === 'gm' && mod && !event.altKey && key === 'n') {
        // Edge/Chrome keep Ctrl+N for a new window in some setups; inside the installed app it reaches us.
        event.preventDefault();
        ui.setNewEntryOpen(true);
      } else if (mod && !event.altKey && key === 's') {
        event.preventDefault();
        void saveCampaignFile(campaign.id)
          .then((result) =>
            toast(result.kind === 'folder' ? t('backup.savedToFolder', { folder: result.folder }) : t('backup.downloaded')),
          )
          .catch((error: unknown) => toast(error instanceof Error ? error.message : String(error), 'error'));
      } else if (event.altKey && !mod && event.key === 'ArrowLeft') {
        event.preventDefault();
        if (ui.phase === 'prepare') ui.goBack();
      } else if (event.altKey && !mod && event.key === 'ArrowRight') {
        event.preventDefault();
        if (ui.phase === 'prepare') ui.goForward();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [campaign.id, t, mode]);
}
