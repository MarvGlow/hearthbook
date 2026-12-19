/**
 * Row shapes in the browser database. They follow the domain types
 * (core/model/types.ts) with a few changes for IndexedDB:
 * - booleans that are indexed are stored as 0/1 (IndexedDB cannot index booleans);
 * - entries carry the id of their container (campaign or library) and the ids they link to.
 */
import type { Campaign, Entry, Id, Library, MediaKind } from '../model/types';

export type { Id };

export interface CampaignRecord extends Omit<Campaign, 'archived' | 'entryIds' | 'sessionIds'> {
  archived: 0 | 1;
}

export interface EntryRecord extends Omit<Entry, 'archived'> {
  /** Campaign or library the entry belongs to. */
  campaignId: Id;
  archived: 0 | 1;
  /** Every id linked from summary, body or GM note; index for "Erwähnt in". */
  linkIds: Id[];
}

export interface SessionRecord {
  id: Id;
  campaignId: Id;
  number: number;
}

export type LibraryRecord = Library;

export interface ProfileRecord {
  id: string;
  version: string;
}

/** Media kept inside the app: on devices without folder access, and media imported from packages. */
export interface MediaRecord {
  /** `${campaignId}:${path}` */
  id: string;
  campaignId: Id;
  path: string;
  kind: MediaKind;
  blob: Blob;
}

export interface SettingRecord<T = unknown> {
  key: string;
  value: T;
}

/** Saved folder access (FileSystemDirectoryHandle): "root" for the Hearthbook folder, else a campaign id. */
export interface HandleRecord {
  id: string;
  handle: FileSystemDirectoryHandle;
}

export const ROOT_HANDLE_ID = 'root';

export function mediaRecordId(campaignId: Id, path: string): string {
  return `${campaignId}:${path}`;
}
