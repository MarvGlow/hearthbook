import { cryptoDie, parseAmount, parseFormula, range, rollAmount, rollTerms, type DieRoller } from '../dice/dice';
import type { Id, RandomTable, TableItemHint } from '../model/types';
import { localize } from '../profiles/registry';
import type { SystemProfile } from '../profiles/types';

/**
 * Random tables (ZG1). A table is only a list of texts to roll on; it knows no rules (X3).
 * References to other tables are stored by id ("{{table:<id>}}") and written as "[Name]" while editing.
 */
export const PROFILE_TABLE_PREFIX = 'profile:';

const TABLE_REF = /\{\{table:([^}\s]+)\}\}/g;
const REF_OR_BRACKET = /\{\{table:([^}\s]+)\}\}|\[([^[\]\n]+)\]/g;

/** A chain of references longer than this is a circle. */
const MAX_DEPTH = 8;

export function tableRef(id: Id): string {
  return `{{table:${id}}}`;
}

export function isProfileTable(id: Id): boolean {
  return id.startsWith(PROFILE_TABLE_PREFIX);
}

/** The profile's tables in one language, in the same shape as the user's own tables. */
export function profileTables(profile: SystemProfile | undefined, language: string): RandomTable[] {
  const text = (value: Parameters<typeof localize>[0]) => localize(value, language);
  return (profile?.tables ?? []).map((table) => ({
    id: PROFILE_TABLE_PREFIX + table.key,
    name: text(table.name),
    ...(table.dice ? { dice: table.dice } : {}),
    rows: table.rows.map(({ text: rowText, item, ...rest }, index) => ({
      ...rest,
      id: String(index),
      text: text(rowText).replace(TABLE_REF, (_marker, key: string) => tableRef(PROFILE_TABLE_PREFIX + key)),
      ...(item
        ? {
            item: {
              ...(item.name ? { name: text(item.name) } : {}),
              ...(item.summary ? { summary: text(item.summary) } : {}),
              ...(item.values
                ? { values: Object.fromEntries(Object.entries(item.values).map(([k, v]) => [k, text(v)])) }
                : {}),
            },
          }
        : {}),
    })),
    createdAt: '',
    updatedAt: '',
  }));
}

export function referencedTables(table: Pick<RandomTable, 'rows'>): Id[] {
  return [...new Set(table.rows.flatMap((row) => [...row.text.matchAll(TABLE_REF)].map((m) => m[1] as Id)))];
}

/** The given ids and every table they lead to, as far as `lookup` knows them. */
export function withReferenced(ids: readonly Id[], lookup: TableLookup): RandomTable[] {
  const found = new Map<Id, RandomTable>();
  const visit = (id: Id) => {
    const table = found.has(id) ? undefined : lookup(id);
    if (!table) return;
    found.set(id, table);
    referencedTables(table).forEach(visit);
  };
  ids.forEach(visit);
  return [...found.values()];
}

export function remapTableRefs(text: string, map: ReadonlyMap<Id, Id>): string {
  return text.replace(TABLE_REF, (marker, id: string) => {
    const next = map.get(id);
    return next ? tableRef(next) : marker;
  });
}

/** Replaces references to a deleted table with its last name as plain text. */
export function unlinkTable(text: string, id: Id, name: string): string {
  return text.split(tableRef(id)).join(name);
}

// --- Editing ---

/** Stored text → "[Name]" for every reference. */
export function toEditableRow(text: string, lookup: TableLookup): string {
  return text.replace(TABLE_REF, (marker, id: string) => {
    const table = lookup(id);
    return table ? `[${table.name}]` : marker;
  });
}

/**
 * "[Name]" → reference by id. Dice such as "[2W6]" win over a table of that name; for equal names a table
 * the text already pointed to (`before`) wins, then the order of `tables`. Unknown names stay as they are.
 */
export function fromEditableRow(text: string, before: string, tables: readonly RandomTable[]): string {
  const known = new Set(referencedTables({ rows: [{ id: '', text: before }] }));
  const ordered = [...tables.filter((t) => known.has(t.id)), ...tables];
  return text.replace(REF_OR_BRACKET, (whole, ref: string | undefined, inner: string | undefined) => {
    if (ref !== undefined || inner === undefined || parseAmount(inner)) return whole;
    const wanted = inner.trim().toLowerCase();
    const table = ordered.find((t) => t.name.trim().toLowerCase() === wanted);
    return table ? tableRef(table.id) : whole;
  });
}

/** Names in brackets that are neither dice nor a known table, to point out typing errors. */
export function unknownBrackets(text: string): string[] {
  return [...text.matchAll(REF_OR_BRACKET)].flatMap((m) => (m[2] !== undefined && !parseAmount(m[2]) ? [m[2]] : []));
}

