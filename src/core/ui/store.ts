import { create } from 'zustand';
import type { DetailLevel, Id } from '../model/types';

export const PHASES = ['prepare', 'table', 'recap'] as const;
export type Phase = (typeof PHASES)[number];

export type SidebarTab = 'world' | 'archive' | 'library';

const HISTORY_LIMIT = 50;
export const RECENT_LIMIT = 12;

interface UiState {
  phase: Phase;
  setPhase: (phase: Phase) => void;

  /** Open campaign; null shows the start screen. */
  campaignId: Id | null;
  openCampaign: (id: Id) => void;
  closeCampaign: () => void;

  /** Entry in the middle column, with back/forward history (G6). */
  entryId: Id | null;
  back: Id[];
  forward: Id[];
  openEntry: (id: Id) => void;
  goBack: () => void;
  goForward: () => void;
  /** Drops an entry from the history, e.g. after deleting it. */
  forgetEntry: (id: Id) => void;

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
}

const campaignReset = {
  entryId: null,
  back: [],
  forward: [],
  recent: [],
  phase: 'prepare' as Phase,
  sidebarTab: 'world' as SidebarTab,
  searchOpen: false,
  newEntryOpen: false,
};

export const useUi = create<UiState>()((set, get) => ({
  phase: 'prepare',
  setPhase: (phase) => set({ phase }),

  campaignId: null,
  openCampaign: (id) => set({ ...campaignReset, campaignId: id }),
  closeCampaign: () => set({ ...campaignReset, campaignId: null }),

  entryId: null,
  back: [],
  forward: [],
  openEntry: (id) => {
    const { entryId, back, recent } = get();
    if (id === entryId) return;
    set({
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
    set({ entryId: previous, back: back.slice(0, -1), forward: entryId ? [entryId, ...forward] : forward });
  },
  goForward: () => {
    const { entryId, back, forward } = get();
    const next = forward[0];
    if (!next) return;
    set({ entryId: next, forward: forward.slice(1), back: entryId ? [...back, entryId] : back });
  },
  forgetEntry: (id) => {
    const { entryId, back, forward, recent } = get();
    set({
      entryId: entryId === id ? null : entryId,
      back: back.filter((b) => b !== id),
      forward: forward.filter((f) => f !== id),
      recent: recent.filter((r) => r !== id),
    });
  },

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
}));
