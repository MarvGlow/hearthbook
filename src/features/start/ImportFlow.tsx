import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { Id } from '../../core/model/types';
import { Dialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { campaignExists, importCampaignFile, type FileProblem, type ImportMode } from '../transfer/campaignFile';
import { importLibraryFile } from '../transfer/libraryFile';
import { importPackage } from '../transfer/package';
import { readImportFile, type ImportCandidate } from '../transfer/actions';
import type { CharacterCardFile } from '../transfer/characterCard';
import { importPlayerPackageAsNew, mergePlayerPackage, playerCampaignsFor } from '../transfer/playerPackage';
import { CharacterCardImportDialog } from '../exchange/CharacterCardImportDialog';

type Pending = Extract<ImportCandidate, { kind: 'campaign' | 'package' }>;
type PendingPlayer = { parsed: Extract<ImportCandidate, { kind: 'playerPackage' }>['parsed']; targets: { id: Id; name: string }[] };

export function useProblemText() {
  const { t } = useTranslation();
  return (problem: FileProblem | { code: 'notAPackage' }) => {
    switch (problem.code) {
      case 'newerVersion':
      case 'olderVersion':
        return t(`import.problem.${problem.code}`, { version: problem.version });
      case 'missingProfile':
        return t('import.problem.missingProfile', { profileId: problem.profileId || '?' });
      default:
        return t(`import.problem.${problem.code}`);
    }
  };
}

interface Props {
  onImported: (campaignId: Id) => void;
  className?: string;
  /** "character": the start screen's own button for character cards (S4). */
  variant?: 'any' | 'character';
}

/** S4: one button for campaign files, packages (also player packages), library files and character cards. */
export function ImportButton({ onImported, className, variant = 'any' }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const problemText = useProblemText();
  const [pending, setPending] = useState<Pending | null>(null);
  const [pendingPlayer, setPendingPlayer] = useState<PendingPlayer | null>(null);
  const [card, setCard] = useState<CharacterCardFile | null>(null);

  async function runPlayer(parsed: PendingPlayer['parsed'], targetId?: Id) {
    setPendingPlayer(null);
    try {
      if (targetId) {
        const result = await mergePlayerPackage(parsed, targetId);
        toast(t('playerPackage.merged', { added: result.added, updated: result.updated }));
        onImported(targetId);
      } else {
        const id = await importPlayerPackageAsNew(parsed);
        toast(t('playerPackage.imported', { name: parsed.file.campaign.name }));
        onImported(id);
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    }
  }

  async function run(candidate: Pending, mode: ImportMode) {
    setPending(null);
    const name = candidate.kind === 'campaign' ? candidate.file.campaign.name : candidate.parsed.file.campaign.name;
    try {
      const id =
        candidate.kind === 'campaign'
          ? await importCampaignFile(candidate.file, mode)
          : await importPackage(candidate.parsed, mode);
      toast(t('import.doneCampaign', { name }));
      onImported(id);
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    }
  }

  async function handle(file: File) {
    const candidate = await readImportFile(file);
    switch (candidate.kind) {
      case 'problem':
        toast(problemText(candidate.problem), 'error');
        return;
      case 'character':
        setCard(candidate.file);
        return;
      case 'playerPackage': {
        const targets = await playerCampaignsFor(candidate.parsed.file.campaign.originId);
        if (targets.length > 0) setPendingPlayer({ parsed: candidate.parsed, targets });
        else await runPlayer(candidate.parsed);
        return;
      }
      case 'library': {
        const result = await importLibraryFile(candidate.file);
        toast(t('import.doneLibrary', { added: result.added, updated: result.updated }));
        return;
      }
      default: {
        const campaign = candidate.kind === 'campaign' ? candidate.file.campaign : candidate.parsed.file.campaign;
        if (await campaignExists(campaign.id)) setPending(candidate);
        else await run(candidate, 'replace');
      }
    }
  }

  const pendingName = pending
    ? pending.kind === 'campaign'
      ? pending.file.campaign.name
      : pending.parsed.file.campaign.name
    : '';

  return (
    <>
      <button type="button" className={className ?? 'button'} onClick={() => input.current?.click()}>
        <Icon name={variant === 'character' ? 'character' : 'import'} />{' '}
        {variant === 'character' ? t('start.importCharacter') : t('start.import')}
      </button>
      <input
        ref={input}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        aria-label={variant === 'character' ? t('characterCard.chooseHint') : t('import.chooseHint')}
        accept={variant === 'character' ? '.hearthchar,.json' : '.hearthbook,.hearthpack,.hearthlib,.hearthchar,.json,.zip'}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void handle(file);
        }}
      />
      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title={t('import.existsTitle')}
        actions={
          <>
            <button type="button" className="button" onClick={() => setPending(null)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="button" onClick={() => pending && void run(pending, 'copy')}>
              {t('import.asCopy')}
            </button>
            <button type="button" className="button button--danger" onClick={() => pending && void run(pending, 'replace')}>
              {t('import.replace')}
            </button>
          </>
        }
      >
        <p>{t('import.existsMessage', { name: pendingName })}</p>
      </Dialog>
      <Dialog
        open={pendingPlayer !== null}
        onClose={() => setPendingPlayer(null)}
        title={t('playerPackage.importTitle')}
        actions={
          <>
            <button type="button" className="button" onClick={() => setPendingPlayer(null)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="button" onClick={() => pendingPlayer && void runPlayer(pendingPlayer.parsed)}>
              {t('playerPackage.asNew')}
            </button>
          </>
        }
      >
        <p>{t('playerPackage.importMessage', { name: pendingPlayer?.parsed.file.campaign.name ?? '' })}</p>
        <div className="stack">
          {pendingPlayer?.targets.map((target) => (
            <button
              key={target.id}
              type="button"
              className="button button--primary"
              onClick={() => void runPlayer(pendingPlayer.parsed, target.id)}
            >
              {t('playerPackage.mergeInto', { name: target.name })}
            </button>
          ))}
        </div>
        <p className="muted small">{t('playerPackage.mergeHint')}</p>
      </Dialog>
      <CharacterCardImportDialog card={card} onClose={() => setCard(null)} onDone={onImported} />
    </>
  );
}

