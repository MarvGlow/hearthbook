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

/** What a table result says about the item it can become (name, short text, values of the item template). */
export interface TableItemHint {
  name?: string;
  summary?: string;
  /** Item key of the type's template → value, e.g. { rarity: "Selten" }. */
  values?: Record<string, string>;
}

export interface RandomTableRow {
  id: Id;
  /** Result; may contain "[2W6 × 10]" (rolled) and "{{table:<id>}}" (roll on another table). */
  text: string;
  /** Tables without `dice`: how often the row comes up compared to the others. Missing means 1. */
  weight?: number;
  /** Tables with `dice`: the numbers this row covers. A missing `to` means only `from`. */
  from?: number;
  to?: number;
  item?: TableItemHint;
}

/** Stage 6 (ZG1): a table the game master made, kept at the campaign or the library. */
export interface RandomTable {
  id: Id;
  name: string;
  /** e.g. "W100": rows have number ranges. Missing: rows have weights. */
  dice?: string;
  rows: RandomTableRow[];
  /** Table this one was copied from. */
  sourceId?: Id;
  createdAt: string;
  updatedAt: string;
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
  /** Player campaigns (stage 4): the player's own character, an entry of type "player-character". */
  characterId?: Id;
  /** Player campaigns from a player package: id of the game master's campaign (to add later packages). */
  originId?: Id;
  /** Stage 5: current values of the profile's party resources (Wilderfeast: Harmonie), by key. */
  partyResources?: Record<string, number>;
  /** Stage 6 (ZG1): the campaign's own random tables. */
  tables?: RandomTable[];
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
  /** Text with link markers, taken over from a live note. */
  text: string;
  status?: string;
  at: string;
  /** Live note this item was taken from (stage 2), so taking it over can be undone. */
  liveNoteId?: Id;
}

export type BlockValue =
  | { kind: 'values'; items: { key: string; label?: string; value: number | string }[] }
  | {
      kind: 'resources';
      /** text (stage 5): description of a part while it is not broken. */
      items: { key: string; label?: string; current: number; max: number; text?: string; brokenText?: string }[];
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
  /** Entries from a player package: id of the entry in the game master's campaign (stage 4). */
  originId?: Id;
  createdAt: string;
  updatedAt: string;
}

export interface Library {
  id: Id;
  profileId: string;
  name: string;
  /** Stage 6 (ZG1): random tables usable in every campaign of the system. */
  tables?: RandomTable[];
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

/** A plan of a scene: prepared, unchanged at the table (A1). */
export interface Scene {
  id: Id;
  title: string;
  plan: RichText;
  pinnedEntryIds: Id[];
  /** Stage 7. */
  musicSceneId?: Id;
  /** First time the scene was opened at the table. */
  playedAt?: string;
  /** Stage 3: how many of each pinned creature the encounter has (encounter helper). Missing means 1. */
  foeCounts?: Record<Id, number>;
  /** Stage 5 (encounter-pf2e): elite (+1) or weak (−1) creatures of the encounter. Missing means normal. */
  foeAdjustments?: Record<Id, -1 | 1>;
}

export type LiveNoteState = 'open' | 'accepted' | 'rejected';

/** Short note at the table; never changes entries by itself (A2). */
export interface LiveNote {
  id: Id;
  sceneId: Id;
  at: string;
  text: RichText;
  state: LiveNoteState;
}

export interface CombatLogItem {
  round: number;
  combatantName: string;
  text: string;
}

/** Written by "Kampf beenden" (K7). */
export interface CombatSummary {
  id: Id;
  sceneId: Id;
  rounds: number;
  summary: string;
  log: CombatLogItem[];
}

export type TurnModelKind = 'initiative' | 'free' | 'fixed';

export interface CombatantResource {
  key: string;
  label: string;
  current: number;
  max: number;
  broken?: boolean;
  /** Stage 5 (Wilderfeast parts): the resource is a part; its text shows once it is broken. */
  part?: boolean;
  brokenText?: string;
  /** Stage 5: damage to this resource also costs the same amount of the main resource (part damage → stamina). */
  sharesDamage?: boolean;
}

/** One fighter in a running combat. Running values never go back into the entry (K8). */
export interface Combatant {
  id: Id;
  /** Player character or creature the combatant comes from. */
  entryId?: Id;
  /** e.g. "Schilfkobold A" */
  name: string;
  side: 'party' | 'foe';
  /** Initiative or the profile value (turn model "fixed"); undefined until entered. */
  order?: number;
  /** Turn model "free": has acted this round. */
  acted?: boolean;
  resources: CombatantResource[];
  conditions: { key: string; level: number }[];
  /** Stage 5 (K6): profile values per combatant, e.g. { strides: 2 }. */
  extra?: Record<string, number>;
  /** Stage 5 (K6): the combatant this one is after, e.g. a monster's target. */
  targetId?: Id;
}

/** The running combat at the table (session state, K1–K8). */
export interface Combat {
  id: Id;
  sceneId: Id;
  turnModel: TurnModelKind;
  round: number;
  /** Index of the combatant whose turn it is (turn models "initiative" and "fixed"). */
  activeIndex: number;
  combatants: Combatant[];
  log: CombatLogItem[];
  startedAt: string;
}

export interface Todo {
  id: Id;
  text: string;
  done: boolean;
}

export interface Recap {
  /** "Was bisher geschah": shown at the start of the next session. */
  previously: string;
  rewards: string;
  timeText: string;
  nextTodos: Todo[];
}

export interface Session {
  id: Id;
  number: number;
  /** Day of play, "YYYY-MM-DD". */
  date?: string;
  title?: string;
  scenes: Scene[];
  liveNotes: LiveNote[];
  combats: CombatSummary[];
  recap: Recap;
  /** Session state at the table (not exported once a newer session exists). */
  situationNote?: string;
  currentSceneId?: Id;
  /** Running combat (session state, stage 3). */
  combat?: Combat;
  /** Player campaigns (stage 4): diary of the evening, text with link markers. */
  journal?: string;
  createdAt: string;
  updatedAt: string;
}
