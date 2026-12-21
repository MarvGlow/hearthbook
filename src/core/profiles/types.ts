import type { BlockKind } from '../model/types';

/** Profile texts are either one string or one string per language ({ "de": …, "en": … }). */
export type LocalizedText = string | Record<string, string>;

export type ItemFormat = 'number' | 'modifier' | 'percent' | 'text';

export interface BlockItemDef {
  key: string;
  label: LocalizedText;
  short?: LocalizedText;
  format?: ItemFormat;
  /** Short info shown on hover; for derived values the calculation, e.g. "GE-Mod + Übung". */
  hint?: LocalizedText;
}

export interface BlockDef {
  key: string;
  kind: BlockKind;
  label: LocalizedText;
  /** Fixed items. Without items, the user names the items freely (profile "Eigenes"). */
  items?: BlockItemDef[];
  repeatable?: boolean;
  /** Text of the add button, e.g. "Technik hinzufügen" instead of the generic "Fähigkeit hinzufügen". */
  addLabel?: LocalizedText;
  /** Resources (stage 5, Wilderfeast parts): each item has a text that shows once it is broken (at 0). */
  brokenText?: boolean;
  /** Resources (stage 5): false keeps the block out of the combat tracker (e.g. spell slots, hit dice). */
  inCombat?: boolean;
  /** Resources (stage 5, Wilderfeast parts): each item also has a description, shown while it is not broken. */
  itemText?: boolean;
  /** Resources (stage 5): damage to an item also costs the same amount of the main resource (part damage → stamina). */
  sharesDamage?: boolean;
  /** Counters (stage 5, R8): new items are progress clocks with segments. */
  clock?: boolean;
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
  /** Player characters (stage 4): block keys a character card carries to the game master. Missing means all blocks. */
  characterCard?: string[];
  /** Player characters (stage 5): name of the field "Klasse & Stufe" in this system, e.g. "Beruf" or "Fachgebiet". */
  classLevelLabel?: LocalizedText;
  /** Stage 5 (R8): quick choices for the status of an entry, e.g. a clue "offen" / "gefunden". */
  statusOptions?: LocalizedText[];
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
  /** Stage 5: action dice that take the place of one pool die (Wilderfeast: going wild with a W20). */
  replacing?: string[];
}

/** W3: roll the die twice and keep the higher (advantage) or lower (disadvantage) result. */
export interface AdvantageDef {
  /** Die it applies to, e.g. "W20". */
  die: string;
}

export interface RuleLinkDef {
  label: string;
  /** "{term}" is replaced by the search term. */
  urlTemplate: string;
  /** Language the rule source is written in; the term is looked up in that language. */
  language?: string;
}

/** Stage 5 (K6): a number per combatant, e.g. Wilderfeast distance in strides (0–4). */
export interface CombatExtraDef {
  key: string;
  label: LocalizedText;
  min: number;
  max: number;
  /** Which side has the value; missing means everyone. */
  side?: 'party' | 'foe';
}

export interface CombatRulesDef {
  extras?: CombatExtraDef[];
  /** Stage 5 (K6): opponents name a target from the party, e.g. the Wilder a monster hunts. */
  target?: { label: LocalizedText };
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
  /** valueKey: item key of a values block the order comes from (turn model "fixed"). */
  turnModel: { kind: 'initiative' | 'free' | 'fixed'; valueKey?: string; label: LocalizedText };
  dice: { quick: string[]; formulaSyntax: 'standard'; pool?: PoolDiceDef; advantage?: AdvantageDef };
  ruleLinks: RuleLinkDef[];
  helpers?: string[];
  /** Stage 5: resources the whole party shares (Wilderfeast: Harmonie), kept at the campaign. */
  partyResources?: { key: string; label: LocalizedText; max: number; start?: number }[];
  /** Stage 5: extra values and targets in the combat tracker. */
  combat?: CombatRulesDef;
}
