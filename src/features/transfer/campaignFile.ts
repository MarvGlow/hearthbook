import { db } from '../../core/db/database';
import type { EntryRecord } from '../../core/db/types';
import { FILE_FORMAT_VERSION, FILE_FORMATS } from '../../core/db/format';
import { remapLinks, toRichText } from '../../core/links/richText';
import { newId, nowIso } from '../../core/model/ids';
import type { Campaign, Entry, Id, MediaRef } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { saving } from '../../core/ui/saveStatus';
import { fromCampaignRecord, toCampaignRecord } from '../campaigns/campaignRepo';
import { fromRecord, toRecord } from '../entries/entryRepo';
import { ensureLibrary } from '../library/libraryRepo';

export const APP_LABEL = 'Hearthbook 0.1';

/** Library entries that a campaign references, carried along so the campaign is complete on another device. */
export interface CarriedLibraryEntry extends Entry {
  libraryId: Id;
}

export interface CampaignFile {
  format: typeof FILE_FORMATS.campaign;
  formatVersion: number;
  app: string;
  profile: { id: string; version: string };
  campaign: Campaign;
  entries: Entry[];
  sessions: unknown[];
  libraryEntries: CarriedLibraryEntry[];
  media: MediaRef[];
}

export function usedMedia(entries: Entry[]): MediaRef[] {
  const byPath = new Map<string, MediaRef>();
  for (const entry of entries) {
    for (const ref of [entry.image, ...entry.gallery]) if (ref && !byPath.has(ref.path)) byPath.set(ref.path, ref);
  }
  return [...byPath.values()];
}

/** X1: the campaign as one JSON file (data only, no media). */
export async function buildCampaignFile(campaignId: Id): Promise<CampaignFile> {
  const record = await db.campaigns.get(campaignId);
  if (!record) throw new Error(`Campaign ${campaignId} not found`);
  const entryRecords = await db.entries.where('campaignId').equals(campaignId).toArray();
  entryRecords.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name));
  const entries = entryRecords.map(fromRecord);
  const referenced = entries.flatMap((e) => (e.source?.mode === 'reference' ? [e.source.entryId] : []));
  const libraryRecords = (await db.entries.bulkGet(referenced)).filter((r): r is EntryRecord => r !== undefined);
  const libraryEntries = libraryRecords.map((r) => ({ ...fromRecord(r), libraryId: r.campaignId }));
  const profile = getProfile(record.profileId);
  return {
    format: FILE_FORMATS.campaign,
    formatVersion: FILE_FORMAT_VERSION,
    app: APP_LABEL,
    profile: { id: record.profileId, version: profile?.version ?? '0' },
    campaign: fromCampaignRecord(record, entries.map((e) => e.id), []),
    entries,
    sessions: [],
    libraryEntries,
    media: usedMedia([...entries, ...libraryEntries]),
  };
}

export function serialize(file: unknown): string {
  return JSON.stringify(file, null, 2);
}

export type FileProblem =
  | { code: 'invalidJson' }
  | { code: 'wrongFormat'; expected: string; found?: string }
  | { code: 'newerVersion'; version: number }
  | { code: 'olderVersion'; version: number }
  | { code: 'missingProfile'; profileId: string };

export type ParseResult<T> = { ok: true; file: T } | { ok: false; problem: FileProblem };

/**
 * X7: checks format, format version and profile before anything is imported.
 * Older versions are refused until upgrading is built (stage 5, D9).
 */
export function checkFile<T>(text: string, expected: string): ParseResult<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, problem: { code: 'invalidJson' } };
  }
  const value = raw as { format?: unknown; formatVersion?: unknown; profile?: { id?: unknown } };
  if (!value || typeof value !== 'object' || value.format !== expected) {
    return {
      ok: false,
      problem: { code: 'wrongFormat', expected, found: typeof value?.format === 'string' ? value.format : undefined },
    };
  }
  const version = typeof value.formatVersion === 'number' ? value.formatVersion : NaN;
  if (!(version <= FILE_FORMAT_VERSION)) return { ok: false, problem: { code: 'newerVersion', version } };
  if (version < FILE_FORMAT_VERSION) return { ok: false, problem: { code: 'olderVersion', version } };
  const profileId = typeof value.profile?.id === 'string' ? value.profile.id : '';
  if (!getProfile(profileId)) return { ok: false, problem: { code: 'missingProfile', profileId } };
  return { ok: true, file: raw as T };
}

export const parseCampaignFile = (text: string) => checkFile<CampaignFile>(text, FILE_FORMATS.campaign);

function normalizeEntry(entry: Entry): Entry {
  // Tolerate hand-edited files: missing lists and texts become empty.
  const body = entry.body?.text !== undefined ? toRichText(entry.body.text) : toRichText('');
  return {
    ...entry,
    tags: entry.tags ?? [],
    summary: entry.summary ?? '',
    body,
    gmNote: entry.gmNote ?? '',
    gallery: entry.gallery ?? [],
    blocks: entry.blocks ?? {},
    history: entry.history ?? [],
    archived: entry.archived === true,
  };
}

/** Gives every entry a new id and rewrites all links to match (for "import as copy"). */
export function remapEntries(entries: Entry[]): { entries: Entry[]; map: Map<Id, Id> } {
  const map = new Map<Id, Id>();
  const remapped = entries.map((e) => {
    const id = newId();
    map.set(e.id, id);
    return { ...e, id };
  });
  return {
    map,
    entries: remapped.map((e) => ({
      ...e,
      summary: remapLinks(e.summary, map),
      body: toRichText(remapLinks(e.body.text, map)),
      gmNote: remapLinks(e.gmNote, map),
    })),
  };
}

export type ImportMode = 'replace' | 'copy';

export async function campaignExists(id: Id): Promise<boolean> {
  return (await db.campaigns.get(id)) !== undefined;
}

/**
 * Imports a campaign file. "replace" overwrites a campaign with the same id on this device;
 * "copy" gives the campaign and all entries new ids. Returns the campaign id.
 */
export async function importCampaignFile(file: CampaignFile, mode: ImportMode = 'replace'): Promise<Id> {
  let campaign = { ...file.campaign };
  let entries = file.entries.map(normalizeEntry);
  if (mode === 'copy') {
    campaign = { ...campaign, id: newId(), name: `${campaign.name} (2)` };
    entries = remapEntries(entries).entries;
  }
  const now = nowIso();
  await saving(() =>
    db.transaction('rw', [db.campaigns, db.entries, db.libraries, db.media], async () => {
      if (mode === 'replace') {
        await db.entries.where('campaignId').equals(campaign.id).delete();
      }
      // Carried library entries: add them unless this device has a newer version.
      for (const carried of file.libraryEntries ?? []) {
        const { libraryId: _library, ...entry } = carried;
        const library = await ensureLibrary(file.profile.id);
        const existing = await db.entries.get(entry.id);
        if (!existing || existing.updatedAt < entry.updatedAt) {
          await db.entries.put(toRecord(normalizeEntry(entry), library.id));
        }
      }
      await db.campaigns.put({
        ...toCampaignRecord({ ...campaign, archived: campaign.archived === true }),
        openThreads: campaign.openThreads ?? [],
        settings: campaign.settings ?? { libraryIds: [] },
        lastOpenedAt: campaign.lastOpenedAt,
        updatedAt: campaign.updatedAt ?? now,
      });
      await db.entries.bulkPut(entries.map((e) => toRecord(e, campaign.id)));
    }),
  );
  return campaign.id;
}