/**
 * One result per line. In a table with dice a line may start with its numbers: "1–3 Text", "4: Text".
 * Lines without numbers follow on from the last number.
 */
export function parseRows(text: string, dice: string | undefined, after = 0): Omit<RandomTable['rows'][number], 'id'>[] {
  let last = after;
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      if (!dice) return { text: line };
      const match = /^(\d+)(?:\s*[-–—]\s*(\d+))?(?:\s*[:.)]\s*|\s+)(\S.*)$/.exec(line);
      // "00" is the 100 of a W100.
      const number = (digits: string) => (/^00$/.test(digits) ? 100 : Number.parseInt(digits, 10));
      const from = match?.[1] ? number(match[1]) : last + 1;
      const to = match?.[2] ? number(match[2]) : from;
      last = Math.max(from, to);
      return { text: match?.[3] ?? line, from, ...(to !== from ? { to } : {}) };
    });
}

export interface Coverage {
  /** Numbers the dice can show that no row covers. */
  missing: number[];
  /** Numbers covered by more than one row. */
  double: number[];
}

/** Checks the number ranges of a table with dice; null for tables with weights. */
export function coverage(table: Pick<RandomTable, 'dice' | 'rows'>): Coverage | null {
  const terms = table.dice ? parseFormula(table.dice) : null;
  if (!terms) return null;
  const { min, max } = range(terms);
  const out: Coverage = { missing: [], double: [] };
  for (let n = min; n <= max; n++) {
    const rows = table.rows.filter((row) => covers(row, n)).length;
    if (rows === 0) out.missing.push(n);
    if (rows > 1) out.double.push(n);
  }
  return out;
}

/** [1, 2, 3, 7] → "1–3, 7" */
export function formatNumbers(numbers: readonly number[]): string {
  const parts: [number, number][] = [];
  for (const n of numbers) {
    const last = parts.at(-1);
    if (last && last[1] === n - 1) last[1] = n;
    else parts.push([n, n]);
  }
  return parts.map(([a, b]) => (a === b ? String(a) : `${a}–${b}`)).join(', ');
}

function covers(row: { from?: number; to?: number }, n: number): boolean {
  return row.from !== undefined && n >= row.from && n <= (row.to ?? row.from);
}

// --- Rolling ---

export type TableLookup = (id: Id) => RandomTable | undefined;

export interface RollContext {
  lookup: TableLookup;
  language: string;
  die?: DieRoller;
}

export interface TableRoll {
  tableId: Id;
  /** Empty if the dice hit a number no row covers, or the table has no rows. */
  text: string;
  /** Number rolled on a table with dice. */
  rolled?: number;
  item?: TableItemHint;
}

export function rollTable(table: RandomTable, context: RollContext): TableRoll {
  return rollAt(table, context, 0);
}

function rollAt(table: RandomTable, context: RollContext, depth: number): TableRoll {
  const die = context.die ?? cryptoDie;
  const { row, rolled } = pickRow(table, die);
  const base = { tableId: table.id, ...(rolled !== undefined ? { rolled } : {}) };
  if (!row) return { ...base, text: '' };
  let item = row.item;
  const text = row.text
    .replace(REF_OR_BRACKET, (whole, ref: string | undefined, inner: string | undefined) => {
      if (inner !== undefined) {
        const amount = parseAmount(inner);
        return amount ? rollAmount(amount, die).toLocaleString(context.language) : whole;
      }
      const next = ref === undefined ? undefined : context.lookup(ref);
      // A deleted table, or tables that point at each other in a circle.
      if (!next || depth >= MAX_DEPTH) return '…';
      const nested = rollAt(next, context, depth + 1);
      item ??= nested.item;
      return nested.text;
    })
    .trim();
  return { ...base, text, ...(item ? { item } : {}) };
}

function pickRow(table: RandomTable, die: DieRoller): { row?: RandomTable['rows'][number]; rolled?: number } {
  const terms = table.dice ? parseFormula(table.dice) : null;
  if (terms) {
    const rolled = rollTerms('', terms, die).total;
    return { row: table.rows.find((row) => covers(row, rolled)), rolled };
  }
  const weightOf = (row: { weight?: number }) => Math.max(0, Math.floor(row.weight ?? 1));
  const total = table.rows.reduce((sum, row) => sum + weightOf(row), 0);
  if (total < 1) return {};
  let left = die(total);
  for (const row of table.rows) {
    left -= weightOf(row);
    if (left <= 0) return { row };
  }
  return {};
}
