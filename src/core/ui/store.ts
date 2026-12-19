import { create } from 'zustand';

export const PHASES = ['prepare', 'table', 'recap'] as const;
export type Phase = (typeof PHASES)[number];

interface UiState {
  phase: Phase;
  setPhase: (phase: Phase) => void;
}

export const useUi = create<UiState>()((set) => ({
  phase: 'prepare',
  setPhase: (phase) => set({ phase }),
}));
