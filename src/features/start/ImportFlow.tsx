import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Id } from '../../core/model/types';
import { Dialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { campaignExists, importCampaignFile, type FileProblem, type ImportMode } from '../transfer/campaignFile';
import { importLibraryFile } from '../transfer/libraryFile';
import { importPackage } from '../transfer/package';
import { readImportFile, type ImportCandidate } from '../transfer/actions';

type Pending = Extract<ImportCandidate, { kind: 'campaign' | 'package' }>;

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
}

/** S4: one button for campaign files, packages and library files. */
export function ImportButton({ onImported, className }: Props) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const problemText = useProblemText();
  const [pending, setPending] = useState<Pending | null>(null);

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
        {t('start.import')}
      </button>
      <input
        ref={input}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        aria-label={t('import.chooseHint')}
        accept=".hearthbook,.hearthpack,.hearthlib,.json,.zip"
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
    </>
  );
}

