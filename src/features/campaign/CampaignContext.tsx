import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { db } from '../../core/db/database';
import type { CampaignRecord, EntryRecord, LibraryRecord, SessionRecord } from '../../core/db/types';
import type { Entry, Id } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import { effectiveEntry, fromRecord } from '../entries/entryRepo';
import { libraryIdFor } from '../library/libraryRepo';

export interface KnownEntry extends Entry {
  /** Where the entry lives: the campaign or the library of its system. */
  container: 'campaign' | 'library';
}

export interface CampaignData {
  campaign: CampaignRecord;
  profile: SystemProfile | undefined;
  libraryId: Id;
  /** Entries of the campaign (archived included), library references merged with their library entry. */
  entries: KnownEntry[];
  libraryEntries: KnownEntry[];
  /** Campaign and library entries by id. */
  byId: Map<Id, KnownEntry>;
  /** Sessions of the campaign, by number. */
  sessions: SessionRecord[];
  /** The library of the system, if it exists yet (its random tables, ZG1). */
  library: LibraryRecord | undefined;
}

const CampaignContext = createContext<CampaignData | null>(null);

export function buildCampaignData(
  campaign: CampaignRecord,
  campaignRecords: EntryRecord[],
  libraryRecords: EntryRecord[],
  sessions: SessionRecord[] = [],
  library?: LibraryRecord,
): CampaignData {
  const libraryById = new Map(libraryRecords.map((r) => [r.id, r]));
  const entries: KnownEntry[] = campaignRecords.map((r) => ({
    ...effectiveEntry(r, r.source ? libraryById.get(r.source.entryId) : undefined),
    container: 'campaign',
  }));
  const libraryEntries: KnownEntry[] = libraryRecords.map((r) => ({ ...fromRecord(r), container: 'library' }));
  const byId = new Map<Id, KnownEntry>();
  for (const e of libraryEntries) byId.set(e.id, e);
  for (const e of entries) byId.set(e.id, e);
  return {
    campaign,
    profile: getProfile(campaign.profileId),
    libraryId: libraryIdFor(campaign.profileId),
    entries,
    libraryEntries,
    byId,
    sessions: [...sessions].sort((a, b) => a.number - b.number),
    library,
  };
}

/** Loads the open campaign and keeps it live: every database change re-renders. */
export function CampaignProvider({ campaignId, children, fallback }: { campaignId: Id; children: ReactNode; fallback?: ReactNode }) {
  const campaign = useLiveQuery(() => db.campaigns.get(campaignId), [campaignId]);
  const libraryId = campaign ? libraryIdFor(campaign.profileId) : undefined;
  const records = useLiveQuery(() => db.entries.where('campaignId').equals(campaignId).toArray(), [campaignId]);
  const libraryRecords = useLiveQuery(
    async (): Promise<EntryRecord[]> => (libraryId ? db.entries.where('campaignId').equals(libraryId).toArray() : []),
    [libraryId],
  );
  const sessions = useLiveQuery(() => db.sessions.where('campaignId').equals(campaignId).toArray(), [campaignId]);
  // An empty list instead of undefined tells "no library yet" from "still loading".
  const libraries = useLiveQuery(async () => (libraryId ? db.libraries.where('id').equals(libraryId).toArray() : []), [libraryId]);
  const data = useMemo(
    () =>
      campaign && records && libraryRecords && sessions && libraries
        ? buildCampaignData(campaign, records, libraryRecords, sessions, libraries[0])
        : null,
    [campaign, records, libraryRecords, sessions, libraries],
  );
  if (!data) return <>{fallback ?? null}</>;
  return <CampaignContext.Provider value={data}>{children}</CampaignContext.Provider>;
}

export function useCampaign(): CampaignData {
  const data = useContext(CampaignContext);
  if (!data) throw new Error('useCampaign outside of CampaignProvider');
  return data;
}

export function useOptionalCampaign(): CampaignData | null {
  return useContext(CampaignContext);
}
