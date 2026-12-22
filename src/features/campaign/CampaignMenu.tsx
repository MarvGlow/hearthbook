import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { onMenuToggle } from '../../core/ui/menu';
import { getRootHandle, pickDirectory, requestAccess, saveHandle, supportsFolderAccess } from '../../core/fs/folderAccess';
import { toast } from '../../core/ui/toast';
import { updateCampaign } from '../campaigns/campaignRepo';
import { getCampaignFolder } from '../media/mediaRepo';
import { useMediaVersion } from '../media/useMediaUrl';
import { CharacterCardImportDialog } from '../exchange/CharacterCardImportDialog';
import { PlayerPackageDialog } from '../exchange/PlayerPackageDialog';
import { TransferHelpDialog } from '../exchange/TransferHelpDialog';
import { exportCharacterCard, exportPackage, readImportFile, saveCampaignFile } from '../transfer/actions';
import type { CharacterCardFile } from '../transfer/characterCard';
import { useProblemText } from '../start/ImportFlow';
import { useCampaign } from './CampaignContext';

interface Props {
  onOpenSettings: () => void;
  /** Player campaigns: choose another character (SP1). */
  onChangeCharacter?: () => void;
}

/**
 * Campaign actions in groups. Back up: save file (X1), choose campaign folder. Pass on: package (X2), for the
 * game master player package (X5) and character card import (X6), for players character card export (X6).
 */
export function CampaignMenu({ onOpenSettings, onChangeCharacter }: Props) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const problemText = useProblemText();
  const menuId = useId();
  const cardInput = useRef<HTMLInputElement>(null);
  const [packageOpen, setPackageOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [card, setCard] = useState<CharacterCardFile | null>(null);
  const isPlayer = campaign.role === 'player';
  const bump = useMediaVersion((s) => s.bump);
  const details = useRef<HTMLDetailsElement>(null);
  const [folderName, setFolderName] = useState<string | undefined>();

  useEffect(() => {
    void getCampaignFolder(campaign.id).then((f) => setFolderName(f?.name));
  }, [campaign.id]);

  const close = () => details.current?.removeAttribute('open');
  const fail = (error: unknown) => toast(error instanceof Error ? error.message : String(error), 'error');

  return (
    <>
      <details ref={details} className="menu" onToggle={onMenuToggle}>
        <summary className="button">
          <Icon name="menu" /> {t('header.campaignMenu')}
        </summary>
        <div className="menu__items panel">
          <div className="menu__group" role="group" aria-labelledby={`${menuId}-backup`}>
            <span id={`${menuId}-backup`} className="label menu__heading">
              {t('header.menuBackup')}
            </span>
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
              <Icon name="save" /> {t('backup.saveFile')}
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
                <Icon name="folder" /> {t('backup.chooseFolder')}
              </button>
            )}
            {supportsFolderAccess() && (
              <span className="muted small menu__note">
                {folderName ? t('backup.folderName', { name: folderName }) : t('backup.noFolder')}
              </span>
            )}
          </div>
          <div className="menu__group" role="group" aria-labelledby={`${menuId}-share`}>
            <span id={`${menuId}-share`} className="label menu__heading">
              {t('header.menuShare')}
            </span>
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
              <Icon name="package" /> {t('backup.exportPackage')}
            </button>
            {!isPlayer && (
              <button
                type="button"
                className="button button--small"
                onClick={() => {
                  close();
                  setPackageOpen(true);
                }}
              >
                <Icon name="people" /> {t('playerPackage.menu')}
              </button>
            )}
            {!isPlayer && (
              <button
                type="button"
                className="button button--small"
                onClick={() => {
                  close();
                  cardInput.current?.click();
                }}
              >
                <Icon name="character" /> {t('start.importCharacter')}
              </button>
            )}
            {isPlayer && campaign.characterId && (
              <button
                type="button"
                className="button button--small"
                onClick={async () => {
                  close();
                  try {
                    const result = await exportCharacterCard(campaign.id, campaign.characterId as string);
                    toast(
                      result.kind === 'folder'
                        ? t('characterCard.savedToFolder', { path: result.folder })
                        : t('characterCard.downloaded'),
                    );
                  } catch (error) {
                    fail(error);
                  }
                }}
              >
                <Icon name="character" /> {t('characterCard.export')}
              </button>
            )}
            <button
              type="button"
              className="button button--small"
              onClick={() => {
                close();
                setHelpOpen(true);
              }}
            >
              <Icon name="help" /> {t('transferHelp.open')}
            </button>
          </div>
          <div className="menu__group">
            {isPlayer && onChangeCharacter && (
              <button
                type="button"
                className="button button--small"
                onClick={() => {
                  close();
                  onChangeCharacter();
                }}
              >
                <Icon name="people" /> {t('player.changeCharacter')}
              </button>
            )}
            <button
              type="button"
              className="button button--small"
              onClick={() => {
                close();
                onOpenSettings();
              }}
            >
              <Icon name="settings" /> {t('header.settings')}
            </button>
          </div>
        </div>
      </details>
      <TransferHelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} role={campaign.role} />
      {!isPlayer && (
        <>
          <input
            ref={cardInput}
            type="file"
            className="visually-hidden"
            tabIndex={-1}
            aria-label={t('characterCard.chooseHint')}
            accept=".hearthchar,.json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              const candidate = await readImportFile(file);
              if (candidate.kind === 'problem') toast(problemText(candidate.problem), 'error');
              else if (candidate.kind !== 'character') toast(t('characterCard.notACard'), 'error');
              else if (candidate.file.profile.id !== campaign.profileId) toast(t('characterCard.otherSystem'), 'error');
              else setCard(candidate.file);
            }}
          />
          <PlayerPackageDialog open={packageOpen} onClose={() => setPackageOpen(false)} />
          <CharacterCardImportDialog card={card} campaignId={campaign.id} onClose={() => setCard(null)} />
        </>
      )}
    </>
  );
}
