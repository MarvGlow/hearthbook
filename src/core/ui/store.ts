import { create } from 'zustand';
import type { RollResult } from '../dice/dice';
import { DICE_HISTORY_LIMIT } from '../dice/dice';
import { emptyFilter } from '../board/board';
import type { BoardFilter, BoardView, DetailLevel, GameDate, Id } from '../model/types';

export const PHASES = ['prepare', 'table', 'recap'] as const;
export type Phase = (typeof PHASES)[number];

export type SidebarTab = 'world' | 'archive' | 'library';

/** Left side in "Vorbereiten": the world (entries), the session plan, the maps, the relation board, the music or the timeline. */
export type PrepareView = 'world' | 'session' | 'maps' | 'board' | 'music' | 'timeline';

/** Player mode (SP7): the views of the navigation at the top; `party` and `maps` only where there is something to show. */
export const PLAYER_TABS = ['character', 'party', 'journal', 'people', 'board', 'maps', 'dice'] as const;
export type PlayerTab = (typeof PLAYER_TABS)[number];
/** The two sides of the own character: what the turn needs, and the whole sheet to fill in. */
export const CHARACTER_VIEWS = ['play', 'sheet'] as const;
export type CharacterView = (typeof CHARACTER_VIEWS)[number];

/** Stage 6: tabs of the dialog "Generatoren & Tabellen". */
export const GENERATOR_TABS = ['loot', 'npc', 'tables'] as const;
export type GeneratorTab = (typeof GENERATOR_TABS)[number];

/** Keys of the chosen values, e.g. style and skill in Wilderfeast. */
export interface PoolPick {
  style?: string;
  skill?: string;
}

const HISTORY_LIMIT = 50;
export const RECENT_LIMIT = 12;

interface UiState {
  phase: Phase;
  setPhase: (phase: Phase) => void;

  /** Open campaign; null shows the start screen. */
  campaignId: Id | null;
  openCampaign: (id: Id) => void;
  closeCampaign: () => void;

  /** Session shown at the table, in planning and in the recap; null means the newest one. */
  sessionId: Id | null;
  setSessionId: (id: Id | null) => void;
  /** Scene being planned in "Vorbereiten". */
  planSceneId: Id | null;
  setPlanSceneId: (id: Id | null) => void;
  prepareView: PrepareView;
  setPrepareView: (view: PrepareView) => void;

  /** Entry shown in detail level "compact" at the table and in the recap (T1, T7). */
  peekId: Id | null;
  closePeek: () => void;

  /** Map shown in "Vorbereiten", and the map open at the table (stage 7). */
  mapId: Id | null;
  openMap: (id: Id | null) => void;
  tableMapId: Id | null;
  setTableMapId: (id: Id | null) => void;
  /** Filter of the relation board and the saved view it came from (stage 8); the same in every phase. */
  boardFilter: BoardFilter;
  setBoardFilter: (filter: BoardFilter) => void;
  boardViewId: Id | null;
  /** null shows everything. */
  applyBoardView: (view: BoardView | null) => void;
  /** Shows "@" links between the nodes as thin lines (BN5). */
  boardLinks: boolean;
  setBoardLinks: (on: boolean) => void;
  /** Entry to select when the board opens. */
  boardFocusId: Id | null;
  setBoardFocus: (id: Id | null) => void;
  /** Opens the board in "Vorbereiten", with an entry selected. */
  openBoard: (focusId?: Id) => void;
  tableBoardOpen: boolean;
  setTableBoardOpen: (open: boolean) => void;
  /** The open map or board fills the window. */
  mapMaximized: boolean;
  setMapMaximized: (maximized: boolean) => void;

  /** Music scene shown in "Vorbereiten" (stage 9); what is playing is in features/music/musicStore. */
  musicSceneId: Id | null;
  openMusicScene: (id: Id | null) => void;

  /** Timeline (stage 10): as a list or as a month, and the entry it is filtered by. */
  timelineMonth: boolean;
  setTimelineMonth: (month: boolean) => void;
  timelineEntryId: Id | null;
  setTimelineEntry: (id: Id | null) => void;
  /** Event being edited; opening one shows the timeline. */
  eventId: Id | null;
  openEvent: (id: Id | null) => void;
  /** Day chosen in the month view. */
  timelineDay: GameDate | null;
  setTimelineDay: (day: GameDate | null) => void;

