import { db } from '../../core/db/database';
import { FILE_FORMAT_VERSION, FILE_FORMATS } from '../../core/db/format';
import type { Entry, Id, RandomTable } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { saving } from '../../core/ui/saveStatus';
import { fromRecord, toRecord } from '../entries/entryRepo';
import { ensureLibrary, libraryIdFor } from '../library/libraryRepo';
import { mergeLibraryTables } from '../generators/tableRepo';
import { APP_LABEL, checkFile } from './campaignFile';

export interface LibraryFile {
  format: typeof FILE_FORMATS.library;
  formatVersion: number;
  app: string;
  profile: { id: string; version?: string };
  entries: Entry[];
  /** Stage 6 (ZG1) */
  tables?: RandomTable[];
}

/** X4: the library of one system as its own file. */
export async function buildLibraryFile(profileId: string): Promise<LibraryFile> {
  const records = await db.entries.where('campaignId').equals(libraryIdFor(profileId)).toArray();
  const tables = (await db.libraries.get(libraryIdFor(profileId)))?.tables ?? [];
  records.sort((a, b) => a.name.localeCompare(b.name));
  return {
    format: FILE_FORMATS.library,
    formatVersion: FILE_FORMAT_VERSION,
    app: APP_LABEL,
    profile: { id: profileId, version: getProfile(profileId)?.version },
    entries: records.map(fromRecord),
    ...(tables.length ? { tables } : {}),
  };
}

export const parseLibraryFile = (text: string) => checkFile<LibraryFile>(text, FILE_FORMATS.library);

/** Merges a library file into the library of its system; the newer version of an entry wins. */
export async function importLibraryFile(file: LibraryFile): Promise<{ libraryId: Id; added: number; updated: number }> {
  const library = await ensureLibrary(file.profile.id);
  let added = 0;
  let updated = 0;
  await saving(() =>
    db.transaction('rw', db.entries, async () => {
      for (const entry of file.entries) {
        const existing = await db.entries.get(entry.id);
        if (existing && existing.campaignId !== library.id) continue; // id belongs to something else
        if (existing && existing.updatedAt >= entry.updatedAt) continue;
        await db.entries.put(toRecord({ ...entry, gallery: entry.gallery ?? [], history: entry.history ?? [] }, library.id));
        if (existing) updated++;
        else added++;
      }
    }),
  );
  const tables = await mergeLibraryTables(file.profile.id, file.tables);
  return { libraryId: library.id, added: added + tables.added, updated: updated + tables.updated };
}
