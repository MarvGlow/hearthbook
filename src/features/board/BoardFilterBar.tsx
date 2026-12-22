import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import { isFiltering, sameFilter } from '../../core/board/board';
import type { BoardFilter } from '../../core/model/types';
import { typeLabel } from '../../core/profiles/registry';
import { ConfirmDialog, PromptDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { EntryPicker } from '../sessions/EntryPicker';
import { addView, deleteView, updateView } from './boardRepo';
import type { PlacedEntry } from './useBoard';

interface Props {
  placed: PlacedEntry[];
  /** Number of nodes the filter leaves. */
  shown: number;
  /** Views can be saved, renamed and deleted; at the table they are only chosen (BN6). */
  editable: boolean;
  onChange: () => void;
}

/** Saved views with one click (BN10) and the filter by type, tag and connected entry (BN1). */
export function BoardFilterBar({ placed, shown, editable, onChange }: Props) {
  const { t, i18n } = useTranslation();
  const { campaign, profile, byId } = useCampaign();
  const filter = useUi((s) => s.boardFilter);
  const setFilter = useUi((s) => s.setBoardFilter);
  const viewId = useUi((s) => s.boardViewId);
  const applyView = useUi((s) => s.applyBoardView);
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'save' | 'rename' | 'delete' | null>(null);

  const views = campaign.board?.views ?? [];
  const view = views.find((v) => v.id === viewId);
  const changed = view !== undefined && !sameFilter(view.filter, filter);
  const filtering = isFiltering(filter);
  const active = filter.types.length + filter.tags.length + (filter.linkedTo ? 1 : 0);
  const order = (profile?.types ?? []).map((tp) => tp.type);
  // What is chosen stays visible, also when the last entry with it left the board.
  const types = [...new Set([...placed.map((p) => p.type), ...filter.types])].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const tags = [...new Set([...placed.flatMap((p) => p.tags), ...filter.tags])].sort((a, b) => a.localeCompare(b));
  const linked = filter.linkedTo ? byId.get(filter.linkedTo) : undefined;
  const onBoard = (entry: KnownEntry) => placed.some((p) => p.id === entry.id);

  if (placed.length === 0 && views.length === 0) return null;

  function change(patch: Partial<BoardFilter>) {
    const next = { ...filter, ...patch };
    if (next.linkedTo === undefined) delete next.linkedTo;
    setFilter(next);
    onChange();
  }
  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

  return (
    <>
      <div
        className="board-filter-host"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !open) return;
          event.preventDefault();
          setOpen(false);
        }}
      >
        <div className="row" role="group" aria-label={t('board.views')}>
          <button
            type="button"
            className="button button--small"
            aria-pressed={!view && !filtering}
            onClick={() => {
              applyView(null);
              onChange();
            }}
          >
            {t('board.all')}
          </button>
          {views.map((v) => (
            <button
              key={v.id}
              type="button"
              className="button button--small"
              aria-pressed={v.id === viewId}
              onClick={() => {
                applyView(v);
                onChange();
              }}
            >
              {v.name}
              {v.id === viewId && changed ? ' *' : ''}
            </button>
          ))}
          <button type="button" className="button button--small board-filter__toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            {t('board.filter')}
            {active > 0 ? ` · ${active}` : ''} <Icon name={open ? 'chevron-down' : 'chevron-right'} />
          </button>
        </div>

        {open && (
          <section className="board-filter panel" aria-label={t('board.filter')}>
            <button type="button" className="button button--small button--ghost board-filter__close" aria-label={t('common.close')} title={t('common.close')} onClick={() => setOpen(false)}>
              <Icon name="close" />
            </button>
            <div className="row" role="group" aria-label={t('board.filterTypes')}>
              <span className="label">{t('board.filterTypes')}</span>
              {types.map((type) => (
                <button key={type} type="button" className="chip chip--toggle" aria-pressed={filter.types.includes(type)} onClick={() => change({ types: toggle(filter.types, type) })}>
                  <Icon name={typeIcon(type)} /> {typeLabel(profile, type, i18n.language)}
                </button>
              ))}
            </div>
            {tags.length > 0 && (
              <div className="row board-filter__tags" role="group" aria-label={t('board.filterTags')}>
                <span className="label">{t('board.filterTags')}</span>
                {tags.map((tag) => (
                  <button key={tag} type="button" className="chip chip--toggle" aria-pressed={filter.tags.includes(tag)} onClick={() => change({ tags: toggle(filter.tags, tag) })}>
                    {tag}
                  </button>
                ))}
              </div>
            )}
            <div className="row">
              <span className="label">{t('board.filterLinked')}</span>
              {linked ? (
                <button
                  type="button"
                  className="chip chip--toggle"
                  aria-pressed
                  aria-label={t('board.filterLinkedRemove', { name: linked.name })}
                  onClick={() => change({ linkedTo: undefined })}
                >
                  {linked.name} <Icon name="close" />
                </button>
              ) : (
                <div className="board-filter__picker">
                  <EntryPicker
                    label={t('board.filterLinked')}
                    placeholder={t('board.filterLinkedPlaceholder')}
                    exclude={[]}
                    accepts={onBoard}
                    onPick={(linkedTo) => change({ linkedTo })}
                  />
                </div>
              )}
            </div>
            {filtering && <p className="muted small" role="status">{t('board.shown', { shown, total: placed.length })}</p>}
            <div className="row">
              {filtering && (
                <button
                  type="button"
                  className="button button--small"
                  onClick={() => {
                    applyView(null);
                    onChange();
                  }}
                >
                  {t('board.filterReset')}
                </button>
              )}
              {editable && view && changed && (
                <button type="button" className="button button--small" onClick={() => void updateView(campaign.id, view.id, { filter })}>
                  {t('board.updateView', { name: view.name })}
                </button>
              )}
              {editable && filtering && (!view || changed) && (
                <button type="button" className="button button--small" onClick={() => setDialog('save')}>
                  {t('board.saveView')}
                </button>
              )}
              {editable && view && (
                <>
                  <button type="button" className="button button--small button--ghost" onClick={() => setDialog('rename')}>
                    {t('board.renameView')}
                  </button>
                  <button type="button" className="button button--small button--ghost" onClick={() => setDialog('delete')}>
                    {t('board.deleteView')}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
      </div>

      <PromptDialog
        open={dialog === 'save' || dialog === 'rename'}
        title={dialog === 'rename' ? t('board.renameView') : t('board.saveView')}
        label={t('board.viewName')}
        initial={dialog === 'rename' ? (view?.name ?? '') : ''}
        confirmLabel={t('common.save')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setDialog(null)}
        onConfirm={async (name) => {
          const renaming = dialog === 'rename';
          setDialog(null);
          if (renaming && view) await updateView(campaign.id, view.id, { name });
          else applyView({ id: await addView(campaign.id, name, filter), name, filter });
        }}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        title={t('board.deleteViewTitle')}
        message={t('board.deleteViewMessage', { name: view?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDialog(null)}
        onConfirm={() => {
          setDialog(null);
          applyView(null);
          onChange();
          if (view) void deleteView(campaign.id, view.id);
        }}
      />
    </>
  );
}
