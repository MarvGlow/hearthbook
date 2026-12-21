import cthulhu from '../../profiles/cthulhu.json';
import custom from '../../profiles/custom.json';
import dnd2014 from '../../profiles/dnd-2014.json';
import dnd2024 from '../../profiles/dnd-2024.json';
import pf2e from '../../profiles/pf2e.json';
import wilderfeast from '../../profiles/wilderfeast.json';
import type { BlockDef, EntryTypeTemplate, LocalizedText, SystemProfile } from './types';

/** Profiles that ship with the app (docs/PROFILE.md). Imported profiles come later (R9). */
export const BUNDLED_PROFILES: SystemProfile[] = [
  dnd2024 as SystemProfile,
  dnd2014 as SystemProfile,
  pf2e as SystemProfile,
  cthulhu as SystemProfile,
  wilderfeast as SystemProfile,
  custom as SystemProfile,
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
  const valueKey = profile.turnModel.valueKey;
  if (profile.turnModel.kind === 'fixed') {
    for (const type of ['player-character', 'creature']) {
      const template = profile.types.find((t) => t.type === type);
      const found = template?.blocks.some((b) => b.kind === 'values' && b.items?.some((i) => i.key === valueKey));
      if (!found) problems.push(`${type}: turn model value ${valueKey ?? '?'} missing`);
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
