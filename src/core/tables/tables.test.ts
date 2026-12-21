import { describe, expect, it } from 'vitest';
import type { DieRoller } from '../dice/dice';
import { parseAmount, rollAmount } from '../dice/dice';
import type { RandomTable } from '../model/types';
import { BUNDLED_PROFILES, getProfile } from '../profiles/registry';
import { itemFromResult, rerollNpcField, rollLoot, rollNpc } from './generators';
import {
  coverage,
  formatNumbers,
  fromEditableRow,
  parseRows,
  profileTables,
  rollTable,
  tableRef,
  toEditableRow,
  unknownBrackets,
} from './tables';

function table(id: string, rows: Partial<RandomTable['rows'][number]>[], extra: Partial<RandomTable> = {}): RandomTable {
  return {
    id,
    name: id,
    rows: rows.map((r, i) => ({ id: String(i), text: '', ...r })),
    createdAt: '',
    updatedAt: '',
    ...extra,
  };
}

const lookupIn = (...tables: RandomTable[]) => (id: string) => tables.find((t) => t.id === id);
/** Dice that show the given numbers one after the other. */
const fixed = (...numbers: number[]): DieRoller => () => numbers.shift() ?? 1;

describe('amounts', () => {
  it('reads a formula with a factor', () => {
    for (const text of ['2W6 × 10', '2d6x10', '2W6*10']) {
      expect(rollAmount(parseAmount(text)!, fixed(3, 4))).toBe(70);
    }
    expect(rollAmount(parseAmount('W4+1')!, fixed(2))).toBe(3);
  });
  it('refuses anything else', () => {
    for (const text of ['Edelsteine', '10', '2W6 ×', '× 10', '2W6 × 0', '']) expect(parseAmount(text)).toBeNull();
  });
});

describe('rolling on a table', () => {
  it('respects weights', () => {
    const t = table('t', [{ text: 'a', weight: 3 }, { text: 'b' }, { text: 'never', weight: 0 }]);
    const at = (n: number) => rollTable(t, { lookup: lookupIn(), language: 'de', die: fixed(n) }).text;
    expect([1, 2, 3, 4].map(at)).toEqual(['a', 'a', 'a', 'b']);
  });

  it('respects number ranges and reports gaps', () => {
    const t = table('t', [{ text: 'low', from: 1, to: 3 }, { text: 'six', from: 6 }], { dice: 'W6' });
    const at = (n: number) => rollTable(t, { lookup: lookupIn(), language: 'de', die: fixed(n) });
    expect(at(3)).toMatchObject({ text: 'low', rolled: 3 });
    expect(at(6).text).toBe('six');
    expect(at(5)).toMatchObject({ text: '', rolled: 5 });
    expect(coverage(t)).toEqual({ missing: [4, 5], double: [] });
  });

  it('rolls amounts and other tables inside a result', () => {
    const gems = table('gems', [{ text: 'Rubin', item: { values: { rarity: 'Selten' } } }]);
    const t = table('t', [{ text: `[2W6 × 100] GM und ${tableRef('gems')} [Notiz]` }]);
    const result = rollTable(t, { lookup: lookupIn(gems), language: 'de', die: fixed(1, 6, 6, 1) });
    expect(result.text).toBe('1.200 GM und Rubin [Notiz]');
    expect(result.item).toEqual({ values: { rarity: 'Selten' } });
  });

  it('stops when tables point at each other or a table is gone', () => {
    const a = table('a', [{ text: `a${tableRef('b')}` }]);
    const b = table('b', [{ text: `b${tableRef('a')}` }]);
    expect(rollTable(a, { lookup: lookupIn(a, b), language: 'de' }).text).toMatch(/^(ab)+a?…$/);
    expect(rollTable(a, { lookup: lookupIn(a), language: 'de' }).text).toBe('a…');
  });

  it('gives nothing for an empty table', () => {
    expect(rollTable(table('t', []), { lookup: lookupIn(), language: 'de' }).text).toBe('');
  });
});