  /** Combatant selected in the combat tracker (K3). */
  combatantId: Id | null;
  setCombatantId: (id: Id | null) => void;
  /** The details of the selected combatant are closed. */
  combatantHidden: boolean;
  hideCombatant: () => void;
  /** Combatant whose amount field gets the focus next, ready for damage after a tap on its row. */
  combatantFocusId: Id | null;
  focusCombatant: (id: Id | null) => void;

  /** Number of dice in the pool as typed, and the style and skill it was filled from (player mode). */
  poolCount: string;
  poolPick: PoolPick;
  setPoolCount: (count: string) => void;
  pickPool: (pick: PoolPick, count?: number) => void;

  /** Last dice rolls, newest first (W5). */
  rolls: RollResult[];
  addRoll: (result: RollResult) => void;

  /** Entry in the middle column, with back/forward history (G6). */
  entryId: Id | null;
  back: Id[];
  forward: Id[];
  openEntry: (id: Id) => void;
  goBack: () => void;
  goForward: () => void;
  /** Drops an entry from the history, e.g. after deleting it. */
  forgetEntry: (id: Id) => void;
  /** Closes the open entry and its back/forward history (player mode). */
  closeEntry: () => void;

  playerTab: PlayerTab;
  characterView: CharacterView;
  setCharacterView: (view: CharacterView) => void;
  setPlayerTab: (tab: PlayerTab) => void;

  /** Recently opened entries of the open campaign, newest first (G7, @ suggestions). */
  recent: Id[];
  setRecent: (ids: Id[]) => void;

  detailLevel: DetailLevel;
  setDetailLevel: (level: DetailLevel) => void;

  sidebarTab: SidebarTab;
  setSidebarTab: (tab: SidebarTab) => void;

  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  newEntryOpen: boolean;
  setNewEntryOpen: (open: boolean) => void;
  /** Open tab of the generator dialog; null while it is closed (ZG5). */
  generatorTab: GeneratorTab | null;
  setGeneratorTab: (tab: GeneratorTab | null) => void;
}

const campaignReset = {
  sessionId: null,
  planSceneId: null,
  prepareView: 'world' as PrepareView,
  peekId: null,
  mapId: null,
  tableMapId: null,
  mapMaximized: false,
  boardFilter: emptyFilter(),
  boardViewId: null,
  boardLinks: false,
  boardFocusId: null,
  tableBoardOpen: false,
  musicSceneId: null,
  timelineMonth: false,
  timelineEntryId: null,
  eventId: null,
  timelineDay: null,
  combatantId: null,
  combatantHidden: false,
  combatantFocusId: null,
  poolCount: '3',
  poolPick: {},
  rolls: [],
  entryId: null,
  back: [],
  forward: [],
  recent: [],
  phase: 'prepare' as Phase,
  sidebarTab: 'world' as SidebarTab,
  searchOpen: false,
  newEntryOpen: false,
  generatorTab: null,
  playerTab: 'character' as PlayerTab,
  characterView: 'play' as CharacterView,
};

