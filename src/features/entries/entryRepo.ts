import { db } from '../../core/db/database';
import type { EntryRecord } from '../../core/db/types';
import { emptyBlocks } from '../../core/model/blocks';
import { removeNode } from '../../core/board/board';
import { unlinkPins } from '../../core/maps/maps';
import { unlinkEvents } from '../../core/timeline/timeline';
import { newId, nowIso } from '../../core/model/ids';
import type { Entry, Id, PlayerCharacterMeta } from '../../core/model/types';
import { emptyRichText, extractLinks, toRichText, unlink } from '../../core/links/richText';
import { getTemplate } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import { saving } from '../../core/ui/saveStatus';

/** Fields of a referenced library entry that are shown and edited in the library. */
export const SHARED_FIELDS = ['name', 'type', 'tags', 'summary', 'body', 'image', 'gallery', 'blocks'] as const;
type SharedField = (typeof SHARED_FIELDS)[number];

export function linkIdsOf(entry: Pick<Entry, 'summary' | 'body' | 'gmNote'>): Id[] {
  return [...new Set([...extractLinks(entry.summary), ...entry.body.links, ...extractLinks(entry.gmNote)])];
}

export function toRecord(entry: Entry, campaignId: Id): EntryRecord {
  return { ...entry, campaignId, archived: entry.archived ? 1 : 0, linkIds: linkIdsOf(entry) };
}

export function fromRecord(record: EntryRecord): Entry {
  const { campaignId: _container, linkIds: _links, archived, ...rest } = record;
  return { ...rest, archived: archived === 1 };
}

export interface NewEntryInput {
  type: string;
  name: string;
  summary?: string;
}

export function buildEntry(profile: SystemProfile | undefined, input: NewEntryInput): Entry {
  const now = nowIso();
  const template = getTemplate(profile, input.type);
  const entry: Entry = {
    id: newId(),
    type: input.type,
    name: input.name.trim(),
    tags: [],
    summary: input.summary ?? '',
    body: emptyRichText(),
    gmNote: '',
    gallery: [],
    blocks: emptyBlocks(template),
    history: [],
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  if (input.type === 'player-character') {
    entry.pc = { playerName: '', classLevel: '', quickStats: template?.quickStats ?? [], goals: '' };
  }
  return entry;
}

export async function createEntry(
  campaignId: Id,
  profile: SystemProfile | undefined,
  input: NewEntryInput,
): Promise<Entry> {
  const entry = buildEntry(profile, input);
  await saving(() => db.entries.add(toRecord(entry, campaignId)));
  return entry;
}

/** V2: an unknown name after "@" becomes an empty entry of type "note"; its id is used right away. */
export function createLinkedNote(campaignId: Id, profile: SystemProfile | undefined, name: string): Promise<Entry> {
  return createEntry(campaignId, profile, { type: 'note', name });
}

export type EntryPatch = Partial<Omit<Entry, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'pc'>> & {
  pc?: Partial<PlayerCharacterMeta>;
};

/**
 * Saves changes to an entry. `blocks` and `pc` are merged into the stored values,
 * so a patch may name only the blocks that changed. Changes to shared fields of a library reference go to
 * the library entry (and its name and type are mirrored into every reference).
 */
export async function updateEntry(id: Id, patch: EntryPatch): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.entries, async () => {
      const record = await db.entries.get(id);
      if (!record) throw new Error(`Entry ${id} not found`);
      const now = nowIso();
      const source = record.source;
      if (source?.mode === 'reference') {
        const shared: Partial<Pick<Entry, SharedField>> = {};
        const own: EntryPatch = {};
        for (const [key, value] of Object.entries(patch)) {
          if ((SHARED_FIELDS as readonly string[]).includes(key)) Object.assign(shared, { [key]: value });
          else Object.assign(own, { [key]: value });
        }
        if (Object.keys(shared).length > 0) await patchRecord(source.entryId, shared, now);
        await patchRecord(id, own, now);
        return;
      }
      await patchRecord(id, patch, now);
    }),
  );
}

