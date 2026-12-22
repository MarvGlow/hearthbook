import { blockValueFor, formatModifier } from '../../core/model/blocks';
import type { Entry } from '../../core/model/types';
import type { EntryTypeTemplate, LocalizedText } from '../../core/profiles/types';

/**
 * T3: the quick stats of a player character for the party panel, e.g. ["RK 15", "TP 18/24", "PW 14"].
 * Keys come from the template's `quickStats` (item keys of values or resources blocks).
 */
export function quickStatTexts(
  entry: Pick<Entry, 'blocks' | 'pc'>,
  template: EntryTypeTemplate | undefined,
  lt: (text: LocalizedText | undefined) => string,
): string[] {
  const keys = entry.pc?.quickStats?.length ? entry.pc.quickStats : (template?.quickStats ?? []);
  return statTexts(entry, template, keys, lt);
}

/** The items with these keys as short texts; empty ones are left out. */
export function statTexts(
  entry: Pick<Entry, 'blocks'>,
  template: EntryTypeTemplate | undefined,
  keys: string[],
  lt: (text: LocalizedText | undefined) => string,
): string[] {
  if (!template) return [];
  const out: string[] = [];
  for (const key of keys) {
    for (const def of template.blocks) {
      const itemDef = def.items?.find((i) => i.key === key);
      if (!itemDef) continue;
      const name = lt(itemDef.short ?? itemDef.label);
      const value = blockValueFor(entry.blocks, def);
      if (value.kind === 'values') {
        const item = value.items.find((i) => i.key === key);
        if (item && String(item.value).trim() !== '') {
          out.push(`${name} ${itemDef.format === 'modifier' ? formatModifier(item.value) : String(item.value)}`);
        }
      } else if (value.kind === 'resources') {
        const item = value.items.find((i) => i.key === key);
        if (item && (item.max || item.current)) {
          out.push(`${name} ${item.current === item.max ? item.max : `${item.current}/${item.max}`}`);
        }
      }
      break;
    }
  }
  return out;
}
