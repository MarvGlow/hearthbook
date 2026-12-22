import { useTranslation } from 'react-i18next';
import type { CampaignRole } from '../../core/model/types';
import { Dialog } from '../../core/ui/Dialog';
import './exchange.css';

/** Every file Hearthbook writes, and who can export or import it. */
const FILES = [
  { key: 'campaign', roles: ['gm', 'player'] },
  { key: 'package', roles: ['gm', 'player'] },
  { key: 'playerPackage', roles: ['gm', 'player'] },
  { key: 'character', roles: ['gm', 'player'] },
  { key: 'library', roles: ['gm'] },
] as const satisfies readonly { key: string; roles: readonly CampaignRole[] }[];

const PARTS = ['inside', 'missing', 'export', 'import'] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  /** Inside a campaign: only the files that matter for this role. */
  role?: CampaignRole;
}

/** X9: explains the kinds of files. The purpose is always visible, details unfold per kind. */
export function TransferHelpDialog({ open, onClose, role }: Props) {
  const { t } = useTranslation();
  const files = FILES.filter((file) => !role || file.roles.some((r) => r === role));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('transferHelp.title')}
      wide
      closeOnBackdrop
      actions={
        <button type="button" className="button" onClick={onClose}>
          {t('common.close')}
        </button>
      }
    >
      <p className="muted">{t('transferHelp.intro')}</p>
      <div className="transfer-help">
        {files.map(({ key }) => (
          <details key={key} className="transfer-help__item">
            <summary>
              <strong>{t(`transferHelp.${key}.name`)}</strong>
              <span className="muted">{t(`transferHelp.${key}.use`)}</span>
            </summary>
            <dl>
              {PARTS.map((part) => (
                <div key={part}>
                  <dt className="label">{t(`transferHelp.parts.${part}`)}</dt>
                  <dd>{t(`transferHelp.${key}.${part}`)}</dd>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </div>
      <p>{t('transferHelp.importing')}</p>
      {role !== 'player' && <p>{t('transferHelp.privacy')}</p>}
    </Dialog>
  );
}
