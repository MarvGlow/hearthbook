import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign } from '../campaign/CampaignContext';
import { endTurn, knownUsed, toggleSlot } from './turn';
import type { Turn } from './useTurn';

/** SP3: markers for the own turn from the profile; "Zug beenden" makes them all free again. */
export function ActionTracker({ turn }: { turn: Turn }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const { state, slots, update } = turn;
  if (slots.length === 0) return null;
  const used = knownUsed(state.used, slots);
  const labels = new Map((profile?.actionEconomy ?? []).map((x) => [x.key, lt(x.label)]));
  const earned = Object.entries(state.next);
  const untouched = used.length === 0 && earned.length === 0 && Object.keys(state.extra).length === 0;

  return (
    <section className="panel stack" aria-labelledby="turn-title">
      <div className="player__section-head">
        <h2 id="turn-title" className="label">
          {t('player.turn')}
        </h2>
        <button type="button" className="button button--outline" onClick={() => update(endTurn(state))} disabled={untouched}>
          {t('player.endTurn')}
        </button>
      </div>
      <div className="turn" role="group" aria-label={t('player.turn')}>
        {slots.map((slot) => {
          const isUsed = used.includes(slot.id);
          const label = lt(slot.label);
          const numbered = slot.count > 1 ? `${label} ${slot.index + 1}` : label;
          return (
            <button
              key={slot.id}
              type="button"
              className={`turn__slot${isUsed ? ' turn__slot--used' : ''}${slot.extra ? ' turn__slot--extra' : ''}`}
              aria-pressed={isUsed}
              onClick={() => update({ ...state, used: toggleSlot(used, slot.id) })}
            >
              <span className="turn__label">{numbered}</span>
              <span className="turn__state small">{isUsed ? t('player.used') : slot.extra ? t('player.extraSlot') : t('player.free')}</span>
            </button>
          );
        })}
      </div>
      {earned.map(([key, count]) => {
        const text = t('player.nextTurn', { count, label: labels.get(key) ?? key });
        return (
          <p key={key} className="turn__next">
            <Icon name="hourglass" /> <span className="player__grow">{text}</span>
            <button
              type="button"
              className="button button--small button--ghost"
              aria-label={t('player.nextTurnCancel', { text })}
              title={t('common.undo')}
              onClick={() => update({ ...state, next: Object.fromEntries(earned.filter(([k]) => k !== key)) })}
            >
              <Icon name="close" />
            </button>
          </p>
        );
      })}
    </section>
  );
}
