import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { permissionOf, requestAccess } from '../../core/fs/folderAccess';
import { useSettings } from '../../core/settings/settingsStore';
import { toast } from '../../core/ui/toast';
import { backupOverdue } from '../campaigns/campaignRepo';
import { getCampaignFolder } from '../media/mediaRepo';
import { useMediaVersion } from '../media/useMediaUrl';
import { saveCampaignFile } from '../transfer/actions';
import { useCampaign } from './CampaignContext';

/** G10: folder access no longer granted, backup older than 7 days. Missing media show at the image. */
export function Warnings() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const reminder = useSettings((s) => s.backupReminder);
  const version = useMediaVersion((s) => s.version);
  const bump = useMediaVersion((s) => s.bump);
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | undefined>();
  const [needsAccess, setNeedsAccess] = useState(false);
  const [backupDismissed, setBackupDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const handle = await getCampaignFolder(campaign.id);
      const permission = handle ? await permissionOf(handle) : 'granted';
      if (!cancelled) {
        setFolder(handle);
        setNeedsAccess(permission !== 'granted');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [campaign.id, version]);

  const showBackup = reminder && !backupDismissed && backupOverdue(campaign);
  if (!needsAccess && !showBackup) return null;

  return (
    <div className="stack" role="region" aria-label={t('warnings.dismiss')}>
      {needsAccess && folder && (
        <div className="warning" role="alert">
          <span>{t('warnings.folderAccess', { name: folder.name })}</span>
          <button
            type="button"
            className="button button--small"
            onClick={async () => {
              if (await requestAccess(folder)) bump();
            }}
          >
            {t('warnings.grantAccess')}
          </button>
        </div>
      )}
      {showBackup && (
        <div className="warning">
          <span>{campaign.lastBackupAt ? t('warnings.backupOverdue') : t('warnings.backupNever')}</span>
          <button
            type="button"
            className="button button--small"
            onClick={async () => {
              try {
                const result = await saveCampaignFile(campaign.id);
                toast(result.kind === 'folder' ? t('backup.savedToFolder', { folder: result.folder }) : t('backup.downloaded'));
              } catch (error) {
                toast(error instanceof Error ? error.message : String(error), 'error');
              }
            }}
          >
            {t('start.backupNow')}
          </button>
          <button type="button" className="button button--small button--ghost" onClick={() => setBackupDismissed(true)}>
            {t('warnings.dismiss')}
          </button>
        </div>
      )}
    </div>
  );
}