export const useUi = create<UiState>()((set, get) => ({
  phase: 'prepare',
  setPhase: (phase) => set({ phase, peekId: null, mapMaximized: false }),

  campaignId: null,
  openCampaign: (id) => set({ ...campaignReset, campaignId: id }),
  closeCampaign: () => set({ ...campaignReset, campaignId: null }),

  sessionId: null,
  setSessionId: (sessionId) => set({ sessionId, planSceneId: null }),
  planSceneId: null,
  setPlanSceneId: (planSceneId) => set({ planSceneId }),
  prepareView: 'world',
  setPrepareView: (prepareView) => set({ prepareView, peekId: null, mapMaximized: false }),

  peekId: null,
  closePeek: () => set({ peekId: null }),

  mapId: null,
  openMap: (mapId) => set({ mapId, phase: 'prepare', prepareView: 'maps', peekId: null, mapMaximized: false }),
  tableMapId: null,
  setTableMapId: (tableMapId) => set({ tableMapId, tableBoardOpen: false, mapMaximized: false }),
  boardFilter: emptyFilter(),
  setBoardFilter: (boardFilter) => set({ boardFilter }),
  boardViewId: null,
  applyBoardView: (view) => set({ boardFilter: view?.filter ?? emptyFilter(), boardViewId: view?.id ?? null }),
  boardLinks: false,
  setBoardLinks: (boardLinks) => set({ boardLinks }),
  boardFocusId: null,
  setBoardFocus: (boardFocusId) => set({ boardFocusId }),
  openBoard: (focusId) =>
    set({
      phase: 'prepare',
      prepareView: 'board',
      peekId: null,
      mapMaximized: false,
      // The entry has to be visible, whatever was filtered before.
      ...(focusId ? { boardFocusId: focusId, boardFilter: emptyFilter(), boardViewId: null } : {}),
    }),
  tableBoardOpen: false,
  setTableBoardOpen: (tableBoardOpen) => set({ tableBoardOpen, tableMapId: null, mapMaximized: false }),
  mapMaximized: false,
  setMapMaximized: (mapMaximized) => set({ mapMaximized }),

  musicSceneId: null,
  openMusicScene: (musicSceneId) => set({ musicSceneId, phase: 'prepare', prepareView: 'music', peekId: null, mapMaximized: false }),

  timelineMonth: false,
  setTimelineMonth: (timelineMonth) => set({ timelineMonth, timelineDay: null }),
  timelineEntryId: null,
  setTimelineEntry: (timelineEntryId) => set({ timelineEntryId }),
  eventId: null,
  openEvent: (eventId) => set({ eventId, ...(eventId ? { phase: 'prepare', prepareView: 'timeline', peekId: null, mapMaximized: false } : {}) }),
  timelineDay: null,
  setTimelineDay: (timelineDay) => set({ timelineDay, eventId: null }),

  combatantId: null,
  setCombatantId: (combatantId) => set({ combatantId, combatantHidden: false, combatantFocusId: null }),
  combatantHidden: false,
  hideCombatant: () => set({ combatantHidden: true, combatantFocusId: null }),
  combatantFocusId: null,
  focusCombatant: (combatantFocusId) => set({ combatantFocusId }),

  poolCount: '3',
  poolPick: {},
  // A number typed by hand no longer belongs to the chosen style.
  setPoolCount: (poolCount) => set({ poolCount, poolPick: {} }),
  pickPool: (poolPick, count) => set({ poolPick, ...(count === undefined ? {} : { poolCount: String(count) }) }),

  rolls: [],
  addRoll: (result) => set({ rolls: [result, ...get().rolls].slice(0, DICE_HISTORY_LIMIT) }),

  entryId: null,
  back: [],
  forward: [],
  openEntry: (id) => {
    const { entryId, back, recent, phase, prepareView } = get();
    // At the table, in the recap, while planning a session, on a map and on the board an entry opens in detail level "compact",
    // next to what is going on (no switch to the world).
    if (phase !== 'prepare' || prepareView !== 'world') {
      set({ peekId: id, recent: [id, ...recent.filter((r) => r !== id)].slice(0, RECENT_LIMIT) });
      return;
    }
    if (id === entryId) {
      set({ prepareView: 'world' });
      return;
    }
    set({
      prepareView: 'world',
      entryId: id,
      back: entryId ? [...back, entryId].slice(-HISTORY_LIMIT) : back,
      forward: [],
      recent: [id, ...recent.filter((r) => r !== id)].slice(0, RECENT_LIMIT),
    });
  },
  goBack: () => {
    const { entryId, back, forward } = get();
    const previous = back.at(-1);
    if (!previous) return;
    set({ prepareView: 'world', entryId: previous, back: back.slice(0, -1), forward: entryId ? [entryId, ...forward] : forward });
  },
  goForward: () => {
    const { entryId, back, forward } = get();
    const next = forward[0];
    if (!next) return;
    set({ prepareView: 'world', entryId: next, forward: forward.slice(1), back: entryId ? [...back, entryId] : back });
  },
  forgetEntry: (id) => {
    const { entryId, back, forward, recent } = get();
    set({
      peekId: get().peekId === id ? null : get().peekId,
      entryId: entryId === id ? null : entryId,
      back: back.filter((b) => b !== id),
      forward: forward.filter((f) => f !== id),
      recent: recent.filter((r) => r !== id),
    });
  },

  closeEntry: () => set({ entryId: null, back: [], forward: [] }),

  characterView: 'play',
  setCharacterView: (characterView) => set({ characterView }),
  playerTab: 'character',
  setPlayerTab: (playerTab) => set({ playerTab, entryId: null, back: [], forward: [], mapMaximized: false }),

  recent: [],
  setRecent: (ids) => set({ recent: ids }),

  detailLevel: 'full',
  setDetailLevel: (detailLevel) => set({ detailLevel }),

  sidebarTab: 'world',
  setSidebarTab: (sidebarTab) => set({ sidebarTab }),

  searchOpen: false,
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  newEntryOpen: false,
  setNewEntryOpen: (newEntryOpen) => set({ newEntryOpen }),
  generatorTab: null,
  setGeneratorTab: (generatorTab) => set({ generatorTab }),
}));
