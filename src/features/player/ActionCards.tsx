import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon, ProfileIcon } from '../../core/icons/Icon';
import { ruleLinkUrl } from '../../core/profiles/glossary';
import { localize } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import type { ActionCardDef } from '../../core/profiles/types';
import { toast } from '../../core/ui/toast';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { GlossaryText } from '../glossary/GlossaryText';
import { applyCardToCharacter, repairable } from './playerRepo';
import { playCard } from './turn';
import type { Turn } from './useTurn';

/**
 * SP4: standard actions from the profile; tapping one shows its short info and the search links.
 * "Einsetzen" ticks off what the card costs and notes what it brings.
 */
export function ActionCards({ character, turn }: { character: KnownEntry; turn: Turn }) {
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
          <p>
            <GlossaryText text={lt(open.short)} rules />
          </p>
          <UseCard card={open} character={character} turn={turn} />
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

function UseCard({ card, character, turn }: { card: ActionCardDef; character: KnownEntry; turn: Turn }) {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { profile } = useCampaign();
  const use = card.use;
  if (!use) return null;
  const next = playCard(turn.state, turn.slots, use);
  // One button per damaged tool: which one is repaired is up to the player.
  const targets = use.restore ? repairable(character, profile, use.restore.block) : [undefined];
  const name = lt(card.label);
  if (targets.length === 0) return <p className="muted small">{t('player.nothingToRestore')}</p>;
  return (
    <>
      <div className="row">
        {targets.map((target) => (
          <button
            key={target?.key ?? 'use'}
            type="button"
            className="button button--primary"
            disabled={!next}
            onClick={() => {
              if (!next) return;
              turn.update(next);
              void applyCardToCharacter(character, profile, use, target?.key);
              toast(t('player.cardUsed', { name }));
            }}
          >
            <Icon name="check" /> {target?.label ? t('player.useCardOn', { name: target.label }) : t('player.useCard')}
          </button>
        ))}
      </div>
      {!next && <p className="muted small">{t('player.cardUnavailable')}</p>}
    </>
  );
}
