import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign } from '../campaign/CampaignContext';
import { loadTurn, saveTurn } from './playerRepo';
import { endTurn, knownUsed, toggleSlot, turnSlots } from './turn';

/** SP3: markers for the own turn from the profile; "Zug beenden" makes them all free again. */
export function ActionTracker() {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const slots = turnSlots(profile);
  const [used, setUsed] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadTurn(campaign.id).then((stored) => {
      if (!cancelled) setUsed(stored);
    });
    return () => {
      cancelled = true;
    };
  }, [campaign.id]);

  if (slots.length === 0) return null;
  const current = knownUsed(used ?? [], slots);
  const update = (next: string[]) => {
    setUsed(next);
    void saveTurn(campaign.id, next);
  };

  return (
    <section className="panel stack" aria-labelledby="turn-title">
      <div className="player__section-head">
        <h2 id="turn-title" className="label">
          {t('player.turn')}
        </h2>
        <button
          type="button"
          className="button button--outline"
          onClick={() => update(endTurn())}
          disabled={current.length === 0}
        >
          {t('player.endTurn')}
        </button>
      </div>
      <div className="turn" role="group" aria-label={t('player.turn')}>
        {slots.map((slot) => {
          const isUsed = current.includes(slot.id);
          const label = lt(slot.label);
          const numbered = slot.count > 1 ? `${label} ${slot.index + 1}` : label;
          return (
            <button
              key={slot.id}
              type="button"
              className={`turn__slot${isUsed ? ' turn__slot--used' : ''}`}
              aria-pressed={isUsed}
              onClick={() => update(toggleSlot(current, slot.id))}
            >
              <span className="turn__label">{numbered}</span>
              <span className="turn__state small">{isUsed ? t('player.used') : t('player.free')}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
