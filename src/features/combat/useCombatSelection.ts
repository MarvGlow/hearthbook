import type { Combat, Combatant } from '../../core/model/types';
import { useUi } from '../../core/ui/store';

/** The combatant shown in the middle: the tapped one, otherwise the one whose turn it is. */
export function useSelectedCombatant(combat: Combat | undefined): Combatant | undefined {
  const selectedId = useUi((s) => s.combatantId);
  const hidden = useUi((s) => s.combatantHidden);
  if (!combat || hidden) return undefined;
  const active = combat.turnModel === 'free' ? undefined : combat.combatants[combat.activeIndex];
  return combat.combatants.find((c) => c.id === selectedId) ?? active;
}
