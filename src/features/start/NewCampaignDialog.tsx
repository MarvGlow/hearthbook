import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getRootHandle,
  getSubdirectory,
  pickDirectory,
  requestAccess,
  safeName,
  saveHandle,
  supportsFolderAccess,
} from '../../core/fs/folderAccess';
import type { CampaignRole, Id } from '../../core/model/types';
import { BUNDLED_PROFILES, getProfile } from '../../core/profiles/registry';
import { Icon } from '../../core/icons/Icon';
import { Dialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { playerAccent } from '../../core/theme/tokens';
import { createCampaign } from '../campaigns/campaignRepo';
import { createCharacter } from '../player/playerRepo';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (id: Id) => void;
}

type FolderChoice = 'root' | 'pick' | 'later';

export function NewCampaignDialog({ open, onClose, onCreated }: Props) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={t('newCampaign.title')}>
      <NewCampaignForm onClose={onClose} onCreated={onCreated} />
    </Dialog>
  );
}

/** Mounted each time the dialog opens, so it starts empty. */
function NewCampaignForm({ onClose, onCreated }: Omit<Props, 'open'>) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [profileId, setProfileId] = useState(BUNDLED_PROFILES[0]?.id ?? 'custom');
  const [role, setRole] = useState<CampaignRole>('gm');
  const [customAccent, setCustomAccent] = useState<string | null>(null);
  const [characterName, setCharacterName] = useState('');
  // Player campaigns get the player mode accent (docs/STYLE.md) unless one is picked.
  const accent = customAccent ?? (role === 'player' ? playerAccent.accent : (getProfile(profileId)?.presets.accent ?? '#e3a94f'));
  const [root, setRoot] = useState<FileSystemDirectoryHandle | undefined>();
  const [folderChoice, setFolderChoice] = useState<FolderChoice>('later');
  const [picked, setPicked] = useState<FileSystemDirectoryHandle | undefined>();
  const [busy, setBusy] = useState(false);
  const canUseFolders = supportsFolderAccess();

  useEffect(() => {
    void getRootHandle().then((handle) => {
      setRoot(handle);
      if (handle) setFolderChoice('root');
    });
  }, []);

  const folderPath = `Kampagnen/${safeName(name || t('newCampaign.name'))}`;

  async function pick() {
    const handle = await pickDirectory('campaign-folder', root);
    if (handle) {
      setPicked(handle);
      setFolderChoice('pick');
    }
  }

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      let folder: FileSystemDirectoryHandle | undefined;
      if (folderChoice === 'root' && root && (await requestAccess(root))) {
        folder = await getSubdirectory(root, `Kampagnen/${safeName(trimmed)}`, true);
      } else if (folderChoice === 'pick' && picked && (await requestAccess(picked))) {
        folder = picked;
      }
      const campaign = await createCampaign({ name: trimmed, profileId, role, accent, folderName: folder?.name });
      if (folder) await saveHandle(campaign.id, folder);
      // SP1: the player's own character, with the sheet from the profile template.
      if (role === 'player' && characterName.trim()) await createCharacter(campaign.id, getProfile(profileId), characterName.trim());
      onCreated(campaign.id);
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="field">
          <span className="label">{t('newCampaign.name')}</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        </label>

        <fieldset className="choice-group">
          <legend className="label">{t('newCampaign.system')}</legend>
          {BUNDLED_PROFILES.map((profile) => (
            <label key={profile.id} className="choice">
              <input
                type="radio"
                name="profile"
                value={profile.id}
                checked={profileId === profile.id}
                onChange={() => setProfileId(profile.id)}
              />
              <span>{profile.name}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className="choice-group">
          <legend className="label">{t('newCampaign.role')}</legend>
          {(['gm', 'player'] as const).map((r) => (
            <label key={r} className="choice">
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} />
              <span>{t(r === 'gm' ? 'newCampaign.roleGm' : 'newCampaign.rolePlayer')}</span>
            </label>
          ))}
        </fieldset>
        {role === 'player' && (
          <label className="field">
            <span className="label">{t('newCampaign.characterName')}</span>
            <input
              className="input"
              value={characterName}
              placeholder={t('newCampaign.characterNameHint')}
              onChange={(e) => setCharacterName(e.target.value)}
            />
          </label>
        )}

        <label className="field field--inline">
          <span className="label">{t('newCampaign.accent')}</span>
          <input
            type="color"
            className="color-input"
            value={accent}
            onChange={(e) => setCustomAccent(e.target.value)}
          />
        </label>

        <fieldset className="choice-group choice-group--column">
          <legend className="label">{t('newCampaign.folder')}</legend>
          {!canUseFolders && <p className="muted small">{t('newCampaign.folderUnsupported')}</p>}
          {canUseFolders && (
            <>
              {root && (
                <label className="choice">
                  <input
                    type="radio"
                    name="folder"
                    checked={folderChoice === 'root'}
                    onChange={() => setFolderChoice('root')}
                  />
                  <span>{t('newCampaign.folderInRoot', { path: `${root.name}/${folderPath}` })}</span>
                </label>
              )}
              <div className="row">
                {picked && (
                  <label className="choice">
                    <input
                      type="radio"
                      name="folder"
                      checked={folderChoice === 'pick'}
                      onChange={() => setFolderChoice('pick')}
                    />
                    <span>{t('newCampaign.folderPicked', { name: picked.name })}</span>
                  </label>
                )}
                <button type="button" className="button" onClick={() => void pick()}>
                  <Icon name="folder" /> {t(picked ? 'newCampaign.folderPickOther' : 'newCampaign.folderPick')}
                </button>
              </div>
              <label className="choice">
                <input
                  type="radio"
                  name="folder"
                  checked={folderChoice === 'later'}
                  onChange={() => setFolderChoice('later')}
                />
                <span>{t('newCampaign.folderLater')}</span>
              </label>
              {!root && <p className="muted small">{t('newCampaign.folderNoRoot')}</p>}
            </>
          )}
        </fieldset>
        <div className="dialog__actions">
          <button type="button" className="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="button button--primary" disabled={!name.trim() || busy}>
            {t('newCampaign.create')}
          </button>
        </div>
      </form>
    </>
  );
}
