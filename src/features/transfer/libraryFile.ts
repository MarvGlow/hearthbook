import { db } from '../../core/db/database';
import { FILE_FORMAT_VERSION, FILE_FORMATS } from '../../core/db/format';
import type { Entry, Id } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { saving } from '../../core/ui/saveStatus';
import { fromRecord, toRecord } from '../entries/entryRepo';
import { ensureLibrary, libraryIdFor } from '../library/libraryRepo';
import { APP_LABEL, checkFile } from './campaignFile';

export interface LibraryFile {
  format: typeof FILE_FORMATS.library;
  formatVersion: number;
  app: string;
  profile: { id: string; version?: string };
  entries: Entry[];
}

/** X4: the library of one system as its own file. */
export async function buildLibraryFile(profileId: string): Promise<LibraryFile> {
  const records = await db.entries.where('campaignId').equals(libraryIdFor(profileId)).toArray();
  records.sort((a, b) => a.name.localeCompare(b.name));
  return {
    format: FILE_FORMATS.library,
    formatVersion: FILE_FORMAT_VERSION,
    app: APP_LABEL,
    profile: { id: profileId, version: getProfile(profileId)?.version },
    entries: records.map(fromRecord),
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
  return { libraryId: library.id, added, updated };
}