describe('editing', () => {
  const gems = table('g1', [], { name: 'Edelsteine' });
  const other = table('g2', [], { name: 'Edelsteine' });

  it('writes references as names and stores ids', () => {
    const stored = fromEditableRow('[1W4] × [edelsteine] und [2W6]', '', [gems]);
    expect(stored).toBe(`[1W4] × ${tableRef('g1')} und [2W6]`);
    expect(toEditableRow(stored, lookupIn(gems))).toBe('[1W4] × [Edelsteine] und [2W6]');
  });
  it('keeps pointing to the same table when names are equal', () => {
    expect(fromEditableRow('[Edelsteine]!', tableRef('g2'), [gems, other])).toBe(`${tableRef('g2')}!`);
  });
  it('leaves unknown names alone and names them', () => {
    expect(fromEditableRow('[Foo]', '', [gems])).toBe('[Foo]');
    expect(unknownBrackets(`[Foo] [2W6] ${tableRef('g1')}`)).toEqual(['Foo']);
  });
  it('reads pasted lines', () => {
    expect(parseRows('Eins\n\n 3 Hühner ', undefined)).toEqual([{ text: 'Eins' }, { text: '3 Hühner' }]);
    expect(parseRows('01-05 Boot\n6: Netz\nohne Zahl\n96–00 Schatz', 'W100')).toEqual([
      { text: 'Boot', from: 1, to: 5 },
      { text: 'Netz', from: 6 },
      { text: 'ohne Zahl', from: 7 },
      { text: 'Schatz', from: 96, to: 100 },
    ]);
  });
  it('sums up numbers', () => expect(formatNumbers([1, 2, 3, 7])).toBe('1–3, 7'));
});

describe('items from results', () => {
  it('cuts the explanation off the name', () => {
    expect(itemFromResult('Silberring (15 GM)')).toEqual({ name: 'Silberring', summary: 'Silberring (15 GM)' });
    expect(itemFromResult('Seil')).toEqual({ name: 'Seil', summary: '' });
    expect(itemFromResult('x'.repeat(200)).name).toHaveLength(80);
  });
});

describe.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('generators of %s', (_id, profile) => {
  describe.each(['de', 'en'])('%s', (language) => {
    const tables = profileTables(profile, language);
    const context = { lookup: lookupIn(...tables), language };

    it('every row of every table gives a full text', () => {
      for (const t of tables) {
        for (const row of t.rows) {
          const text = rollTable({ ...t, rows: [row] }, context).text;
          expect(text, `${t.id}: ${row.text}`).not.toBe('');
          expect(text, `${t.id}: ${row.text}`).not.toMatch(/…|[[\]{}]/);
        }
      }
    });

    it('rolls loot for every choice', () => {
      const def = profile.generators!.loot!;
      for (const variant of def.variants) {
        // The highest chance roll that still counts: every line comes up at least once.
        const lines = rollLoot(def, variant.key, { ...context, die: () => 1 });
        expect(lines.length).toBeGreaterThanOrEqual(variant.lines.length);
      }
    });

    it('rolls a full person for every choice', () => {
      const def = profile.generators!.npc!;
      for (const key of [undefined, ...(def.variants ?? []).map((v) => v.key)]) {
        const npc = rollNpc(def, key, context);
        for (const field of def.fields) expect(npc.values[field.key]).toBeTruthy();
        if (key) expect(npc.variantKey).toBe(key);
      }
    });
  });
});

describe('npc generator', () => {
  it('rerolls one field and keeps the origin', () => {
    const profile = getProfile('dnd-2024')!;
    const def = profile.generators!.npc!;
    const context = { lookup: lookupIn(...profileTables(profile, 'de')), language: 'de' };
    const npc = rollNpc(def, 'orc', context);
    const next = rerollNpcField(def, npc, 'name', context);
    expect({ ...next.values, name: '' }).toEqual({ ...npc.values, name: '' });
    const first = profile.tables!.find((t) => t.key === 'first-orc')!.rows.map((r) => r.text);
    expect(first).toContain(next.values.name!.split(' ')[0]);
  });
});
