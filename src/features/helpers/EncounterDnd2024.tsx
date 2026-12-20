import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { entryItemValue } from '../combat/combat';
import { setFoeCount } from '../sessions/sessionRepo';
import { creatureXp, parseLevel, partyBudget, rateEncounter } from './encounterDnd2024';
import './helpers.css';

interface Props {
  session: SessionRecord;
  scene: Scene;
}

/** R4: rates the encounter of a scene from its pinned creatures and the party. */
export function EncounterDnd2024({ session, scene }: Props) {
  const { t, i18n } = useTranslation();
  const { byId, entries, profile } = useCampaign();
  const titleId = useId();
  const number = (n: number) => n.toLocaleString(i18n.language);

  const foes = scene.pinnedEntryIds
    .map((id) => byId.get(id))
    .filter((e): e is KnownEntry => e !== undefined && e.type !== 'player-character')
    .map((entry) => ({
      entry,
      xp: creatureXp(entryItemValue(entry, profile, 'xp'), entryItemValue(entry, profile, 'cr')),
      count: scene.foeCounts?.[entry.id] ?? 1,
    }))
    .filter((f) => f.xp !== undefined || f.entry.type === 'creature');

  const party = entries.filter((e) => e.type === 'player-character' && !e.archived);
  const partyLevels = party.map((pc) => parseLevel(pc.pc?.classLevel));
  const known = partyLevels.filter((l): l is number => l !== undefined);
  const defaultLevel = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : 1;
  const [override, setOverride] = useState<{ count: string; level: string } | null>(null);
  const count = override ? Number.parseInt(override.count, 10) || 0 : party.length || 4;
  const level = override ? Number.parseInt(override.level, 10) || 1 : defaultLevel;
  // Without changes and with every level known, each character counts with its own level.
  const levels = !override && party.length > 0 && known.length === party.length ? known : Array.from({ length: count }, () => level);
  const budget = partyBudget(levels);
  const xp = foes.reduce((sum, f) => sum + (f.xp ?? 0) * f.count, 0);
  const rating = rateEncounter(xp, budget);
  const scale = Math.max(budget.high * 1.2, xp, 1);
  const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;

  return (
    <section className="stack encounter" aria-labelledby={titleId}>
      <h2 id={titleId} className="label">
        {t('encounter.title', { scene: scene.title || t('sessions.untitledScene') })}
      </h2>
      {foes.length === 0 ? (
        <p className="muted small">{t('encounter.noFoes')}</p>
      ) : (
        <ul className="encounter__foes">
          {foes.map(({ entry, xp: each, count: n }) => (
            <li key={entry.id} className="encounter__foe">
              <div className="encounter__stepper" role="group" aria-label={t('encounter.count', { name: entry.name })}>
                <button
                  type="button"
                  className="button button--small"
                  aria-label={t('encounter.less', { name: entry.name })}
                  disabled={n <= 0}
                  onClick={() => void setFoeCount(session.id, scene.id, entry.id, n - 1)}
                >
                  −
                </button>
                <span className="encounter__count" aria-live="polite">
                  {n}×
                </span>
                <button
                  type="button"
                  className="button button--small"
                  aria-label={t('encounter.more', { name: entry.name })}
                  onClick={() => void setFoeCount(session.id, scene.id, entry.id, n + 1)}
                >
                  +
                </button>
              </div>
              <span className="encounter__name">{entry.name}</span>
              <span className="muted small">{each === undefined ? t('encounter.noXp') : t('encounter.each', { xp: number(each) })}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="encounter__party" role="group" aria-label={t('encounter.party')}>
        <label className="encounter__field">
          <span className="small muted">{t('encounter.characters')}</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={12}
            value={override?.count ?? String(levels.length)}
            onChange={(event) => setOverride({ count: event.target.value, level: override?.level ?? String(level) })}
          />
        </label>
        <label className="encounter__field">
          <span className="small muted">{t('encounter.level')}</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={20}
            value={override?.level ?? String(level)}
            onChange={(event) => setOverride({ count: override?.count ?? String(levels.length), level: event.target.value })}
          />
        </label>
      </div>
      {!override && party.length > 0 && (
        <p className="muted small">
          {t('encounter.partyHint')}
          {new Set(levels).size > 1 ? ` (${levels.join(', ')})` : ''}
        </p>
      )}
      <p>
        <strong>{t('encounter.total', { xp: number(xp) })}</strong>
      </p>
      <div className="encounter__bar" aria-hidden="true">
        <span className="encounter__zone encounter__zone--low" style={{ width: pct(budget.low) }} />
        <span className="encounter__zone encounter__zone--moderate" style={{ left: pct(budget.low), width: `calc(${pct(budget.moderate)} - ${pct(budget.low)})` }} />
        <span className="encounter__zone encounter__zone--high" style={{ left: pct(budget.moderate), width: `calc(${pct(budget.high)} - ${pct(budget.moderate)})` }} />
        {xp > 0 && <span className="encounter__marker" style={{ left: pct(xp) }} />}
      </div>
      <p className={`small encounter__rating encounter__rating--${rating}`}>{t(`encounter.rating.${rating}`)}</p>
      <p className="muted small">
        {t('encounter.budget', { low: number(budget.low), moderate: number(budget.moderate), high: number(budget.high) })}
      </p>
      <p className="muted small">{t('encounter.source')}</p>
    </section>
  );
}
