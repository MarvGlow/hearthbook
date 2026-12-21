import './party.css';
import { useTranslation } from 'react-i18next';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign } from '../campaign/CampaignContext';
import { setPartyResource } from '../campaigns/campaignRepo';

/**
 * Stage 5: resources the whole party shares (Wilderfeast: Harmonie), with − / +.
 * Shown at the table next to the party and in player mode. Nothing without profile data.
 */
export function PartyResources() {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile } = useCampaign();
  const defs = profile?.partyResources ?? [];
  if (defs.length === 0) return null;
  return (
    <div className="stack" aria-label={t('party.resources')}>
      {defs.map((def) => {
        const label = lt(def.label);
        const value = campaign.partyResources?.[def.key] ?? def.start ?? def.max;
        const set = (n: number) => void setPartyResource(campaign.id, def.key, n, def.max);
        return (
          <div key={def.key} className="row party-resource" role="group" aria-label={label}>
            <span className="label party-resource__label">{label}</span>
            <button type="button" className="button button--small" aria-label={t('party.less', { label })} disabled={value <= 0} onClick={() => set(value - 1)}>
              −
            </button>
            <span className="party-resource__value" aria-live="polite">
              {value} / {def.max}
            </span>
            <button
              type="button"
              className="button button--small"
              aria-label={t('party.more', { label })}
              disabled={value >= def.max}
              onClick={() => set(value + 1)}
            >
              +
            </button>
          </div>
        );
      })}
    </div>
  );
}
