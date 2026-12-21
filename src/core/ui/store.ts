import { create } from 'zustand';
import type { RollResult } from '../dice/dice';
import { DICE_HISTORY_LIMIT } from '../dice/dice';
import type { DetailLevel, Id } from '../model/types';

export const PHASES = ['prepare', 'table', 'recap'] as const;
export type Phase = (typeof PHASES)[number];

export type SidebarTab = 'world' | 'archive' | 'library';

/** Left side in "Vorbereiten": the world (entries) or the session plan. */
export type PrepareView = 'world' | 'session';

/** Player mode (SP7): the views of the navigation at the bottom. */
export const PLAYER_TABS = ['character', 'journal', 'people', 'dice'] as const;
export type PlayerTab = (typeof PLAYER_TABS)[number];

/** Stage 6: tabs of the dialog "Generatoren & Tabellen". */
export const GENERATOR_TABS = ['loot', 'npc', 'tables'] as const;
export type GeneratorTab = (typeof GENERATOR_TABS)[number];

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

  /** Combatant selected in the combat tracker (K3). */
  combatantId: Id | null;
  setCombatantId: (id: Id | null) => void;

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
  combatantId: null,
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
};

export const useUi = create<UiState>()((set, get) => ({
  phase: 'prepare',
  setPhase: (phase) => set({ phase, peekId: null }),

  campaignId: null,
  openCampaign: (id) => set({ ...campaignReset, campaignId: id }),
  closeCampaign: () => set({ ...campaignReset, campaignId: null }),

  sessionId: null,
  setSessionId: (sessionId) => set({ sessionId, planSceneId: null }),
  planSceneId: null,
  setPlanSceneId: (planSceneId) => set({ planSceneId }),
  prepareView: 'world',
  setPrepareView: (prepareView) => set({ prepareView, peekId: null }),

  peekId: null,
  closePeek: () => set({ peekId: null }),

  combatantId: null,
  setCombatantId: (combatantId) => set({ combatantId }),

  rolls: [],
  addRoll: (result) => set({ rolls: [result, ...get().rolls].slice(0, DICE_HISTORY_LIMIT) }),

  entryId: null,
  back: [],
  forward: [],
  openEntry: (id) => {
    const { entryId, back, recent, phase, prepareView } = get();
    // At the table, in the recap and while planning a session an entry opens in detail level "compact",
    // next to what is going on (no switch to the world).
    if (phase !== 'prepare' || prepareView === 'session') {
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

  playerTab: 'character',
  setPlayerTab: (playerTab) => set({ playerTab, entryId: null, back: [], forward: [] }),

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
