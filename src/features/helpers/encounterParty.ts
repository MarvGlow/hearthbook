import { useState } from 'react';
import type { Scene } from '../../core/model/types';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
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
