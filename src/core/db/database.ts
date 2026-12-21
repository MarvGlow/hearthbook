import Dexie, { type EntityTable } from 'dexie';
import { blocksV1toV2 } from './upgrade';
import type {
  CampaignRecord,
  EntryRecord,
  HandleRecord,
  LibraryRecord,
  MediaRecord,
  ProfileRecord,
  SessionRecord,
  SettingRecord,
} from './types';

export const DATABASE_NAME = 'hearthbook';

/**
 * Local working copy of all data (see docs/DATENMODELL.md, "Browser-Datenbank").
 * The campaign file in the campaign folder is the backup; this database is what the app edits.
 */
export class HearthbookDatabase extends Dexie {
  campaigns!: EntityTable<CampaignRecord, 'id'>;
  entries!: EntityTable<EntryRecord, 'id'>;
  sessions!: EntityTable<SessionRecord, 'id'>;
  libraries!: EntityTable<LibraryRecord, 'id'>;
  profiles!: EntityTable<ProfileRecord, 'id'>;
  media!: EntityTable<MediaRecord, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;
  handles!: EntityTable<HandleRecord, 'id'>;

  constructor(name: string = DATABASE_NAME) {
    super(name);
    this.version(1).stores({
      campaigns: 'id, name, profileId, role, updatedAt',
      entries: 'id, campaignId, type, name, archived, *tags',
      sessions: 'id, campaignId, number',
      libraries: 'id, profileId',
      profiles: 'id',
      media: 'id, campaignId, path',
      settings: 'key',
      handles: 'id',
    });
    // Stage 1: campaigns can be archived; entries are found by the ids they link to.
    this.version(2).stores({
      campaigns: 'id, name, profileId, role, updatedAt, archived',
      entries: 'id, campaignId, type, name, archived, *tags, *linkIds, [campaignId+archived]',
      media: 'id, campaignId, path',
    });
    // Stage 5 (X8, file format 2): counters keep `segments` only as progress clocks.
    this.version(3)
      .stores({})
      .upgrade((tx) =>
        tx
          .table('entries')
          .toCollection()
          .modify((entry: { blocks?: unknown }) => {
            entry.blocks = blocksV1toV2(entry.blocks) as EntryRecord['blocks'];
          }),
      );
  }
}

export const db = new HearthbookDatabase();
