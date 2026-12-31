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

/**
 * Stage 7: a map (KA1–KA6). All positions are shares of the map's width and height (0–1), so they
 * stay right when a package makes the image smaller.
 */
export interface CampaignMap {
  id: Id;
  name: string;
  /** Size of the first image in pixels; gives the map its proportions. */
  width: number;
  height: number;
  /** Bottom to top (KA4). */
  layers: MapLayer[];
  pins: MapPin[];
  /** Missing: nothing is covered (KA5). */
  fog?: MapFog;
  /** KA2: the map this one was cut out of. */
  parentId?: Id;
  /** KA1: the PDF page the map was made from. */
  source?: { file: string; page: number };
  createdAt: string;
  updatedAt: string;
}

/** An image on its own layer, or a layer that only holds pins. */
export interface MapLayer {
  id: Id;
  name: string;
  image?: MediaRef;
  visible: boolean;
  /** Belongs to the players' version; only these layers go into a player package. */
  forPlayers: boolean;
}

export interface MapPin {
  id: Id;
  x: number;
  y: number;
  layerId: Id;
  entryId?: Id;
  /** Own text; without it the pin shows the name of its entry. */
  label?: string;
}

export interface MapFog {
  /** State of everything no stroke touches. */
  covered: boolean;
  /** Oldest first; a later stroke wins. */
  strokes: FogStroke[];
}

export type FogStroke =
  | { kind: 'rect'; cover: boolean; x: number; y: number; w: number; h: number }
  /** points: x1, y1, x2, y2 …; radius is a share of the map's width. */
  | { kind: 'brush'; cover: boolean; radius: number; points: number[] };

/** Stage 8: colors a relation can have; the theme turns them into values. */
export const RELATION_COLORS = ['red', 'yellow', 'green', 'blue', 'violet'] as const;
export type RelationColor = (typeof RELATION_COLORS)[number];

/** Stage 8 (BN1): the one board of a campaign with entries as nodes and labeled relations. */
export interface RelationBoard {
  nodes: BoardNode[];
  relations: Relation[];
  /** BN10: saved filters. Positions are the same in every view. */
  views: BoardView[];
}

/** An entry on the board; x and y are its center in board units (pixels at zoom 1), any sign. */
export interface BoardNode {
  entryId: Id;
  x: number;
  y: number;
}

/** BN3: a labeled line between two entries of the board. */
export interface Relation {
  id: Id;
  from: Id;
  to: Id;
  /** e.g. "Vater von"; may be empty. */
  label: string;
  /** With an arrow from `from` to `to`. */
  directed: boolean;
  /** Missing: neutral. */
  color?: RelationColor;
}

/** BN1: which nodes are shown. Empty lists and a missing entry filter nothing. */
export interface BoardFilter {
  /** One of these types. */
  types: string[];
  /** All of these tags, as in the entry list. */
  tags: string[];
  /** This entry and everything with a relation or a link to or from it. */
  linkedTo?: Id;
}

export interface BoardView {
  id: Id;
  name: string;
  filter: BoardFilter;
}

/** Stage 9: a sound file of the campaign folder with a name to show. */
export interface MusicTrack {
  id: Id;
  name: string;
  /** `kind` is always "audio". */
  file: MediaRef;
}

/** A track with its own volume (0–1). */
export interface MixedSound extends MusicTrack {
  volume: number;
}

