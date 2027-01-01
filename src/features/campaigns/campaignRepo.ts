import { db } from '../../core/db/database';
import type { CampaignRecord } from '../../core/db/types';
import { newId, nowIso } from '../../core/model/ids';
import type { Campaign, CampaignRole, Id } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { saving } from '../../core/ui/saveStatus';

export function toCampaignRecord(campaign: Campaign): CampaignRecord {
  const { entryIds: _entries, sessionIds: _sessions, archived, ...rest } = campaign;
  return { ...rest, archived: archived ? 1 : 0 };
}

export function fromCampaignRecord(record: CampaignRecord, entryIds: Id[] = [], sessionIds: Id[] = []): Campaign {
  return { ...record, archived: record.archived === 1, entryIds, sessionIds };
}

export interface NewCampaignInput {
  name: string;
  profileId: string;
  role: CampaignRole;
  accent?: string;
  folderName?: string;
}

export async function createCampaign(input: NewCampaignInput): Promise<CampaignRecord> {
  const now = nowIso();
  const record: CampaignRecord = {
    id: newId(),
    name: input.name.trim(),
    profileId: input.profileId,
    role: input.role,
    accent: input.accent ?? getProfile(input.profileId)?.presets.accent ?? '#e3a94f',
    folderName: input.folderName,
    createdAt: now,
    updatedAt: now,
    archived: 0,
    openThreads: [],
    settings: { libraryIds: [] },
  };
  await saving(() => db.campaigns.add(record));
  return record;
}

export function updateCampaign(id: Id, patch: Partial<Omit<CampaignRecord, 'id' | 'createdAt'>>): Promise<void> {
  return saving(async () => {
    await db.campaigns.update(id, { ...patch, updatedAt: nowIso() });
  });
}

export async function markOpened(id: Id): Promise<void> {
  // Opening is not an edit: no save hint, updatedAt stays.
  await db.campaigns.update(id, { lastOpenedAt: nowIso() });
}

export async function markBackedUp(id: Id): Promise<void> {
  await db.campaigns.update(id, { lastBackupAt: nowIso() });
}

/** S3: deletes a campaign with all its entries, sessions, media and folder access. */
export async function deleteCampaign(id: Id): Promise<void> {
  await saving(() =>
    db.transaction('rw', [db.campaigns, db.entries, db.sessions, db.media, db.handles], async () => {
      await db.entries.where('campaignId').equals(id).delete();
      await db.sessions.where('campaignId').equals(id).delete();
      await db.media.where('campaignId').equals(id).delete();
      await db.handles.delete(id);
      await db.campaigns.delete(id);
    }),
  );
}

export const BACKUP_WARNING_DAYS = 7;

/** G10/S5: a campaign needs a backup if it changed and has never been saved or not for 7 days. */
export function backupOverdue(campaign: Pick<CampaignRecord, 'lastBackupAt' | 'createdAt' | 'updatedAt'>, now = new Date()): boolean {
  const reference = campaign.lastBackupAt ?? campaign.createdAt;
  if (campaign.lastBackupAt && campaign.updatedAt <= campaign.lastBackupAt) return false;
  const days = (now.getTime() - new Date(reference).getTime()) / 86_400_000;
  return days > BACKUP_WARNING_DAYS;
}

/** The maximum of a party resource in this campaign; a higher value than that comes down with it. */
export async function setPartyResourceMax(id: Id, key: string, max: number): Promise<void> {
  const record = await db.campaigns.get(id);
  if (!record) return;
  const next = Math.max(1, Math.round(max));
  const value = record.partyResources?.[key];
  await updateCampaign(id, {
    partyResourceMax: { ...record.partyResourceMax, [key]: next },
    ...(value !== undefined && value > next ? { partyResources: { ...record.partyResources, [key]: next } } : {}),
  });
}

/** Stage 5: sets a party resource (e.g. Harmonie) between 0 and its maximum. */
export async function setPartyResource(id: Id, key: string, value: number, max: number): Promise<void> {
  const record = await db.campaigns.get(id);
  if (!record) return;
  const next = Math.max(0, Math.min(max, Math.round(value)));
  await updateCampaign(id, { partyResources: { ...record.partyResources, [key]: next } });
}
