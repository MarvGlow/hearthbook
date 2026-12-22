import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import { blockValueFor, emptyBlockValue, isBlockEmpty } from '../../core/model/blocks';
import { DETAIL_LEVELS, type BlockValue, type Entry } from '../../core/model/types';
import { getBlockDef, getTemplate, parseLevelKey, typeLabel } from '../../core/profiles/registry';
import { toRichText } from '../../core/links/richText';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useClassLevelLabel } from './useClassLevelLabel';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { relativeTime } from '../../core/ui/time';
import { toast } from '../../core/ui/toast';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { copyToLibrary, detachReference, takeFromLibrary } from '../library/libraryRepo';
import { Gallery, ImageField } from '../media/ImageField';
import { MediaImage } from '../media/MediaImage';
import { BlockEditor } from './blocks/BlockEditor';
import { BlockView } from './blocks/BlockView';
import { DraftInput } from './blocks/DraftInput';
import { cardFieldTexts } from './cardFields';
import { EntryCard } from './EntryCard';
import { archiveEntry, deleteEntry, renameEntry, restoreEntry, updateEntry } from './entryRepo';
import { LinkText } from './LinkText';
import { LinkTextField } from './LinkTextField';
import { TagEditor } from './TagEditor';
import { useBacklinks, useMapMentions } from './useBacklinks';
import './entries.css';

export function EntryView({ entry }: { entry: KnownEntry }) {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { profile, byId } = useCampaign();
  const level = useUi((s) => s.detailLevel);
  const setLevel = useUi((s) => s.setDetailLevel);
  const template = getTemplate(profile, entry.type);
  const facts = cardFieldTexts(entry, template, lt, (id) => byId.get(id)?.name);
  const editable = level === 'full';

  return (
    <article className="entry" aria-labelledby="entry-name">
      <header className="entry__header">
        {editable ? (
          <NameField entry={entry} />
        ) : (
          <h2 id="entry-name" className="entry__name">
            {entry.name}
          </h2>
        )}
        <div className="row">
          {editable ? (
            <TypeSelect entry={entry} />
          ) : (
            <span className="chip">
              <Icon name={typeIcon(entry.type)} /> {typeLabel(profile, entry.type, i18n.language)}
            </span>
          )}
          {facts.map((fact) => (
            <span key={fact} className="chip">
              {fact}
            </span>
          ))}
        </div>
      </header>

      <div className="row entry__levels" role="group" aria-label={t('entries.detailLevel')}>
        <span className="label">{t('entries.detailLevel')}</span>
        {DETAIL_LEVELS.map((l) => (
          <button key={l} type="button" className="button button--small" aria-pressed={level === l} onClick={() => setLevel(l)}>
            {t(`entries.level.${l}`)}
          </button>
        ))}
        <span className="muted small">{t(`entries.levelHint.${level}`)}</span>
      </div>

      <Banners entry={entry} />

      {level === 'card' && (
        <div className="entry__card-preview">
          <EntryCard entry={entry} />
        </div>
      )}
      {level === 'compact' && <EntryCompact entry={entry} />}
      {level === 'full' && <EntryFull entry={entry} />}
    </article>
  );
}

