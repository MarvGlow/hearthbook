import type { BlockKind } from '../model/types';

/** Profile texts are either one string or one string per language ({ "de": …, "en": … }). */
export type LocalizedText = string | Record<string, string>;

export type ItemFormat = 'number' | 'modifier' | 'percent' | 'text';

export interface BlockItemDef {
  key: string;
  label: LocalizedText;
  short?: LocalizedText;
  format?: ItemFormat;
}

export interface BlockDef {
  key: string;
  kind: BlockKind;
  label: LocalizedText;
  /** Fixed items. Without items, the user names the items freely (profile "Eigenes"). */
  items?: BlockItemDef[];
  repeatable?: boolean;
}

export interface EntryTypeTemplate {
  type: string;
  label: LocalizedText;
  /** Keys for detail level "card": pc fields (playerName, classLevel) or item/block keys. */
  cardFields: string[];
  /** Block keys for "compact"; "actions:2" limits a list to its first two items. */
  compact: string[];
  /** Block keys for "full", in display order. */
  full: string[];
  blocks: BlockDef[];
  /** Player characters: item keys shown in the party panel (stage 2). */
  quickStats?: string[];
}

export interface GlossaryTerm {
  key: string;
  term: LocalizedText;
  short: LocalizedText;
  color?: 'style' | 'skill' | 'trait' | 'condition' | 'neutral';
}

export interface ConditionDef {
  key: string;
  label: LocalizedText;
  short: LocalizedText;
  maxLevel?: number;
}

export interface ActionCardDef {
  key: string;
  label: LocalizedText;
  short: LocalizedText;
  cost?: string;
}

export interface PoolDiceDef {
  poolDie: string;
  actionDice: string[];
  successOn: number;
}

export interface SystemProfile {
  id: string;
  name: string;
  version: string;
  formatVersion: 1;
  license?: { text: LocalizedText; url?: string };
  presets: { modules: string[]; accent: string };
  types: EntryTypeTemplate[];
  glossary: GlossaryTerm[];
  lists: { conditions: ConditionDef[]; actions?: ActionCardDef[] };
  actionEconomy?: { key: string; label: LocalizedText; count?: number }[];
  turnModel: { kind: 'initiative' | 'free' | 'fixed'; valueKey?: string; label: LocalizedText };
  dice: { quick: string[]; formulaSyntax: 'standard'; pool?: PoolDiceDef };
  ruleLinks: { label: string; urlTemplate: string }[];
  helpers?: string[];
}