/** Stage 9 (MU1): a playlist, ambience layers that loop next to it, and effects played by hand. */
export interface MusicScene {
  id: Id;
  name: string;
  /** Played one after the other, then from the start again. */
  tracks: MusicTrack[];
  /** Volume of the playlist (0–1). */
  volume: number;
  layers: MixedSound[];
  effects: MixedSound[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Stage 10: how a campaign counts time. "months": own months, "gregorian": the real calendar,
 * "journeys": journeys with phases, seasons and years, without days.
 */
export const CALENDAR_KINDS = ['months', 'gregorian', 'journeys'] as const;
export type CalendarKind = (typeof CALENDAR_KINDS)[number];

/** Dates name months, seasons and phases by id, so renaming and reordering them changes no date. */
export type GameDate =
  | { kind: 'months'; year: number; month: Id; day: number }
  /** month: 1–12 */
  | { kind: 'gregorian'; year: number; month: number; day: number }
  | { kind: 'journeys'; year?: number; season?: Id; journey?: number; phase?: Id };

export interface CalendarName {
  id: Id;
  name: string;
}

export interface CalendarMonth extends CalendarName {
  days: number;
}

/** Stage 10 (Z2). Holds the settings of every kind, so switching the kind loses nothing. */
export interface CampaignCalendar {
  kind: CalendarKind;
  /** Suggested for the first date; `firstWeekday` is given for this year. */
  startYear: number;
  /** Shown after the year, e.g. "n. d. Flut". */
  yearSuffix?: string;
  months: CalendarMonth[];
  /** May be empty: then there are no weekdays. */
  weekdays: string[];
  /** Index of the weekday on the first day of `startYear`. */
  firstWeekday: number;
  useYears: boolean;
  useSeasons: boolean;
  seasons: CalendarName[];
  /** Parts of a journey, in order; after the last one the next journey begins. */
  phases: CalendarName[];
}

/** Stage 10 (Z1): an event of the timeline made by hand. */
export interface TimelineEvent {
  id: Id;
  title: string;
  text: RichText;
  date?: GameDate;
  /** Has not happened yet. */
  planned: boolean;
  createdAt: string;
  updatedAt: string;
}

/** A long-term undertaking between journeys; tests add to `progress` until `target` is reached. */
export interface PartyProject {
  id: Id;
  name: string;
  progress: number;
  /** 0: not fixed yet. */
  target: number;
  note: string;
  done: boolean;
}

export interface PartyBase {
  name: string;
  text: string;
  extensions: string;
  projects: PartyProject[];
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
  /** Own maximum of a party resource, if the profile lets it change (Wilderfeast: Harmonie). */
  partyResourceMax?: Record<string, number>;
  /** Player campaigns: home and projects of the party (Wilderfeast: Bau). */
  partyBase?: PartyBase;
  /** Stage 6 (ZG1): the campaign's own random tables. */
  tables?: RandomTable[];
  /** Stage 7 (KA1): the maps of the campaign. */
  maps?: CampaignMap[];
  /** Stage 8 (BN1): the relation board of the campaign. */
  board?: RelationBoard;
  /** Stage 9 (MU1): the music scenes of the campaign. */
  music?: MusicScene[];
  /** Stage 10 (Z2). Missing: the calendar the profile suggests. */
  calendar?: CampaignCalendar;
  /** Stage 10 (Z1): own events of the timeline. */
  events?: TimelineEvent[];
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

/** A condition someone has. Own ones have their name as key, `text` says what they do. */
export interface ActiveCondition {
  key: string;
  level: number;
  text?: string;
  helpful?: boolean;
}

export type BlockValue =
  | { kind: 'values'; items: { key: string; label?: string; value: number | string }[] }
  | {
      kind: 'resources';
      /** text (stage 5): description of a part while it is not broken. */
      items: { key: string; label?: string; current: number; max: number; text?: string; brokenText?: string }[];
    }
  | { kind: 'conditions'; items: ActiveCondition[] }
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
  /** Stage 7: maps at hand for this scene at the table. */
  mapIds?: Id[];
  /** Stage 9 (P5): music for this scene. Missing: whatever is playing goes on. */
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
  conditions: ActiveCondition[];
  /** Stage 5 (K6): profile values per combatant, e.g. { strides: 2 }. */
  extra?: Record<string, number>;
  /** Switches of the extra values that are on, e.g. ["terrain"]. */
  switches?: string[];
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
  /** Stage 10: date in the game world when the session began. Missing: where the session before ended. */
  gameDate?: GameDate;
  /** Stage 10: date when it ended, at the table "today". Missing: same as `gameDate`. */
  gameDateEnd?: GameDate;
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
