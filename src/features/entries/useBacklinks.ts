import { useMemo } from 'react';
import type { Id } from '../../core/model/types';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { linkIdsOf } from './entryRepo';

/** V4 "Erwähnt in": entries of the campaign that link to `id`. Scenes and live notes follow in stage 2. */
export function useBacklinks(id: Id): KnownEntry[] {
  const { entries } = useCampaign();
  return useMemo(
    () => entries.filter((e) => e.id !== id && linkIdsOf(e).includes(id)).sort((a, b) => a.name.localeCompare(b.name)),
    [entries, id],
  );
}

/** V4 "Verknüpft mit": entries this entry links to, in order of appearance. */
export function useOutgoingLinks(entry: KnownEntry | undefined): KnownEntry[] {
  const { byId } = useCampaign();
  return useMemo(() => {
    if (!entry) return [];
    return linkIdsOf(entry)
      .map((id) => byId.get(id))
      .filter((e): e is KnownEntry => e !== undefined);
  }, [entry, byId]);
}
