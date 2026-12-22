import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { relationsOf } from '../../core/board/board';
import { RELATION_COLORS, type Id, type Relation, type RelationColor } from '../../core/model/types';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { EntryPicker } from '../sessions/EntryPicker';
import { deleteRelation, takeOffBoard, updateRelation } from './boardRepo';
import { useRelationText } from './useBoard';

export interface Corner {
  vertical: 'top' | 'bottom';
  horizontal: 'left' | 'right';
}

/** Small panel on the board, in the corner away from what is selected. */
function Editor({ label, corner, onClose, children }: { label: string; corner: Corner; onClose: () => void; children: ReactNode }) {
  return (
    <section
      className={`pin-editor pin-editor--${corner.vertical} board-editor--${corner.horizontal} panel stack`}
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || (event.target as Element).closest('dialog')) return;
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </section>
  );
}

function CloseButton({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="button button--small button--ghost" aria-label={t('common.close')} title={t('common.close')} onClick={onClose}>
      <Icon name="close" />
    </button>
  );
}

interface NodeEditorProps {
  entry: KnownEntry;
  corner: Corner;
  onOpen: () => void;
  onSelectRelation: (id: Id) => void;
  onConnect: (id: Id) => void;
  onClose: () => void;
}

/** The selected entry: open it, its relations, connect it, take it off the board. */
export function NodeEditor({ entry, corner, onOpen, onSelectRelation, onConnect, onClose }: NodeEditorProps) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const text = useRelationText();
  const [asking, setAsking] = useState(false);
  const relations = relationsOf(campaign.board, entry.id);

  function takeOff() {
    onClose();
    void takeOffBoard(campaign.id, entry.id);
  }

  return (
    <Editor label={t('board.nodeEdit')} corner={corner} onClose={onClose}>
      <div className="pin-editor__head">
        <button type="button" className="button button--small pin-editor__entry" aria-label={t('board.openEntry', { name: entry.name })} onClick={onOpen}>
          @{entry.name}
        </button>
        <button type="button" className="button button--small button--ghost" onClick={() => (relations.length > 0 ? setAsking(true) : takeOff())}>
          {t('board.takeOff')}
        </button>
        <CloseButton onClose={onClose} />
      </div>
      {relations.length > 0 && (
        <ul className="plain-list board-editor__relations">
          {relations.map((relation) => (
            <li key={relation.id}>
              <button type="button" className="link" onClick={() => onSelectRelation(relation.id)}>
                {text(relation)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <EntryPicker label={t('board.connectWith')} placeholder={t('board.connectWithPlaceholder')} exclude={[entry.id]} onPick={onConnect} />
      <ConfirmDialog
        open={asking}
        title={t('board.takeOffTitle')}
        message={t('board.takeOffMessage', { name: entry.name, count: relations.length })}
        confirmLabel={t('board.takeOff')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setAsking(false)}
        onConfirm={takeOff}
      />
    </Editor>
  );
}

/** BN3: label, direction and color of a relation. */
export function RelationEditor({ relation, corner, onClose }: { relation: Relation; corner: Corner; onClose: () => void }) {
  const { t } = useTranslation();
  const { campaign, byId } = useCampaign();
  const listId = useId();
  const nameOf = (id: Id) => byId.get(id)?.name ?? t('common.unknown');
  const save = (patch: Partial<Relation>) => void updateRelation(campaign.id, relation.id, patch);
  // Labels used before are offered again, so the same relation is always called the same.
  const labels = [...new Set((campaign.board?.relations ?? []).map((r) => r.label).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  return (
    <Editor label={t('board.relationEdit')} corner={corner} onClose={onClose}>
      <div className="pin-editor__head">
        <strong className="pin-editor__entry">
          {nameOf(relation.from)} {relation.directed ? '→' : '–'} {nameOf(relation.to)}
        </strong>
        <CloseButton onClose={onClose} />
      </div>
      <label className="field">
        <span className="label">{t('board.relationLabel')}</span>
        <DraftInput
          value={relation.label}
          placeholder={t('board.relationLabelPlaceholder')}
          list={listId}
          autoFocus={relation.label === ''}
          onCommit={(label) => save({ label: label.trim() })}
        />
        <datalist id={listId}>
          {labels.map((label) => (
            <option key={label} value={label} />
          ))}
        </datalist>
      </label>
      <div className="row" role="group" aria-label={t('board.color')}>
        {([undefined, ...RELATION_COLORS] as (RelationColor | undefined)[]).map((color) => {
          const name = t(`board.colors.${color ?? 'none'}`);
          return (
            <button
              key={name}
              type="button"
              className={`board-swatch board-color--${color ?? 'none'}`}
              aria-label={name}
              title={name}
              aria-pressed={relation.color === color}
              onClick={() => save({ color })}
            />
          );
        })}
      </div>
      <div className="row">
        <label className="choice">
          <input type="checkbox" checked={relation.directed} onChange={(event) => save({ directed: event.target.checked })} />
          <span>{t('board.directed')}</span>
        </label>
        {relation.directed && (
          <button type="button" className="button button--small" onClick={() => save({ from: relation.to, to: relation.from })}>
            {t('board.reverse')}
          </button>
        )}
        <button
          type="button"
          className="button button--small button--ghost"
          onClick={() => {
            onClose();
            void deleteRelation(campaign.id, relation.id);
          }}
        >
          {t('board.deleteRelation')}
        </button>
      </div>
    </Editor>
  );
}
