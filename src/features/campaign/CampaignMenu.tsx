import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRootHandle, pickDirectory, requestAccess, saveHandle, supportsFolderAccess } from '../../core/fs/folderAccess';
import { toast } from '../../core/ui/toast';
import { updateCampaign } from '../campaigns/campaignRepo';
import { getCampaignFolder } from '../media/mediaRepo';
import { useMediaVersion } from '../media/useMediaUrl';
import { exportPackage, saveCampaignFile } from '../transfer/actions';
import { useCampaign } from './CampaignContext';

/** Campaign actions: save file (X1), export package (X2), choose campaign folder, settings. */
export function CampaignMenu({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const bump = useMediaVersion((s) => s.bump);
  const details = useRef<HTMLDetailsElement>(null);
  const [folderName, setFolderName] = useState<string | undefined>();

  useEffect(() => {
    void getCampaignFolder(campaign.id).then((f) => setFolderName(f?.name));
  }, [campaign.id]);

  const close = () => details.current?.removeAttribute('open');
  const fail = (error: unknown) => toast(error instanceof Error ? error.message : String(error), 'error');

  return (
    <details ref={details} className="menu">
      <summary className="button">{t('header.campaignMenu')}</summary>
      <div className="menu__items panel">
        <button
          type="button"
          className="button button--small"
          onClick={async () => {
            close();
            try {
              const result = await saveCampaignFile(campaign.id);
              toast(result.kind === 'folder' ? t('backup.savedToFolder', { folder: result.folder }) : t('backup.downloaded'));
            } catch (error) {
              fail(error);
            }
          }}
        >
          {t('backup.saveFile')}
        </button>
        <button
          type="button"
          className="button button--small"
          onClick={async () => {
            close();
            try {
              const missing = await exportPackage(campaign.id);
              toast(missing.length ? t('backup.packageMissing', { paths: missing.join(', ') }) : t('backup.packageDone'));
            } catch (error) {
              fail(error);
            }
          }}
        >
          {t('backup.exportPackage')}
        </button>
        {supportsFolderAccess() && (
          <button
            type="button"
            className="button button--small"
            onClick={async () => {
              close();
              try {
                const start = (await getCampaignFolder(campaign.id)) ?? (await getRootHandle());
                const folder = await pickDirectory('campaign-folder', start);
                if (!folder || !(await requestAccess(folder))) return;
                await saveHandle(campaign.id, folder);
                await updateCampaign(campaign.id, { folderName: folder.name });
                setFolderName(folder.name);
                bump();
              } catch (error) {
                fail(error);
              }
            }}
          >
            {t('backup.chooseFolder')}
          </button>
        )}
        {supportsFolderAccess() && (
          <span className="muted small menu__note">
            {folderName ? t('backup.folderName', { name: folderName }) : t('backup.noFolder')}
          </span>
        )}
        <button
          type="button"
          className="button button--small"
          onClick={() => {
            close();
            onOpenSettings();
          }}
        >
          {t('header.settings')}
        </button>
      </div>
    </details>
  );
}
