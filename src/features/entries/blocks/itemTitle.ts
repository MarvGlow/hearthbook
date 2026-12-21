import type { BlockItemDef, LocalizedText } from '../../../core/profiles/types';

/** Hover text of a fixed item: its full name and, if the profile has one, a short hint or calculation. */
export function itemTitle(itemDef: BlockItemDef | undefined, lt: (text: LocalizedText | undefined) => string): string | undefined {
  if (!itemDef) return undefined;
  const name = lt(itemDef.label);
  return itemDef.hint ? `${name}: ${lt(itemDef.hint)}` : name;
}
