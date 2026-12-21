import type { BlockDef, EntryTypeTemplate } from '../profiles/types';
import type { BlockValue, BlockValues } from './types';

/** Empty value for a block of the template. */
export function emptyBlockValue(def: BlockDef): BlockValue {
  switch (def.kind) {
    case 'values':
      return { kind: 'values', items: (def.items ?? []).map((i) => ({ key: i.key, value: '' })) };
    case 'resources':
      return { kind: 'resources', items: (def.items ?? []).map((i) => ({ key: i.key, current: 0, max: 0 })) };
    case 'conditions':
      return { kind: 'conditions', items: [] };
    case 'abilities':
      return { kind: 'abilities', items: [] };
    case 'counters':
      return { kind: 'counters', items: [] };
    case 'text':
      return { kind: 'text', value: '' };
  }
}

export function emptyBlocks(template: EntryTypeTemplate | undefined): BlockValues {
  const blocks: BlockValues = {};
  for (const def of template?.blocks ?? []) blocks[def.key] = emptyBlockValue(def);
  return blocks;
}

/**
 * The value of a block as the template expects it. A missing block or one of another kind
 * (e.g. after changing the type) yields an empty value; fixed items of the template are
 * always present, in template order, followed by any extra items.
 */
export function blockValueFor(blocks: BlockValues, def: BlockDef): BlockValue {
  const stored = blocks[def.key];
  if (!stored || stored.kind !== def.kind) return emptyBlockValue(def);
  if ((stored.kind === 'values' || stored.kind === 'resources') && def.items?.length) {
    const empty = emptyBlockValue(def) as typeof stored;
    const byKey = new Map(stored.items.map((i) => [i.key, i]));
    const fixed = empty.items.map((i) => byKey.get(i.key) ?? i);
    const fixedKeys = new Set(def.items.map((i) => i.key));
    const extra = stored.items.filter((i) => !fixedKeys.has(i.key));
    return { ...stored, items: [...fixed, ...extra] } as BlockValue;
  }
  return stored;
}

/** True if a block holds nothing worth showing (empty blocks are hidden in card and compact). */
export function isBlockEmpty(value: BlockValue): boolean {
  switch (value.kind) {
    case 'values':
      return value.items.every((i) => String(i.value).trim() === '');
    case 'resources':
      return value.items.every((i) => i.max === 0 && i.current === 0);
    case 'text':
      return value.value.trim() === '';
    default:
      return value.items.length === 0;
  }
}

/** "+3", "−1", "0" for modifiers. */
export function formatModifier(value: number | string): string {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || String(value).trim() === '') return String(value);
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return '0';
}

/** A part (Wilderfeast) is broken once its durability with a maximum is down to 0. */
export function isBroken(item: { current: number; max: number }): boolean {
  return item.max > 0 && item.current <= 0;
}
