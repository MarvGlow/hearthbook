import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign } from '../campaign/CampaignContext';
import { entryItemValue } from '../combat/combat';
import { creatureXp, multiplier, partyThresholds, rate2014 } from './encounterDnd2014';
import { FoeRow, PartyFields, ZoneBar } from './EncounterParts';
import { useEncounterParty, usePinnedFoes } from './encounterParty';
import './helpers.css';

/** R5: D&D 2014 — XP thresholds and multiplier for the number of opponents. */
export function EncounterDnd2014({ session, scene }: { session: SessionRecord; scene: Scene }) {
  const { t, i18n } = useTranslation();
  const { profile } = useCampaign();
  const titleId = useId();
  const number = (n: number) => n.toLocaleString(i18n.language);

  const foes = usePinnedFoes(scene)
    .map((f) => ({ ...f, xp: creatureXp(entryItemValue(f.entry, profile, 'xp'), entryItemValue(f.entry, profile, 'cr')) }))
    .filter((f) => f.xp !== undefined || f.entry.type === 'creature');
  const party = useEncounterParty();
  const thresholds = partyThresholds(party.levels);
  const xp = foes.reduce((sum, f) => sum + (f.xp ?? 0) * f.count, 0);
  const foeCount = foes.reduce((sum, f) => sum + (f.xp !== undefined ? f.count : 0), 0);
  const factor = multiplier(foeCount, party.levels.length);
  const adjusted = Math.round(xp * factor);
  const rating = rate2014(adjusted, thresholds);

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
        <strong>{t('encounter2014.adjusted', { xp: number(adjusted) })}</strong>{' '}
        <span className="muted small">{t('encounter2014.multiplier', { xp: number(xp), factor: number(factor), count: foeCount })}</span>
      </p>
      <ZoneBar limits={[thresholds.easy, thresholds.medium, thresholds.hard, thresholds.deadly]} value={adjusted} />
      <p className={`small encounter__rating encounter__rating--${rating === 'deadly' ? 'above' : rating}`}>
        {t(`encounter2014.rating.${rating}`)}
      </p>
      <p className="muted small">
        {t('encounter2014.thresholds', {
          easy: number(thresholds.easy),
          medium: number(thresholds.medium),
          hard: number(thresholds.hard),
          deadly: number(thresholds.deadly),
        })}
      </p>
      <p className="muted small">{t('encounter2014.source')}</p>
    </section>
  );
}
