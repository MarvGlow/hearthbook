import { db } from '../../core/db/database';
import type { EntryRecord, LibraryRecord } from '../../core/db/types';
import { emptyRichText, plainText, toRichText } from '../../core/links/richText';
import { newId, nowIso } from '../../core/model/ids';
import type { Entry, Id } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { saving } from '../../core/ui/saveStatus';
import { fromRecord, toRecord } from '../entries/entryRepo';

/** One library per system (D4). */
export function libraryIdFor(profileId: string): Id {
  return `library-${profileId}`;
}

export async function ensureLibrary(profileId: string): Promise<LibraryRecord> {
  const id = libraryIdFor(profileId);
  const existing = await db.libraries.get(id);
  if (existing) return existing;
  const now = nowIso();
  const record: LibraryRecord = {
    id,
    profileId,
    name: getProfile(profileId)?.name ?? profileId,
    createdAt: now,
    updatedAt: now,
  };
  await db.libraries.put(record);
  return record;
}

/** Library entries never link into a campaign: links become plain text with the current name. */
async function withoutLinks(entry: Entry): Promise<Entry> {
  const ids = new Set([...entry.body.links]);
  const names = new Map<Id, string>();
  for (const record of await db.entries.bulkGet([...ids])) if (record) names.set(record.id, record.name);
  const nameOf = (id: Id) => names.get(id) ?? '';
  return {
    ...entry,
    summary: plainText(entry.summary, nameOf),
    body: toRichText(plainText(entry.body.text, nameOf)),
  };
}

/** Copies a campaign entry into the library of its system. GM note and history stay in the campaign. */
export async function copyToLibrary(entryId: Id, profileId: string): Promise<EntryRecord> {
  const library = await ensureLibrary(profileId);
  const source = await db.entries.get(entryId);
  if (!source) throw new Error(`Entry ${entryId} not found`);
  const now = nowIso();
  const entry = await withoutLinks({
    ...fromRecord(source),
    id: newId(),
    gmNote: '',
    history: [],
    status: undefined,
    source: undefined,
    archived: false,
    createdAt: now,
    updatedAt: now,
  });
  const record = toRecord(entry, library.id);
  await saving(() => db.entries.add(record));
  return record;
}

/**
 * E13: takes a library entry into a campaign, as an independent copy or as a
 * reference that shows the library values and keeps its own GM note and history.
 */
export async function takeFromLibrary(campaignId: Id, libraryEntryId: Id, mode: 'copy' | 'reference'): Promise<Entry> {
  const libraryEntry = await db.entries.get(libraryEntryId);
  if (!libraryEntry) throw new Error(`Library entry ${libraryEntryId} not found`);
  const now = nowIso();
  const base = fromRecord(libraryEntry);
  const source = { libraryId: libraryEntry.campaignId, entryId: libraryEntry.id, mode };
  const entry: Entry =
    mode === 'copy'
      ? { ...base, id: newId(), source, archived: false, createdAt: now, updatedAt: now }
      : {
          ...base,
          id: newId(),
          // Shared fields are read from the library; only name and type are mirrored for lists and search.
          tags: [],
          summary: '',
          body: emptyRichText(),
          gallery: [],
          image: undefined,
          blocks: {},
          gmNote: '',
          history: [],
          source,
          archived: false,
          createdAt: now,
          updatedAt: now,
        };
  await saving(() => db.entries.add(toRecord(entry, campaignId)));
  return entry;
}

/** Turns a reference into an independent copy with the current library values. */
export async function detachReference(entryId: Id): Promise<void> {
  const record = await db.entries.get(entryId);
  const libraryEntry = record?.source ? await db.entries.get(record.source.entryId) : undefined;
  const source = record?.source;
  if (!record || !libraryEntry || source?.mode !== 'reference') return;
  const shared = fromRecord(libraryEntry);
  await saving(async () => {
    await db.entries.put({
      ...record,
      tags: shared.tags,
      summary: shared.summary,
      body: shared.body,
      image: shared.image,
      gallery: shared.gallery,
      blocks: shared.blocks,
      source: { ...source, mode: 'copy' },
      updatedAt: nowIso(),
    });
  });
}

export async function libraryEntryCounts(): Promise<Map<Id, number>> {
  const counts = new Map<Id, number>();
  const libraries = await db.libraries.toArray();
  for (const library of libraries) {
    counts.set(library.id, await db.entries.where({ campaignId: library.id, archived: 0 }).count());
  }
  return counts;
}
