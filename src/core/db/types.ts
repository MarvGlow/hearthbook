/**
 * Minimal row shapes for stage 0. The full domain types from docs/DATENMODELL.md
 * are added with the stages that use them (stage 1: campaigns, entries, media).
 */
export type Id = string;

export interface CampaignRecord {
  id: Id;
  name: string;
  profileId: string;
  role: 'gm' | 'player';
  accent: string;
  createdAt: string;
  updatedAt: string;
}

export interface EntryRecord {
  id: Id;
  campaignId: Id;
  type: string;
  name: string;
  tags: string[];
  archived: 0 | 1;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: Id;
  campaignId: Id;
  number: number;
}

export interface LibraryRecord {
  id: Id;
  profileId: string;
}

export interface ProfileRecord {
  id: string;
  version: string;
}

/** Media stored inside the app, only on devices without folder access. */
export interface MediaRecord {
  id: Id;
  campaignId: Id;
  path: string;
  blob: Blob;
}

export interface SettingRecord<T = unknown> {
  key: string;
  value: T;
}

/** Saved folder access (FileSystemDirectoryHandle), see File System Access API. */
export interface HandleRecord {
  id: Id;
  handle: unknown;
}
