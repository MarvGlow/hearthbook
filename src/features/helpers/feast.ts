import { blockValueFor } from '../../core/model/blocks';
import type { Entry } from '../../core/model/types';
import { getTemplate, localize } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';

/**
 * Helper "feast-wilderfeast" (R7): compares a monster with a Wilder. For every values block both
 * templates share (styles, skills), items are matched by their key or, for freely named items,
 * by their name; the monster's higher levels are marked. Traits only the monster has are listed.
 */
export interface FeastRow {
  name: string;
  monster: number | undefined;
  wilder: number | undefined;
  /** The monster has more levels than the Wilder. */
  monsterAhead: boolean;
}

export interface FeastGroup {
  key: string;
  label: string;
  rows: FeastRow[];
}

export interface FeastComparison {
  groups: FeastGroup[];
  /** Traits (abilities) of the monster the Wilder has nothing of the same name for. */
  monsterOnlyTraits: string[];
}

type FeastEntry = Pick<Entry, 'type' | 'blocks'>;

function toNumber(value: number | string | undefined): number | undefined {
  if (value === undefined || String(value).trim() === '') return undefined;
  const match = /[-−]?\d+/.exec(String(value));
  return match ? Number(match[0].replace('−', '-')) : undefined;
}

const norm = (s: string) => s.trim().toLocaleLowerCase();

export function compareFeast(
  monster: FeastEntry,
  wilder: FeastEntry,
  profile: SystemProfile | undefined,
  language: string,
): FeastComparison {
  const mTemplate = getTemplate(profile, monster.type);
  const wTemplate = getTemplate(profile, wilder.type);
  const groups: FeastGroup[] = [];
  for (const mDef of mTemplate?.blocks ?? []) {
    if (mDef.kind !== 'values') continue;
    const wDef = wTemplate?.blocks.find((b) => b.key === mDef.key && b.kind === 'values');
    if (!wDef) continue;
    const mValue = blockValueFor(monster.blocks, mDef);
    const wValue = blockValueFor(wilder.blocks, wDef);
    if (mValue.kind !== 'values' || wValue.kind !== 'values') continue;
    const labelOf = (item: { key: string; label?: string }, defItems = mDef.items) => {
      const fixed = defItems?.find((i) => i.key === item.key);
      return fixed ? localize(fixed.label, language) : (item.label ?? '');
    };
    const rows = new Map<string, FeastRow>();
    for (const item of mValue.items) {
      const name = labelOf(item);
      if (!name.trim()) continue;
      rows.set(norm(name), { name, monster: toNumber(item.value), wilder: undefined, monsterAhead: false });
    }
    for (const item of wValue.items) {
      const name = labelOf(item, wDef.items);
      if (!name.trim()) continue;
      const row = rows.get(norm(name)) ?? { name, monster: undefined, wilder: undefined, monsterAhead: false };
      row.wilder = toNumber(item.value);
      rows.set(norm(name), row);
    }
    // Fixed items neither side has filled in say nothing at the table.
    const list = [...rows.values()]
      .filter((row) => row.monster !== undefined || row.wilder !== undefined)
      .map((row) => ({ ...row, monsterAhead: (row.monster ?? 0) > (row.wilder ?? 0) }));
    if (list.length) groups.push({ key: mDef.key, label: localize(mDef.label, language), rows: list });
  }
  const traitNames = (entry: FeastEntry) =>
    Object.values(entry.blocks).flatMap((b) => (b.kind === 'abilities' ? b.items.map((i) => i.name) : []));
  const wilderTraits = new Set(traitNames(wilder).map(norm));
  const monsterOnlyTraits = traitNames(monster).filter((n) => n.trim() && !wilderTraits.has(norm(n)));
  return { groups, monsterOnlyTraits };
}