function NameField({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  return (
    <DraftInput
      id="entry-name"
      className="entry__name entry__name-input"
      value={entry.name}
      aria-label={t('entries.renameHint')}
      title={t('entries.renameHint')}
      onCommit={(name) => void renameEntry(entry.id, name)}
    />
  );
}

function TypeSelect({ entry }: { entry: Entry }) {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const types = profile?.types ?? [];
  return (
    <select
      className="select entry__type"
      aria-label={t('entries.changeType')}
      value={entry.type}
      onChange={(event) => {
        const type = event.target.value;
        const template = getTemplate(profile, type);
        // Blocks of the old type are kept, so switching back loses nothing.
        const blocks = { ...entry.blocks };
        for (const def of template?.blocks ?? []) if (!blocks[def.key]) blocks[def.key] = emptyBlockValue(def);
        const pc =
          type === 'player-character' && !entry.pc
            ? { playerName: '', classLevel: '', quickStats: template?.quickStats ?? [], goals: '' }
            : entry.pc;
        void updateEntry(entry.id, { type, blocks, pc });
      }}
    >
      {!types.some((tp) => tp.type === entry.type) && <option value={entry.type}>{typeLabel(profile, entry.type, i18n.language)}</option>}
      {types.map((tp) => (
        <option key={tp.type} value={tp.type}>
          {lt(tp.label)}
        </option>
      ))}
    </select>
  );
}

function Banners({ entry }: { entry: KnownEntry }) {
  const { t } = useTranslation();
  const { campaign, profile } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const forgetEntry = useUi((s) => s.forgetEntry);
  const [deleting, setDeleting] = useState(false);
  const system = profile?.name ?? campaign.profileId;

  return (
    <>
      {entry.container === 'library' && (
        <div className="banner">
          <p>{t('entries.libraryBanner', { system })}</p>
          <p className="muted small">{t('entries.takeHint')}</p>
          <div className="row">
            <button
              type="button"
              className="button button--small"
              onClick={async () => openEntry((await takeFromLibrary(campaign.id, entry.id, 'copy')).id)}
            >
              {t('entries.takeCopy')}
            </button>
            <button
              type="button"
              className="button button--small"
              onClick={async () => openEntry((await takeFromLibrary(campaign.id, entry.id, 'reference')).id)}
            >
              {t('entries.takeReference')}
            </button>
            <button type="button" className="button button--small button--ghost" onClick={() => setDeleting(true)}>
              {t('entries.deleteLibraryEntry')}
            </button>
          </div>
        </div>
      )}
      {entry.source?.mode === 'reference' && entry.container === 'campaign' && (
        <div className="banner">
          <p>{t('entries.referenceBanner')}</p>
          <button type="button" className="button button--small" onClick={() => void detachReference(entry.id)}>
            {t('entries.detach')}
          </button>
        </div>
      )}
      {entry.archived && (
        <div className="banner banner--warn">
          <p>{t('entries.archivedBanner')}</p>
          <div className="row">
            <button type="button" className="button button--small" onClick={() => void restoreEntry(entry.id)}>
              {t('entries.restoreEntry')}
            </button>
            <button type="button" className="button button--small button--ghost" onClick={() => setDeleting(true)}>
              {t('entries.deleteEntry')}
            </button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={deleting}
        title={t('entries.deleteTitle')}
        message={t('entries.deleteMessage', { name: entry.name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          forgetEntry(entry.id);
          void deleteEntry(entry.id);
        }}
      />
    </>
  );
}

/** Detail level "compact" (I6): medium image, summary, resources, conditions, main abilities, behavior, last change. */
export function EntryCompact({ entry }: { entry: Entry }) {
  const { t, i18n } = useTranslation();
  const { campaign, profile } = useCampaign();
  const template = getTemplate(profile, entry.type);
  const conditions = profile?.lists.conditions ?? [];
  const last = entry.history.at(-1);

  return (
    <div className="entry-compact panel-inner">
      <div className="entry-compact__top">
        {entry.image && <MediaImage campaignId={campaign.id} media={entry.image} alt={entry.name} size="medium" zoomable />}
        <div className="stack">
          {entry.summary.trim() && (
            <p>
              <LinkText text={entry.summary} />
            </p>
          )}
          {entry.pc && (entry.pc.playerName || entry.pc.classLevel) && (
            <p className="muted">{[entry.pc.playerName, entry.pc.classLevel].filter(Boolean).join(' · ')}</p>
          )}
        </div>
      </div>
      {(template?.compact ?? []).map((raw) => {
        const { key, limit } = parseLevelKey(raw);
        const def = getBlockDef(template, key);
        if (!def) return null;
        return <BlockView key={raw} def={def} value={blockValueFor(entry.blocks, def)} conditions={conditions} limit={limit} />;
      })}
      {entry.status && (
        <p>
          <span className="label">{t('entries.status')}</span> <span className="chip">{entry.status}</span>
        </p>
      )}
      {last && (
        <p className="entry-compact__last">
          <span className="label">{t('entries.lastChange')}</span> <LinkText text={last.text} />{' '}
          <span className="muted small">· {relativeTime(last.at, i18n.language)}</span>
        </p>
      )}
      {!entry.summary.trim() && !entry.image && !last && (template?.compact ?? []).every((raw) => {
        const def = getBlockDef(template, parseLevelKey(raw).key);
        return !def || (isBlockEmpty(blockValueFor(entry.blocks, def)) && !def.common?.length);
      }) && <p className="muted">{t('blocks.empty')}</p>}
    </div>
  );
}

/** Detail level "full" (I6): everything, editable in place (E3). */
function EntryFull({ entry }: { entry: KnownEntry }) {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile, sessions } = useCampaign();
  const classLevel = useClassLevelLabel(profile);
  const template = getTemplate(profile, entry.type);
  const conditions = profile?.lists.conditions ?? [];
  const [archiving, setArchiving] = useState(false);
  const mentioning = useBacklinks(entry.id);
  const onMaps = useMapMentions(entry.id);
  const onBoard = campaign.board?.nodes.some((n) => n.entryId === entry.id) ?? false;
  const usage = [...mentioning.map((e) => e.name), ...onMaps.map((m) => t('maps.mention', { name: m.name })), ...(onBoard ? [t('board.title')] : [])];
  const isLibrary = entry.container === 'library';
  const system = profile?.name ?? campaign.profileId;

  const setBlock = (key: string, value: BlockValue) => void updateEntry(entry.id, { blocks: { [key]: value } });

  return (
    <div className="entry-full">
      <div className="entry-full__top">
        <ImageField
          campaignId={campaign.id}
          image={entry.image}
          alt={entry.name}
          onChange={(image) => void updateEntry(entry.id, { image })}
        />
        <div className="stack entry-full__texts">
          <div className="field">
            <span className="label">{t('entries.summary')}</span>
            <LinkTextField
              value={entry.summary}
              label={t('entries.summary')}
              placeholder={t('entries.summaryPlaceholder')}
              multiline={false}
              selfId={entry.id}
              className="editable--summary"
              onSave={(summary) => void updateEntry(entry.id, { summary })}
            />
          </div>
          {entry.pc && (
            <div className="entry-full__pc">
              <label className="field">
                <span className="label">{t('entries.player')}</span>
                <DraftInput
                  value={entry.pc.playerName}
                  placeholder={t('entries.playerPlaceholder')}
                  onCommit={(playerName) => void updateEntry(entry.id, { pc: { playerName } })}
                />
              </label>
              <label className="field">
                <span className="label">{classLevel.label}</span>
                <DraftInput
                  value={entry.pc.classLevel}
                  placeholder={classLevel.placeholder}
                  onCommit={(classLevel) => void updateEntry(entry.id, { pc: { classLevel } })}
                />
              </label>
            </div>
          )}
          {!isLibrary && (
            <label className="field">
              <span className="label">{t('entries.status')}</span>
              <DraftInput
                value={entry.status ?? ''}
                placeholder={t('entries.statusPlaceholder')}
                onCommit={(status) => void updateEntry(entry.id, { status: status.trim() || undefined })}
              />
            </label>
          )}
          {!isLibrary && template?.statusOptions && template.statusOptions.length > 0 && (
            <StatusChoice
              options={template.statusOptions.map((o) => lt(o))}
              status={entry.status}
              onChange={(status) => void updateEntry(entry.id, { status })}
            />
          )}
          <TagEditor tags={entry.tags} onChange={(tags) => void updateEntry(entry.id, { tags })} />
        </div>
      </div>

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

      <Gallery
        campaignId={campaign.id}
        gallery={entry.gallery}
        name={entry.name}
        onChange={(gallery) => void updateEntry(entry.id, { gallery })}
        onMakeMain={(ref) =>
          void updateEntry(entry.id, {
            image: ref,
            gallery: [...entry.gallery.filter((g) => g.path !== ref.path), ...(entry.image ? [entry.image] : [])],
          })
        }
      />

      {!isLibrary && (
        <div className="field">
          <span className="label">{t('entries.gmNote')}</span>
          <LinkTextField
            value={entry.gmNote}
            label={t('entries.gmNote')}
            placeholder={t('entries.gmNotePlaceholder')}
            selfId={entry.id}
            className="editable--note"
            onSave={(gmNote) => void updateEntry(entry.id, { gmNote })}
          />
        </div>
      )}

      {!isLibrary && (
        <section className="stack" aria-labelledby="history-title">
          <h3 id="history-title" className="label">
            {t('entries.history')}
          </h3>
          {entry.history.length === 0 ? (
            <p className="muted small">{t('entries.historyEmpty')}</p>
          ) : (
            <ul className="entry-full__history">
              {entry.history.map((item, index) => {
                const number = sessions.find((x) => x.id === item.sessionId)?.number;
                return (
                  <li key={index}>
                    <LinkText text={item.text} />
                    {item.status && <span className="chip">{item.status}</span>}{' '}
                    <span className="muted small">
                      {number !== undefined ? `${t('sessions.sessionN', { number })} · ` : ''}
                      {relativeTime(item.at, i18n.language)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <footer className="entry-full__footer">
        <span className="muted small">{t('entries.editHint')}</span>
        {!isLibrary && entry.source?.mode !== 'reference' && (
          <button
            type="button"
            className="button button--small"
            onClick={async () => {
              await copyToLibrary(entry.id, campaign.profileId);
              toast(t('entries.copiedToLibrary', { system }));
            }}
          >
            {t('entries.copyToLibrary')}
          </button>
        )}
        {!isLibrary && !entry.archived && (
          <button type="button" className="button button--small" onClick={() => setArchiving(true)}>
            {t('entries.archiveEntry')}
          </button>
        )}
      </footer>

      <ConfirmDialog
        open={archiving}
        title={t('entries.archiveTitle')}
        message={
          usage.length > 0
            ? t('entries.archiveUsed', { name: entry.name, places: usage.join(', ') })
            : t('entries.archiveUnused', { name: entry.name })
        }
        confirmLabel={t('entries.archiveEntry')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setArchiving(false)}
        onConfirm={() => {
          setArchiving(false);
          void archiveEntry(entry.id);
        }}
      />
    </div>
  );
}

/** Stage 5 (R8): quick choices for the status from the template, e.g. a clue "offen" / "gefunden". */
function StatusChoice({
  options,
  status,
  onChange,
}: {
  options: string[];
  status: string | undefined;
  onChange: (status: string | undefined) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="row" role="group" aria-label={t('entries.statusChoice')}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          className="button button--small"
          aria-pressed={status === option}
          onClick={() => onChange(status === option ? undefined : option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
