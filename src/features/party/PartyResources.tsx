import './party.css';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { PartyResourceDef } from '../../core/profiles/types';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign } from '../campaign/CampaignContext';
import { setPartyResource, setPartyResourceMax } from '../campaigns/campaignRepo';

/**
 * Stage 5: resources the whole party shares (Wilderfeast: Harmonie), with − / +, what changes them and
 * a reminder at 0. Shown at the table next to the party and in player mode. Nothing without profile data.
 */
export function PartyResources() {
  const { t } = useTranslation();
  const { profile } = useCampaign();
  const defs = profile?.partyResources ?? [];
  if (defs.length === 0) return null;
  return (
    <div className="stack" aria-label={t('party.resources')}>
      {defs.map((def) => (
        <PartyResource key={def.key} def={def} />
      ))}
    </div>
  );
}

function PartyResource({ def }: { def: PartyResourceDef }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign } = useCampaign();
  const [open, setOpen] = useState(false);
  const label = lt(def.label);
  const max = (def.maxEditable ? campaign.partyResourceMax?.[def.key] : undefined) ?? def.max;
  const value = Math.min(max, campaign.partyResources?.[def.key] ?? def.start ?? max);
  const set = (n: number) => void setPartyResource(campaign.id, def.key, n, max);
  const setMax = (n: number) => void setPartyResourceMax(campaign.id, def.key, n);
  const hasInfo = !!def.short || def.maxEditable;

  return (
    <div className="party-resource" role="group" aria-label={label}>
      <div className="party-resource__row">
        {hasInfo ? (
          <button type="button" className="party-resource__label label" aria-expanded={open} onClick={() => setOpen(!open)}>
            {label} <Icon name="info" />
          </button>
        ) : (
          <span className="label party-resource__label">{label}</span>
        )}
        <button type="button" className="button button--small" aria-label={t('party.less', { label })} disabled={value <= 0} onClick={() => set(value - 1)}>
          −
        </button>
        <span className="party-resource__value" aria-live="polite">
          {value} / {max}
        </span>
        <button type="button" className="button button--small" aria-label={t('party.more', { label })} disabled={value >= max} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
      {value === 0 && def.atZero && <p className="party-resource__zero small">{lt(def.atZero)}</p>}
      {open && (
        <div className="party-resource__info small">
          {def.short && <p>{lt(def.short)}</p>}
          {def.maxEditable && (
            <div className="party-resource__row" role="group" aria-label={t('party.max', { label })}>
              <span className="party-resource__label">{t('party.max', { label })}</span>
              <button type="button" className="button button--small" aria-label={t('party.maxLess', { label })} disabled={max <= 1} onClick={() => setMax(max - 1)}>
                −
              </button>
              <span className="party-resource__value">{max}</span>
              <button type="button" className="button button--small" aria-label={t('party.maxMore', { label })} onClick={() => setMax(max + 1)}>
                +
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
