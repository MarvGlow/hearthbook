import { plainText } from '../../core/links/richText';
import { blockValueFor, formatModifier } from '../../core/model/blocks';
import type { Entry, Id } from '../../core/model/types';
import type { EntryTypeTemplate, LocalizedText } from '../../core/profiles/types';

/**
 * The 1–2 key facts of an entry for detail level "card" (I6), e.g. "HG 3" or "Anna · Waldläuferin 3".
 * `nameOf` gives the names of linked entries.
 * Keys come from the template: pc fields, item keys of values/resources or text block keys.
 */
export function cardFieldTexts(
  entry: Pick<Entry, 'blocks' | 'pc'> & { status?: string },
  template: EntryTypeTemplate | undefined,
  lt: (text: LocalizedText | undefined) => string,
  nameOf: (id: Id) => string | undefined = () => undefined,
): string[] {
  if (!template) return [];
  const out: string[] = [];
  for (const key of template.cardFields) {
    if (key === 'playerName' || key === 'classLevel') {
      const value = entry.pc?.[key]?.trim();
      if (value) out.push(value);
      continue;
    }
    if (key === 'status') {
      if (entry.status?.trim()) out.push(entry.status.trim());
      continue;
    }
    const block = template.blocks.find((b) => b.key === key);
    if (block) {
      const value = blockValueFor(entry.blocks, block);
      if (value.kind === 'text' && value.value.trim()) out.push(shorten(plainText(value.value.trim(), nameOf)));
      continue;
    }
    for (const def of template.blocks) {
      const itemDef = def.items?.find((i) => i.key === key);
      if (!itemDef) continue;
      const value = blockValueFor(entry.blocks, def);
      const short = itemDef.short ? `${lt(itemDef.short)} ` : '';
      if (value.kind === 'values') {
        const item = value.items.find((i) => i.key === key);
        if (item && String(item.value).trim() !== '') {
          const shown = itemDef.format === 'modifier' ? formatModifier(item.value) : String(item.value);
          out.push(`${short}${shown}`);
        }
      } else if (value.kind === 'resources') {
        const item = value.items.find((i) => i.key === key);
        if (item && item.max) out.push(`${short}${item.max}`);
      }
      break;
    }
  }
  return out;
}

function shorten(text: string, max = 40): string {
  const line = text.split('\n')[0] ?? '';
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
