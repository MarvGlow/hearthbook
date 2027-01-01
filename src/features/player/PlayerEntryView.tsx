import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { relationsOf } from '../../core/board/board';
import { blockValueFor, emptyBlockValue } from '../../core/model/blocks';
import { toRichText } from '../../core/links/richText';
import type { BlockValue } from '../../core/model/types';
import { getBlockDef, getTemplate, parseLevelKey, typeLabel } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { EntryRelations } from '../board/BoardPlaces';
import { BlockEditor } from '../entries/blocks/BlockEditor';
import { DraftInput } from '../entries/blocks/DraftInput';
import { archiveEntry, renameEntry, restoreEntry, updateEntry } from '../entries/entryRepo';
import { LinkTextField } from '../entries/LinkTextField';
import { ImageField } from '../media/ImageField';

/** SP5: one person (or handout, place …) in player mode: what the player knows and their own suspicions. */
export function PlayerEntryView({ entry }: { entry: KnownEntry }) {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const back = useUi((s) => s.back);
  const goBack = useUi((s) => s.goBack);
  const closeEntry = useUi((s) => s.closeEntry);
  const [archiving, setArchiving] = useState(false);
  const template = getTemplate(profile, entry.type);
  const related = relationsOf(campaign.board, entry.id).length > 0;
  const conditions = profile?.lists.conditions ?? [];
  const setBlock = (key: string, value: BlockValue) => void updateEntry(entry.id, { blocks: { [key]: value } });

  return (
    <article className="panel stack player-entry player__reading" aria-labelledby="player-entry-name">
      <div className="row">
        <button type="button" className="button" onClick={() => (back.length > 0 ? goBack() : closeEntry())}>
          <Icon name="back" /> {t('player.back')}
        </button>
      </div>
      {entry.archived && (
        <div className="banner banner--warn">
          <p>{t('player.archivedBanner')}</p>
          <button type="button" className="button button--small" onClick={() => void restoreEntry(entry.id)}>
            {t('entries.restoreEntry')}
          </button>
        </div>
      )}
      <DraftInput
        id="player-entry-name"
        className="entry__name entry__name-input"
        value={entry.name}
        aria-label={t('entries.renameHint')}
        onCommit={(name) => void renameEntry(entry.id, name)}
      />
      <label className="field">
        <span className="label">{t('entries.changeType')}</span>
        <select
          className="select"
          value={entry.type}
          onChange={(event) => {
            const type = event.target.value;
            const blocks = { ...entry.blocks };
            for (const def of getTemplate(profile, type)?.blocks ?? [])
              if (!blocks[def.key]) blocks[def.key] = emptyBlockValue(def);
            void updateEntry(entry.id, { type, blocks });
          }}
        >
          {!(profile?.types ?? []).some((tp) => tp.type === entry.type) && (
            <option value={entry.type}>{typeLabel(profile, entry.type, i18n.language)}</option>
          )}
          {(profile?.types ?? []).map((tp) => (
            <option key={tp.type} value={tp.type}>
              {lt(tp.label)}
            </option>
          ))}
        </select>
      </label>
      <ImageField
        campaignId={campaign.id}
        image={entry.image}
        alt={entry.name}
        onChange={(image) => void updateEntry(entry.id, { image })}
      />
      <div className="field">
        <span className="label">{t('entries.summary')}</span>
        <LinkTextField
          value={entry.summary}
          label={t('entries.summary')}
          placeholder={t('entries.summaryPlaceholder')}
          multiline={false}
          selfId={entry.id}
          onSave={(summary) => void updateEntry(entry.id, { summary })}
        />
      </div>
      <div className="field">
        <span className="label">{t('player.suspicions')}</span>
        <LinkTextField
          value={entry.gmNote}
          label={t('player.suspicions')}
          placeholder={t('player.suspicionsPlaceholder')}
          selfId={entry.id}
          className="editable--note"
          onSave={(gmNote) => void updateEntry(entry.id, { gmNote })}
        />
      </div>
      {related && (
        <section className="stack" aria-labelledby="player-relations">
          <h3 id="player-relations" className="label">
            {t('links.linkedWith')}
          </h3>
          <EntryRelations entry={entry} />
        </section>
      )}
      {(template?.full ?? []).map((raw) => {
        const def = getBlockDef(template, parseLevelKey(raw).key);
        if (!def) return null;
        return (
          <BlockEditor
            key={def.key}
            def={def}
            value={blockValueFor(entry.blocks, def)}
            conditions={conditions}
            onChange={(value) => setBlock(def.key, value)}
          />
        );
      })}
      <div className="field">
        <span className="label">{t('entries.body')}</span>
        <LinkTextField
          value={entry.body.text}
          label={t('entries.body')}
          placeholder={t('entries.bodyPlaceholder')}
          selfId={entry.id}
          onSave={(text) => void updateEntry(entry.id, { body: toRichText(text) })}
        />
      </div>
      {!entry.archived && (
        <div className="row">
          <button type="button" className="button button--small" onClick={() => setArchiving(true)}>
            {t('entries.archiveEntry')}
          </button>
        </div>
      )}
      <ConfirmDialog
        open={archiving}
        title={t('entries.archiveTitle')}
        message={t('player.archiveMessage', { name: entry.name })}
        confirmLabel={t('entries.archiveEntry')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setArchiving(false)}
        onConfirm={() => {
          setArchiving(false);
          closeEntry();
          void archiveEntry(entry.id);
        }}
      />
    </article>
  );
}
