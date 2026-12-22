import type { Id } from '../../core/model/types';

/** Where an entry was let go, in window coordinates. */
export interface DropPoint {
  x: number;
  y: number;
}

type Place = (entryId: Id, at: DropPoint | null) => void;

let current: Place | null = null;

/** The open board takes entries from the list next to it, which lies in another column. Returns the clean-up. */
export function registerBoard(place: Place): () => void {
  current = place;
  return () => {
    if (current === place) current = null;
  };
}

/** Puts an entry on the open board; without a point it finds a free place in the middle. */
export const placeOnBoard: Place = (entryId, at) => current?.(entryId, at);
