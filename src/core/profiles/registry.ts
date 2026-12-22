import cthulhu from '../../profiles/cthulhu.json';
import custom from '../../profiles/custom.json';
import dnd2014 from '../../profiles/dnd-2014.json';
import dnd2024 from '../../profiles/dnd-2024.json';
import pf2e from '../../profiles/pf2e.json';
import wilderfeast from '../../profiles/wilderfeast.json';
import cthulhuTables from '../../profiles/tables/cthulhu.json';
import dndTables from '../../profiles/tables/dnd.json';
import fantasyTables from '../../profiles/tables/fantasy.json';
import generalTables from '../../profiles/tables/general.json';
import pf2eTables from '../../profiles/tables/pf2e.json';
import wilderfeastTables from '../../profiles/tables/wilderfeast.json';
import type { BlockDef, EntryTypeTemplate, GeneratorsDef, LocalizedText, LootGeneratorDef, NpcGeneratorDef, ProfileTable, SystemProfile } from './types';

/** Random tables and generators in a file of their own, so systems can share them (stage 6). */
interface TableSet {
  tables: ProfileTable[];
  generators: GeneratorsDef;
}

function withTables(profile: unknown, ...sets: unknown[]): SystemProfile {
  const all = sets as TableSet[];
  return {
    ...(profile as SystemProfile),
    tables: all.flatMap((set) => set.tables),
    generators: Object.assign({}, ...all.map((set) => set.generators)) as GeneratorsDef,
  };
}

/** Profiles that ship with the app (docs/PROFILE.md). Imported profiles come later (R9). */
export const BUNDLED_PROFILES: SystemProfile[] = [
  withTables(dnd2024, dndTables, fantasyTables),
  withTables(dnd2014, dndTables, fantasyTables),
  withTables(pf2e, pf2eTables, fantasyTables),
  withTables(cthulhu, cthulhuTables),
  withTables(wilderfeast, wilderfeastTables),
  withTables(custom, generalTables, fantasyTables),
];

export function getProfile(id: string): SystemProfile | undefined {
  return BUNDLED_PROFILES.find((p) => p.id === id);
}

export function hasProfile(id: string): boolean {
  return getProfile(id) !== undefined;
}

/** Picks the text for a language, falling back to German, then to any text. */
export function localize(text: LocalizedText | undefined, language: string): string {
  if (text === undefined) return '';
  if (typeof text === 'string') return text;
  return text[language] ?? text.de ?? Object.values(text)[0] ?? '';
}

export function getTemplate(profile: SystemProfile | undefined, type: string): EntryTypeTemplate | undefined {
  return profile?.types.find((t) => t.type === type);
}

export function getBlockDef(template: EntryTypeTemplate | undefined, key: string): BlockDef | undefined {
  return template?.blocks.find((b) => b.key === key);
}

/** "actions:2" → { key: "actions", limit: 2 } */
export function parseLevelKey(raw: string): { key: string; limit?: number } {
  const [key, limit] = raw.split(':');
  const n = limit === undefined ? undefined : Number.parseInt(limit, 10);
  return { key: key ?? raw, limit: n !== undefined && Number.isFinite(n) ? n : undefined };
}

export const PC_FIELDS = ['playerName', 'classLevel'] as const;
/** Card field for the status of an entry (stage 5, e.g. a clue "gefunden"). */
export const STATUS_FIELD = 'status';

/** Checks that a profile only refers to blocks it defines. Returns readable problems, empty if fine. */
export function validateProfile(profile: SystemProfile): string[] {
  const problems: string[] = [];
  const types = new Set<string>();
  for (const template of profile.types) {
    if (types.has(template.type)) problems.push(`${template.type}: duplicate type`);
    types.add(template.type);
    const blockKeys = new Set<string>();
    for (const block of template.blocks) {
      if (blockKeys.has(block.key)) problems.push(`${template.type}: duplicate block ${block.key}`);
      blockKeys.add(block.key);
    }
    const itemKeys = new Set(template.blocks.flatMap((b) => (b.items ?? []).map((i) => i.key)));
    for (const raw of [...template.compact, ...template.full]) {
      const { key } = parseLevelKey(raw);
      if (!blockKeys.has(key)) problems.push(`${template.type}: unknown block ${key}`);
    }
    for (const key of template.cardFields) {
      const known =
        (PC_FIELDS as readonly string[]).includes(key) || key === STATUS_FIELD || itemKeys.has(key) || blockKeys.has(key);
      if (!known) problems.push(`${template.type}: unknown card field ${key}`);
    }
    for (const key of template.characterCard ?? []) {
      if (!blockKeys.has(key)) problems.push(`${template.type}: unknown character card block ${key}`);
    }
    for (const key of template.quickStats ?? []) {
      if (!itemKeys.has(key)) problems.push(`${template.type}: unknown quick stat ${key}`);
    }
  }
  const allItems = new Set(profile.types.flatMap((t) => t.blocks.flatMap((b) => (b.items ?? []).map((i) => i.key))));
  for (const key of profile.combat?.rowStats ?? []) {
    if (!allItems.has(key)) problems.push(`combat: unknown row stat ${key}`);
  }
  const valueKey = profile.turnModel.valueKey;
  if (profile.turnModel.kind === 'fixed') {
    for (const type of ['player-character', 'creature']) {
      const template = profile.types.find((t) => t.type === type);
      const found = template?.blocks.some((b) => b.kind === 'values' && b.items?.some((i) => i.key === valueKey));
      if (!found) problems.push(`${type}: turn model value ${valueKey ?? '?'} missing`);
    }
  }
  problems.push(...tableProblems(profile));
  return problems;
}

/** Every table a generator of the profile uses, for checking the profile. */
function generatorTableKeys(loot: LootGeneratorDef | undefined, npc: NpcGeneratorDef | undefined): string[] {
  return [
    ...(loot?.variants.flatMap((v) => v.lines.map((l) => l.table)) ?? []),
    ...(npc?.fields.map((f) => f.table) ?? []),
    ...(npc?.variants?.flatMap((v) => Object.values(v.tables)) ?? []),
  ];
}

function tableProblems(profile: SystemProfile): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const table of profile.tables ?? []) {
    if (keys.has(table.key)) problems.push(`table ${table.key}: duplicate`);
    keys.add(table.key);
  }
  for (const key of generatorTableKeys(profile.generators?.loot, profile.generators?.npc)) {
    if (!keys.has(key)) problems.push(`generator: unknown table ${key}`);
  }
  const itemKeys = new Set(getTemplate(profile, 'item')?.blocks.flatMap((b) => (b.items ?? []).map((i) => i.key)) ?? []);
  for (const table of profile.tables ?? []) {
    for (const row of table.rows) {
      const texts = typeof row.text === 'string' ? [row.text] : Object.values(row.text);
      for (const match of texts.join(' ').matchAll(/\{\{table:([^}\s]+)\}\}/g)) {
        if (!keys.has(match[1] ?? '')) problems.push(`table ${table.key}: unknown table ${match[1]}`);
      }
      for (const key of Object.keys(row.item?.values ?? {})) {
        if (!itemKeys.has(key)) problems.push(`table ${table.key}: unknown item value ${key}`);
      }
    }
  }
  return problems;
}

/** Label of an entry type, e.g. "Kreatur"; unknown types show their key. */
export function typeLabel(profile: SystemProfile | undefined, type: string | undefined, language: string): string {
  if (!type) return '';
  const template = getTemplate(profile, type);
  return template ? localize(template.label, language) : type;
}
