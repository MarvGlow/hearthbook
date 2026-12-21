import { cryptoDie, parseAmount, rollAmount } from '../dice/dice';
import type { TableItemHint } from '../model/types';
import type { LootGeneratorDef, LootLineDef, NpcGeneratorDef } from '../profiles/types';
import { PROFILE_TABLE_PREFIX, rollTable, type RollContext, type TableRoll } from './tables';

/** Generators (ZG2, ZG3) only put rolls on random tables together; which tables is up to the profile. */
export interface LootLine extends TableRoll {
  id: number;
  money: boolean;
}

function rollKey(key: string, context: RollContext): TableRoll {
  const id = PROFILE_TABLE_PREFIX + key;
  const table = context.lookup(id);
  return table ? rollTable(table, context) : { tableId: id, text: '' };
}

/** How often a find that is already there is rolled again. */
const REPEAT_TRIES = 5;

export function rollLoot(def: LootGeneratorDef, variantKey: string, context: RollContext): LootLine[] {
  const die = context.die ?? cryptoDie;
  const variant = def.variants.find((v) => v.key === variantKey) ?? def.variants[0];
  const seen = new Set<string>();
  const rollNew = (line: LootLineDef) => {
    let roll = rollKey(line.table, context);
    for (let i = 0; !line.money && seen.has(roll.text) && i < REPEAT_TRIES; i++) roll = rollKey(line.table, context);
    seen.add(roll.text);
    return { ...roll, money: line.money === true };
  };
  const rolls = (variant?.lines ?? []).flatMap((line) => {
    if (line.chance !== undefined && die(100) > line.chance) return [];
    const amount = line.times ? parseAmount(line.times) : null;
    const times = amount ? rollAmount(amount, die) : Number(line.times ?? 1);
    return Array.from({ length: times }, () => rollNew(line));
  });
  return rolls.filter((roll) => roll.text).map((roll, id) => ({ ...roll, id }));
}

export interface NpcResult {
  /** Variant the names came from (chosen or picked at random). */
  variantKey?: string;
  /** Rolled text by field key. */
  values: Record<string, string>;
}

function npcTable(def: NpcGeneratorDef, fieldKey: string, variantKey: string | undefined): string | undefined {
  const variant = def.variants?.find((v) => v.key === variantKey);
  return variant?.tables[fieldKey] ?? def.fields.find((f) => f.key === fieldKey)?.table;
}

/** Without a variant one is picked at random. */
export function rollNpc(def: NpcGeneratorDef, variantKey: string | undefined, context: RollContext): NpcResult {
  const variants = def.variants ?? [];
  const key = variantKey || (variants.length ? variants[(context.die ?? cryptoDie)(variants.length) - 1]?.key : undefined);
  const result: NpcResult = { values: {}, ...(key ? { variantKey: key } : {}) };
  return def.fields.reduce((npc, field) => rerollNpcField(def, npc, field.key, context), result);
}

export function rerollNpcField(def: NpcGeneratorDef, npc: NpcResult, fieldKey: string, context: RollContext): NpcResult {
  const table = npcTable(def, fieldKey, npc.variantKey);
  return table ? { ...npc, values: { ...npc.values, [fieldKey]: rollKey(table, context).text } } : npc;
}

const NAME_LIMIT = 80;

/**
 * Name and short text of an item made from a result. Without a hint the name ends where the
 * explanation begins: "Silberring (25 GM)" → "Silberring".
 */
export function itemFromResult(text: string, hint?: TableItemHint): { name: string; summary: string } {
  if (hint?.name) return { name: hint.name, summary: hint.summary ?? (text === hint.name ? '' : text) };
  const short = text.split(/\s+\(|:\s|;\s|\s[–—]\s|,\s|\n/)[0]?.trim() || text;
  const name = short.length > NAME_LIMIT ? `${short.slice(0, NAME_LIMIT - 1).trimEnd()}…` : short;
  return { name, summary: hint?.summary ?? (name === text ? '' : text) };
}
