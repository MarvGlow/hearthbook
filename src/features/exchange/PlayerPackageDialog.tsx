import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { playerImageLayers } from '../../core/maps/maps';
import type { Id } from '../../core/model/types';
import { typeLabel } from '../../core/profiles/registry';
import { Dialog } from '../../core/ui/Dialog';
import { toast } from '../../core/ui/toast';
import { useRelationText } from '../board/useBoard';
import { useCampaign } from '../campaign/CampaignContext';
import { exportPlayerPackage } from '../transfer/actions';
import './exchange.css';

interface Props {
  open: boolean;
  onClose: () => void;
}

/** X5: the game master actively picks what goes into a player package (pregens, handouts, chosen entries). */
export function PlayerPackageDialog({ open, onClose }: Props) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={t('playerPackage.title')} wide>
      <PlayerPackageForm onClose={onClose} />
    </Dialog>
  );
}

function PlayerPackageForm({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { campaign, profile, entries } = useCampaign();
  const [chosen, setChosen] = useState<Set<Id>>(new Set());
  const [chosenMaps, setChosenMaps] = useState<Set<Id>>(new Set());
  const [wantsBoard, setWantsBoard] = useState(false);
  const relationText = useRelationText();
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);

  const groups = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase();
    const visible = entries
      .filter((e) => !e.archived && (!query || e.name.toLocaleLowerCase().includes(query)))
      .sort((a, b) => a.name.localeCompare(b.name, i18n.language));
    const order = (profile?.types ?? []).map((tp) => tp.type);
    const byType = new Map<string, typeof visible>();
    for (const e of visible) byType.set(e.type, [...(byType.get(e.type) ?? []), e]);
    return [...byType.entries()].sort(
      ([a], [b]) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999) || a.localeCompare(b),
    );
  }, [entries, filter, profile, i18n.language]);

  const toggle = (ids: Id[], on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const maps = campaign.maps ?? [];
  const board = campaign.board;
  const boardNodes = board?.nodes.filter((n) => chosen.has(n.entryId)) ?? [];
  const boardRelations = board?.relations.filter((r) => chosen.has(r.from) && chosen.has(r.to)) ?? [];
  const withBoard = wantsBoard && boardNodes.length > 0;
  const total = chosen.size + chosenMaps.size + (withBoard ? 1 : 0);

  async function submit() {
    if (total === 0 || busy) return;
    setBusy(true);
    try {
      const missing = await exportPlayerPackage(campaign.id, [...chosen], [...chosenMaps], withBoard);
      toast(
        missing.length
          ? t('playerPackage.doneMissing', { count: total, paths: missing.join(', ') })
          : t('playerPackage.done', { count: total }),
      );
      onClose();
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className="muted">{t('playerPackage.hint')}</p>
      <label className="field">
        <span className="label">{t('playerPackage.filter')}</span>
        <input className="input" type="search" value={filter} onChange={(event) => setFilter(event.target.value)} />
      </label>
      <div className="package-pick">
        {groups.length === 0 && <p className="muted">{t('playerPackage.empty')}</p>}
        {groups.map(([type, list]) => {
          const ids = list.map((e) => e.id);
          const all = ids.every((id) => chosen.has(id));
          const label = typeLabel(profile, type, i18n.language);
          return (
            <fieldset key={type} className="package-pick__group">
              <legend className="label">{label}</legend>
              <label className="choice package-pick__all">
                <input type="checkbox" checked={all} onChange={(event) => toggle(ids, event.target.checked)} />
                <span>{t('playerPackage.all', { type: label })}</span>
              </label>
              {list.map((e) => (
                <label key={e.id} className="choice">
                  <input type="checkbox" checked={chosen.has(e.id)} onChange={(event) => toggle([e.id], event.target.checked)} />
                  <span>{e.name}</span>
                </label>
              ))}
            </fieldset>
          );
        })}
        {maps.length > 0 && (
          <fieldset className="package-pick__group">
            <legend className="label">{t('playerPackage.maps')}</legend>
            {maps.map((map) => {
              const usable = playerImageLayers(map).length > 0;
              return (
                <label key={map.id} className="choice">
                  <input
                    type="checkbox"
                    disabled={!usable}
                    checked={chosenMaps.has(map.id)}
                    onChange={(event) => {
                      const next = new Set(chosenMaps);
                      if (event.target.checked) next.add(map.id);
                      else next.delete(map.id);
                      setChosenMaps(next);
                    }}
                  />
                  <span>
                    {map.name}
                    {!usable && <span className="muted small"> · {t('playerPackage.mapNoLayer')}</span>}
                  </span>
                </label>
              );
            })}
            <p className="muted small">{t('playerPackage.mapsHint')}</p>
          </fieldset>
        )}
        {board && board.nodes.length > 0 && (
          <fieldset className="package-pick__group">
            <legend className="label">{t('playerPackage.board')}</legend>
            <label className="choice">
              <input type="checkbox" disabled={boardNodes.length === 0} checked={withBoard} onChange={(event) => setWantsBoard(event.target.checked)} />
              <span>
                {t('playerPackage.boardInclude')}
                {boardNodes.length === 0 && <span className="muted small"> · {t('playerPackage.boardNone')}</span>}
              </span>
            </label>
            {withBoard && (
              <div className="package-pick__all small">
                <p className="muted">{boardRelations.length > 0 ? t('playerPackage.boardHint') : t('playerPackage.boardNoRelations')}</p>
                <ul>
                  {boardRelations.map((relation) => (
                    <li key={relation.id}>{relationText(relation)}</li>
                  ))}
                </ul>
              </div>
            )}
          </fieldset>
        )}
      </div>
      <div className="dialog__actions">
        <span className="muted small package-pick__count">{t('playerPackage.chosen', { count: total })}</span>
        <button type="button" className="button" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="button button--primary" disabled={total === 0 || busy}>
          {t('playerPackage.export')}
        </button>
      </div>
    </form>
  );
}