async function patchRecord(id: Id, patch: EntryPatch, now: string): Promise<void> {
  const record = await db.entries.get(id);
  if (!record) return;
  // Blocks and player character fields are merged, so two quick edits never overwrite each other.
  const { pc, blocks, ...rest } = patch;
  const next: EntryRecord = { ...record, ...rest, updatedAt: now };
  if (blocks) next.blocks = { ...record.blocks, ...blocks };
  if (pc) {
    next.pc = { playerName: '', classLevel: '', quickStats: [], goals: '', ...record.pc, ...pc };
  }
  // The link list of a text always follows its markers.
  if (patch.body) next.body = toRichText(patch.body.text);
  next.linkIds = linkIdsOf(next);
  await db.entries.put(next);
  if (patch.name !== undefined || patch.type !== undefined) {
    // Keep mirrored name and type of library references in step.
    const refs = await db.entries.filter((e) => e.source?.mode === 'reference' && e.source.entryId === id).toArray();
    for (const ref of refs) {
      await db.entries.update(ref.id, { name: next.name, type: next.type });
    }
  }
}

/** E4: only the name changes; texts show the new name because they store ids. */
export function renameEntry(id: Id, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return Promise.resolve();
  return updateEntry(id, { name: trimmed });
}

export function archiveEntry(id: Id): Promise<void> {
  return saving(async () => {
    await db.entries.update(id, { archived: 1, updatedAt: nowIso() });
  });
}

export function restoreEntry(id: Id): Promise<void> {
  return saving(async () => {
    await db.entries.update(id, { archived: 0, updatedAt: nowIso() });
  });
}

/** Entries that link to `id` ("Erwähnt in"). */
export async function backlinks(id: Id): Promise<EntryRecord[]> {
  return db.entries.where('linkIds').equals(id).toArray();
}

/**
 * E6: deletes an entry for good. Links to it become plain text with its last name
 * (docs/DATENMODELL.md, "Löschen"); so do links in events of the timeline; pins on maps keep the name as well. It leaves the relation board with its relations.
 */
export async function deleteEntry(id: Id): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.entries, db.campaigns, async () => {
      const record = await db.entries.get(id);
      if (!record) return;
      const name = record.name;
      const campaign = await db.campaigns.get(record.campaignId);
      if (campaign?.maps) await db.campaigns.update(campaign.id, { maps: unlinkPins(campaign.maps, id, name) });
      if (campaign?.board) await db.campaigns.update(campaign.id, { board: removeNode(campaign.board, id) });
      if (campaign?.events) await db.campaigns.update(campaign.id, { events: unlinkEvents(campaign.events, id, name) });
      const linking = await db.entries.where('linkIds').equals(id).toArray();
      for (const other of linking) {
        const next: EntryRecord = {
          ...other,
          summary: unlink(other.summary, id, name),
          body: toRichText(unlink(other.body.text, id, name)),
          gmNote: unlink(other.gmNote, id, name),
        };
        next.linkIds = linkIdsOf(next);
        await db.entries.put(next);
      }
      // References to a deleted library entry keep its values as an independent copy.
      const refs = await db.entries.filter((e) => e.source?.mode === 'reference' && e.source.entryId === id).toArray();
      for (const ref of refs) {
        const shared: Partial<EntryRecord> = {};
        for (const key of SHARED_FIELDS) Object.assign(shared, { [key]: record[key] });
        await db.entries.put({ ...ref, ...shared, source: { libraryId: record.campaignId, entryId: id, mode: 'copy' } });
      }
      await db.entries.delete(id);
    }),
  );
}

/** Merges a library reference with its library entry, so it can be shown like any entry. */
export function effectiveEntry(record: EntryRecord, libraryEntry: EntryRecord | undefined): Entry {
  const entry = fromRecord(record);
  if (entry.source?.mode !== 'reference' || !libraryEntry) return entry;
  const shared = fromRecord(libraryEntry);
  const merged: Entry = { ...entry };
  for (const key of SHARED_FIELDS) Object.assign(merged, { [key]: shared[key] });
  return merged;
}
