import { create } from 'zustand';

interface SaveStatus {
  /** ISO time of the last successful write to the database. */
  savedAt?: string;
  error?: string;
  markSaved: () => void;
  markError: (message: string) => void;
}

/** Feeds the "Gespeichert ✓ hh:mm" hint in the header (G4). */
export const useSaveStatus = create<SaveStatus>()((set) => ({
  savedAt: undefined,
  error: undefined,
  markSaved: () => set({ savedAt: new Date().toISOString(), error: undefined }),
  markError: (message) => set({ error: message }),
}));

/** Runs a database write and reports it to the save hint. */
export async function saving<T>(write: () => Promise<T>): Promise<T> {
  try {
    const result = await write();
    useSaveStatus.getState().markSaved();
    return result;
  } catch (error) {
    useSaveStatus.getState().markError(error instanceof Error ? error.message : String(error));
    throw error;
  }
}
