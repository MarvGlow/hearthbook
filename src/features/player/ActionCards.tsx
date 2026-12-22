import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, ProfileIcon } from '../../core/icons/Icon';
import { ruleLinkUrl } from '../../core/profiles/glossary';
import { localize } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useCampaign } from '../campaign/CampaignContext';

/** SP4: standard actions from the profile; tapping one shows its short info and the search links. */
export function ActionCards() {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const cards = profile?.lists.actions ?? [];
  const [openKey, setOpenKey] = useState<string | null>(null);
  if (cards.length === 0 || !profile) return null;
  const open = cards.find((c) => c.key === openKey);

  return (
    <section className="panel stack" aria-labelledby="cards-title">
      <h2 id="cards-title" className="label">
        {t('player.actionCards')}
      </h2>
      <div className="row action-cards" role="group" aria-label={t('player.actionCards')}>
        {cards.map((card) => (
          <button
            key={card.key}
            type="button"
            className="button"
            aria-pressed={openKey === card.key}
            aria-controls={openKey === card.key ? 'action-card-info' : undefined}
            onClick={() => setOpenKey((current) => (current === card.key ? null : card.key))}
          >
            <ProfileIcon name={card.icon} /> {lt(card.label)}
          </button>
        ))}
      </div>
      {open ? (
        <div id="action-card-info" className="action-card" aria-live="polite">
          <p>
            <strong>{lt(open.label)}</strong>
            {open.cost && <span className="chip action-card__cost">{open.cost}</span>}
          </p>
          <p>{lt(open.short)}</p>
          {profile.ruleLinks.length > 0 && (
            <div className="row">
              {profile.ruleLinks.map((link) => (
                <a
                  key={link.urlTemplate}
                  className="button button--small"
                  href={ruleLinkUrl(link, localize(open.label, link.language ?? 'de'))}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {profile.ruleLinks.length > 1 ? t('glossary.searchAt', { label: link.label }) : t('glossary.search')} <Icon name="external" />
                </a>
              ))}
            </div>
          )}
        </div>
      ) : (
        <p className="muted small">{t('player.actionCardsHint')}</p>
      )}
    </section>
  );
}
