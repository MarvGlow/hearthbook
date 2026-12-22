import type { Id } from '../../core/model/types';
import { useUi } from '../../core/ui/store';

/** "Voll öffnen": leaves the table for the entry in "Vorbereiten", always in detail level "full". */
export function openEntryFull(id: Id): void {
  const ui = useUi.getState();
  ui.setPhase('prepare');
  ui.setPrepareView('world');
  ui.setDetailLevel('full');
  ui.openEntry(id);
}
