import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign } from '../campaign/CampaignContext';
import { entryItemValue } from '../combat/combat';
import { creatureXp, partyBudget, rateEncounter } from './encounterDnd2024';
import { FoeRow, PartyFields, ZoneBar } from './EncounterParts';
import { useEncounterParty, usePinnedFoes } from './encounterParty';
import './helpers.css';

interface Props {
  session: SessionRecord;
  scene: Scene;
}

/** R4: rates the encounter of a scene from its pinned creatures and the party. */
export function EncounterDnd2024({ session, scene }: Props) {
  const { t, i18n } = useTranslation();
  const { profile } = useCampaign();
  const titleId = useId();
  const number = (n: number) => n.toLocaleString(i18n.language);

  const foes = usePinnedFoes(scene)
    .map((f) => ({ ...f, xp: creatureXp(entryItemValue(f.entry, profile, 'xp'), entryItemValue(f.entry, profile, 'cr')) }))
    .filter((f) => f.xp !== undefined || f.entry.type === 'creature');
  const party = useEncounterParty();
  const budget = partyBudget(party.levels);
  const xp = foes.reduce((sum, f) => sum + (f.xp ?? 0) * f.count, 0);
  const rating = rateEncounter(xp, budget);

  return (
    <section className="stack encounter" aria-labelledby={titleId}>
      <h2 id={titleId} className="label">
        {t('encounter.title', { scene: scene.title || t('sessions.untitledScene') })}
      </h2>
      {foes.length === 0 ? (
        <p className="muted small">{t('encounter.noFoes')}</p>
      ) : (
        <ul className="encounter__foes">
          {foes.map(({ entry, xp: each, count }) => (
            <FoeRow
              key={entry.id}
              session={session}
              scene={scene}
              entry={entry}
              count={count}
              info={each === undefined ? t('encounter.noXp') : t('encounter.each', { xp: number(each) })}
            />
          ))}
        </ul>
      )}
      <PartyFields state={party} />
      <p>
        <strong>{t('encounter.total', { xp: number(xp) })}</strong>
      </p>
      <ZoneBar limits={[budget.low, budget.moderate, budget.high]} value={xp} />
      <p className={`small encounter__rating encounter__rating--${rating}`}>{t(`encounter.rating.${rating}`)}</p>
      <p className="muted small">
        {t('encounter.budget', { low: number(budget.low), moderate: number(budget.moderate), high: number(budget.high) })}
      </p>
      <p className="muted small">{t('encounter.source')}</p>
    </section>
  );
}
