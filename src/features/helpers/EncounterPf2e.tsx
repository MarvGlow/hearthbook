import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign } from '../campaign/CampaignContext';
import { entryItemValue } from '../combat/combat';
import { setFoeAdjustment } from '../sessions/sessionRepo';
import { creatureXpPf2e, parseCreatureLevel, partyBudget, ratePf2e, THREATS, type Adjustment } from './encounterPf2e';
import { FoeRow, PartyFields, ZoneBar } from './EncounterParts';
import { useEncounterParty, usePinnedFoes } from './encounterParty';
import './helpers.css';

/** R5: Pathfinder 2e — XP budget by threat; each creature is worth XP by its level against the party level. */
export function EncounterPf2e({ session, scene }: { session: SessionRecord; scene: Scene }) {
  const { t, i18n } = useTranslation();
  const { profile } = useCampaign();
  const titleId = useId();
  const number = (n: number) => n.toLocaleString(i18n.language);

  const party = useEncounterParty();
  const partyLevel = Math.round(party.levels.reduce((a, b) => a + b, 0) / Math.max(1, party.levels.length));
  const foes = usePinnedFoes(scene)
    .map((f) => {
      const level = parseCreatureLevel(entryItemValue(f.entry, profile, 'level'));
      const adjustment: Adjustment = scene.foeAdjustments?.[f.entry.id] ?? 0;
      return { ...f, level, adjustment, xp: level === undefined ? undefined : creatureXpPf2e(level, partyLevel, adjustment) };
    })
    .filter((f) => f.level !== undefined || f.entry.type === 'creature');
  const budget = partyBudget(party.levels.length);
  const xp = foes.reduce((sum, f) => sum + (f.xp ?? 0) * f.count, 0);
  const tooStrong = foes.some((f) => f.level !== undefined && f.xp === undefined && f.count > 0);
  const rating = tooStrong ? 'above' : ratePf2e(xp, budget);

  const info = (f: (typeof foes)[number]) => {
    if (f.level === undefined) return t('encounterPf2e.noLevel');
    const level = f.level + f.adjustment;
    if (f.xp === undefined) return t('encounterPf2e.tooStrong', { level });
    return t('encounterPf2e.each', { level, xp: number(f.xp) });
  };

  return (
    <section className="stack encounter" aria-labelledby={titleId}>
      <h2 id={titleId} className="label">
        {t('encounter.title', { scene: scene.title || t('sessions.untitledScene') })}
      </h2>
      {foes.length === 0 ? (
        <p className="muted small">{t('encounterPf2e.noFoes')}</p>
      ) : (
        <ul className="encounter__foes">
          {foes.map((f) => (
            <FoeRow key={f.entry.id} session={session} scene={scene} entry={f.entry} count={f.count} info={info(f)}>
              <div className="row" role="group" aria-label={t('encounterPf2e.adjustment', { name: f.entry.name })}>
                {([-1, 0, 1] as const).map((a) => (
                  <button
                    key={a}
                    type="button"
                    className="button button--small"
                    aria-pressed={f.adjustment === a}
                    onClick={() => void setFoeAdjustment(session.id, scene.id, f.entry.id, a)}
                  >
                    {t(`encounterPf2e.adjust.${a === -1 ? 'weak' : a === 1 ? 'elite' : 'normal'}`)}
                  </button>
                ))}
              </div>
            </FoeRow>
          ))}
        </ul>
      )}
      <PartyFields state={party} />
      <p>
        <strong>{t('encounter.total', { xp: number(xp) })}</strong>{' '}
        <span className="muted small">{t('encounterPf2e.partyLevel', { level: partyLevel })}</span>
      </p>
      <ZoneBar limits={THREATS.map((threat) => budget[threat])} value={xp} />
      <p className={`small encounter__rating encounter__rating--${rating === 'extreme' ? 'above' : rating}`}>
        {t(`encounterPf2e.rating.${rating}`)}
      </p>
      <p className="muted small">
        {t('encounterPf2e.budget', {
          trivial: number(budget.trivial),
          low: number(budget.low),
          moderate: number(budget.moderate),
          severe: number(budget.severe),
          extreme: number(budget.extreme),
        })}
      </p>
      <p className="muted small">{t('encounterPf2e.source')}</p>
    </section>
  );
}
