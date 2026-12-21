import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { setFoeCount } from '../sessions/sessionRepo';
import { parseLevel } from './encounterDnd2024';

/** Pinned entries of a scene that can be opponents, with how many of each the encounter has. */
export function usePinnedFoes(scene: Scene): { entry: KnownEntry; count: number }[] {
  const { byId } = useCampaign();
  return scene.pinnedEntryIds
    .map((id) => byId.get(id))
    .filter((e): e is KnownEntry => e !== undefined && e.type !== 'player-character')
    .map((entry) => ({ entry, count: scene.foeCounts?.[entry.id] ?? 1 }));
}

/**
 * The party for an encounter: from the player characters (level from "Klasse & Stufe"),
 * or as typed in by hand. `levels` has one level per character.
 */
export function useEncounterParty() {
  const { entries } = useCampaign();
  const party = entries.filter((e) => e.type === 'player-character' && !e.archived);
  const partyLevels = party.map((pc) => parseLevel(pc.pc?.classLevel));
  const known = partyLevels.filter((l): l is number => l !== undefined);
  const defaultLevel = known.length ? Math.round(known.reduce((a, b) => a + b, 0) / known.length) : 1;
  const [override, setOverride] = useState<{ count: string; level: string } | null>(null);
  const count = override ? Number.parseInt(override.count, 10) || 0 : party.length || 4;
  const level = override ? Number.parseInt(override.level, 10) || 1 : defaultLevel;
  // Without changes and with every level known, each character counts with its own level.
  const levels = !override && party.length > 0 && known.length === party.length ? known : Array.from({ length: count }, () => level);
  return { party, levels, level, override, setOverride };
}

export function PartyFields({ state }: { state: ReturnType<typeof useEncounterParty> }) {
  const { t } = useTranslation();
  const { party, levels, level, override, setOverride } = state;
  return (
    <>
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
    </>
  );
}

/** One opponent with − / + for how many of it the encounter has, and what it is worth. */
export function FoeRow({
  session,
  scene,
  entry,
  count,
  info,
  children,
}: {
  session: SessionRecord;
  scene: Scene;
  entry: KnownEntry;
  count: number;
  info: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <li className="encounter__foe">
      <div className="encounter__stepper" role="group" aria-label={t('encounter.count', { name: entry.name })}>
        <button
          type="button"
          className="button button--small"
          aria-label={t('encounter.less', { name: entry.name })}
          disabled={count <= 0}
          onClick={() => void setFoeCount(session.id, scene.id, entry.id, count - 1)}
        >
          −
        </button>
        <span className="encounter__count" aria-live="polite">
          {count}×
        </span>
        <button
          type="button"
          className="button button--small"
          aria-label={t('encounter.more', { name: entry.name })}
          onClick={() => void setFoeCount(session.id, scene.id, entry.id, count + 1)}
        >
          +
        </button>
      </div>
      <span className="encounter__name">{entry.name}</span>
      <span className="muted small">{info}</span>
      {children}
    </li>
  );
}

/**
 * Bar with coloured zones (ascending limits) and a marker for the encounter.
 * Zones are coloured from calm to dangerous in order.
 */
export function ZoneBar({ limits, value }: { limits: number[]; value: number }) {
  const top = limits[limits.length - 1] ?? 1;
  const scale = Math.max(top * 1.2, value, 1);
  const pct = (n: number) => Math.min(100, (n / scale) * 100);
  const tones = ['low', 'moderate', 'high'];
  return (
    <div className="encounter__bar" aria-hidden="true">
      {limits.map((limit, index) => {
        const from = index === 0 ? 0 : (limits[index - 1] ?? 0);
        const tone = tones[Math.min(tones.length - 1, Math.floor((index * tones.length) / limits.length))];
        return (
          <span
            key={index}
            className={`encounter__zone encounter__zone--${tone}`}
            style={{ left: `${pct(from)}%`, width: `${pct(limit) - pct(from)}%`, opacity: 0.55 + (0.45 * (index + 1)) / limits.length }}
          />
        );
      })}
      {value > 0 && <span className="encounter__marker" style={{ left: `${pct(value)}%` }} />}
    </div>
  );
}
