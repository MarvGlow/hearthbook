/**
 * Domain types from docs/DATENMODELL.md. These are the shapes that go into
 * files (campaign file, package, library). Database rows add a few
 * bookkeeping fields on top (see core/db/types.ts).
 */
export type Id = string;

export type CampaignRole = 'gm' | 'player';

export interface Thread {
  id: Id;
  text: string;
  done: boolean;
  createdInSession?: Id;
}

export interface Campaign {
  id: Id;
  name: string;
  profileId: string;
  role: CampaignRole;
  accent: string;
  folderName?: string;
  createdAt: string;
  updatedAt: string;
  lastBackupAt?: string;
  /** Last time the campaign was opened on this device. */
  lastOpenedAt?: string;
  archived: boolean;
  entryIds: Id[];
  sessionIds: Id[];
  openThreads: Thread[];
  settings: { libraryIds: Id[] };
}

/**
 * Text with links: plain text plus markers by id, e.g. "Knows {{link:7f3a}} for years".
 * The display replaces each marker with the current name of the entry.
 */
export interface RichText {
  text: string;
  links: Id[];
}

export type MediaKind = 'image' | 'map' | 'audio' | 'pdf';

export interface MediaRef {
  /** Relative to the campaign folder, e.g. "medien/npc/merla.jpg". */
  path: string;
  kind: MediaKind;
  width?: number;
  height?: number;
}

export interface HistoryItem {
  sessionId: Id;
  sceneId?: Id;
  text: string;
  status?: string;
  at: string;
}

export type BlockValue =
  | { kind: 'values'; items: { key: string; label?: string; value: number | string }[] }
  | {
      kind: 'resources';
      items: { key: string; label?: string; current: number; max: number; brokenText?: string }[];
    }
  | { kind: 'conditions'; items: { key: string; level: number }[] }
  | { kind: 'abilities'; items: { name: string; cost?: string; text: string }[] }
  | {
      kind: 'counters';
      items: { key: string; label: string; value: number; max?: number; segments?: number }[];
    }
  | { kind: 'text'; value: string };

export type BlockKind = BlockValue['kind'];

/** Values of the core blocks of an entry, keyed by the block keys of its template. */
export type BlockValues = Record<string, BlockValue>;

export interface PlayerCharacterMeta {
  playerName: string;
  classLevel: string;
  /** Keys from the template shown in the party panel. */
  quickStats: string[];
  goals: string;
}

export interface EntrySource {
  libraryId: Id;
  entryId: Id;
  mode: 'copy' | 'reference';
}

export interface Entry {
  id: Id;
  type: string;
  name: string;
  tags: string[];
  /** Short description, may contain link markers. */
  summary: string;
  body: RichText;
  /** Private note of the game master, may contain link markers. */
  gmNote: string;
  image?: MediaRef;
  gallery: MediaRef[];
  blocks: BlockValues;
  history: HistoryItem[];
  status?: string;
  archived: boolean;
  pc?: PlayerCharacterMeta;
  source?: EntrySource;
  createdAt: string;
  updatedAt: string;
}

export interface Library {
  id: Id;
  profileId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export const ENTRY_BASE_TYPES = [
  'player-character',
  'person',
  'place',
  'creature',
  'item',
  'clue',
  'faction',
  'note',
] as const;
export type EntryBaseType = (typeof ENTRY_BASE_TYPES)[number];

export const DETAIL_LEVELS = ['card', 'compact', 'full'] as const;
export type DetailLevel = (typeof DETAIL_LEVELS)[number];
