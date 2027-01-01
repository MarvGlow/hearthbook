import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalize } from '../../core/profiles/useLocalize';
import { Dialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { createEntry, updateEntry } from './entryRepo';

/**
 * E1: choose a type, give a name; the entry opens in detail level "full".
 * `firstType`: chosen at first; `withSummary`: also asks for a short description (player mode).
 */
export function NewEntryDialog({ firstType, withSummary = false }: { firstType?: string; withSummary?: boolean }) {
  const { t } = useTranslation();
  const open = useUi((s) => s.newEntryOpen);
  const setOpen = useUi((s) => s.setNewEntryOpen);
  return (
    <Dialog open={open} onClose={() => setOpen(false)} title={t('entries.newTitle')}>
      <NewEntryForm onClose={() => setOpen(false)} firstType={firstType} withSummary={withSummary} />
    </Dialog>
  );
}

/** Mounted each time the dialog opens, so it starts empty. */
function NewEntryForm({ onClose, firstType, withSummary }: { onClose: () => void; firstType?: string; withSummary: boolean }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const setLevel = useUi((s) => s.setDetailLevel);
  const setTab = useUi((s) => s.setSidebarTab);
  const types = profile?.types ?? [];
  const [type, setType] = useState(types.find((tp) => tp.type === firstType)?.type ?? types[0]?.type ?? 'note');
  const [summary, setSummary] = useState('');
  const [name, setName] = useState('');

  async function submit() {
    if (!name.trim()) return;
    const entry = await createEntry(campaign.id, profile, { type, name });
    if (summary.trim()) await updateEntry(entry.id, { summary: summary.trim() });
    onClose();
    setTab('world');
    setLevel('full');
    openEntry(entry.id);
  }

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset className="choice-group">
        <legend className="label">{t('entries.type')}</legend>
        {types.map((tp) => (
          <label key={tp.type} className="choice">
            <input type="radio" name="type" value={tp.type} checked={type === tp.type} onChange={() => setType(tp.type)} />
            <span>{lt(tp.label)}</span>
          </label>
        ))}
      </fieldset>
      <label className="field">
        <span className="label">{t('entries.name')}</span>
        <input
          className="input"
          value={name}
          placeholder={t('entries.namePlaceholder')}
          onChange={(event) => setName(event.target.value)}
          autoFocus
          required
        />
      </label>
      {withSummary && (
        <label className="field">
          <span className="label">{t('entries.summary')}</span>
          <textarea
            className="textarea"
            rows={2}
            value={summary}
            placeholder={t('entries.summaryPlaceholder')}
            onChange={(event) => setSummary(event.target.value)}
          />
        </label>
      )}
      <div className="dialog__actions">
        <button type="button" className="button" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="button button--primary" disabled={!name.trim()}>
          {t('common.create')}
        </button>
      </div>
    </form>
  );
}
