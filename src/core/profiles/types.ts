import type { BlockKind, CalendarKind } from '../model/types';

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
  /** Values that also show under "Spielen" in player mode, as a section that folds. */
  inPlay?: boolean;
  key: string;
  kind: BlockKind;
  label: LocalizedText;
  /** Fixed items. Without items, the user names the items freely (profile "Eigenes"). */
  items?: BlockItemDef[];
  repeatable?: boolean;
  /** Text of the add button, e.g. "Technik hinzufügen" instead of the generic "Fähigkeit hinzufügen". */
  addLabel?: LocalizedText;
  /** Resources: fixed items at 0 of 0 are folded away behind a button (spell slots of levels the character does not have). */
  foldEmpty?: boolean;
  /** Resources (stage 5, Wilderfeast parts): each item has a text that shows once it is broken (at 0). */
  brokenText?: boolean;
  /** Resources (stage 5): false keeps the block out of the combat tracker (e.g. spell slots, hit dice). */
  inCombat?: boolean;
  /** Resources (stage 5, Wilderfeast parts): each item also has a description, shown while it is not broken. */
  itemText?: boolean;
  /** Resources (stage 5): damage to an item also costs the same amount of the main resource (part damage → stamina). */
  sharesDamage?: boolean;
  /** Abilities every entry of this type has without entering them (Wilderfeast: Grit); shown, not editable. */
  common?: CommonAbilityDef[];
  /** Counters (stage 5, R8): new items are progress clocks with segments. */
  clock?: boolean;
}

export interface CommonAbilityDef {
  key: string;
  name: LocalizedText;
  cost?: LocalizedText;
  text: LocalizedText;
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
  /** Good for whoever has it; such conditions form their own group. */
  helpful?: boolean;
  /** Name from src/core/icons/icons.ts. */
  icon?: string;
  /** Short reminders of what the condition does, shown bundled by area. Text only, nothing is calculated (X3). */
  effects?: ConditionEffectDef[];
}

export const EFFECT_AREAS = ['rolls', 'actions', 'movement', 'damage', 'target', 'other'] as const;
/** Rolls · actions · movement · damage and hit points · attacks against you · anything else. */
export type EffectArea = (typeof EFFECT_AREAS)[number];

export interface ConditionEffectDef {
  area: EffectArea;
  /** Good or bad for whoever has the condition; missing for plain information. */
  tone?: 'good' | 'bad';
  text: LocalizedText;
  /** Conditions with levels: shown from this level on / up to this level. */
  fromLevel?: number;
  toLevel?: number;
}

export interface ActionCardDef {
  key: string;
  label: LocalizedText;
  short: LocalizedText;
  cost?: string;
  /** Name from src/core/icons/icons.ts. */
  icon?: string;
  use?: ActionUseDef;
}

/** What a card does when it is used in the own turn: bookkeeping only, nothing is rolled or decided. */
export interface ActionUseDef {
  /** Markers of the action tracker it takes, by key of `actionEconomy`. */
  slots?: Record<string, number>;
  /** Extra markers in the next turn, for that turn only (Wilderfeast: Vorbereiten). */
  nextTurn?: Record<string, number>;
  /** Gives points back to an item of a resources block (Wilderfeast: Reparieren). */
  restore?: { block: string; amount: number };
  /** Condition of the profile the character then has (D&D: Ausweichen). */
  condition?: string;
}

/** How a test works in this system, in own words; shown next to the dice. */
export interface DiceHowToDef {
  steps: { title: LocalizedText; text: LocalizedText }[];
  modifiers: { title: LocalizedText; text: LocalizedText }[];
}

export interface PoolDiceDef {
  poolDie: string;
  actionDice: string[];
  successOn: number;
  /** Stage 5: action dice that take the place of one pool die (Wilderfeast: going wild with a W20). */
  replacing?: string[];
  /** Success with advantage / disadvantage; both have to be there. */
  advantageOn?: number;
  disadvantageOn?: number;
  /** Values block of the character that gives the number of pool dice (styles) … */
  countBlock?: string;
  /** … and the one whose value is spread over the dice after the roll (skills). */
  bonusBlock?: string;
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
  /** Label for the value 1, e.g. "1 Schritt". */
  labelOne?: LocalizedText;
  min: number;
  max: number;
  /** Which side has the value; missing means everyone. */
  side?: 'party' | 'foe';
  /** Switch beside the value; while it is on, the value is at least `atLeast` (Wilderfeast: other terrain). */
  floor?: { key: string; label: LocalizedText; short: LocalizedText; atLeast: number };
}

export interface CombatRulesDef {
  extras?: CombatExtraDef[];
  /** Stage 5 (K6): opponents name a target from the party, e.g. the Wilder a monster hunts. */
  target?: { label: LocalizedText };
  /** Item keys of the entry shown in each row of the turn order, e.g. armor class. */
  rowStats?: string[];
}

export interface ProfileTableRow {
  /** May contain "[2W6 × 10]" and "{{table:<key>}}" (another table of the profile). */
  text: LocalizedText;
  weight?: number;
  from?: number;
  to?: number;
  /** Set if the result can become an item with more than its text. */
  item?: { name?: LocalizedText; summary?: LocalizedText; values?: Record<string, LocalizedText> };
}

/** Stage 6 (ZG1): a random table that comes with the profile. */
export interface ProfileTable {
  key: string;
  name: LocalizedText;
  dice?: string;
  rows: ProfileTableRow[];
}

/** One roll of the loot generator: `times` rolls on a table, with a chance in percent. */
export interface LootLineDef {
  table: string;
  /** Number or formula, e.g. "1W4". Missing means once. */
  times?: string;
  chance?: number;
  /** Money cannot become an item entry. */
  money?: boolean;
}

/** Stage 6 (ZG2) */
export interface LootGeneratorDef {
  /** What the game master chooses, e.g. "Hort, Stufe 1–4". */
  variants: { key: string; label: LocalizedText; lines: LootLineDef[] }[];
}

/** Stage 6 (ZG3) */
export interface NpcGeneratorDef {
  /** `target`: "name", "summary" or the key of a text block of the person template. */
  fields: { key: string; label: LocalizedText; table: string; target: string }[];
  /** Other tables for some fields, e.g. names and people that belong together. */
  variants?: { key: string; label: LocalizedText; tables: Record<string, string> }[];
}

export interface GeneratorsDef {
  loot?: LootGeneratorDef;
  npc?: NpcGeneratorDef;
}

/** Stage 10 (Z2): the calendar a new campaign starts with; everything can be changed there. */
export interface ProfileCalendar {
  kind: CalendarKind;
  startYear?: number;
  /** Parts of a journey (kind "journeys"). */
  phases?: { key: string; name: LocalizedText }[];
}

export interface PartyResourceDef {
  key: string;
  label: LocalizedText;
  max: number;
  start?: number;
  /** The maximum differs between campaigns and can be changed there. */
  maxEditable?: boolean;
  /** What raises and lowers it. */
  short?: LocalizedText;
  /** Reminder shown while it is at 0. */
  atZero?: LocalizedText;
}

export interface PartyBaseDef {
  tab: LocalizedText;
  members: LocalizedText;
  addMember: LocalizedText;
  /** Resources block of the player character whose items are shown in the overview. */
  toolBlock: string;
  toolLabel: LocalizedText;
  base: LocalizedText;
  baseHint: LocalizedText;
  projectHint: LocalizedText;
  targetLabel: LocalizedText;
  /** Reminder of what can be done between journeys. */
  downtime: {
    label: LocalizedText;
    start: LocalizedText[];
    optionsLabel: LocalizedText;
    options: { label: LocalizedText; cost: string; text: LocalizedText }[];
  };
}

export interface SystemProfile {
  id: string;
  name: string;
  version: string;
  formatVersion: 1;
  /** Marks the system on the start screen; name from src/core/icons/icons.ts. */
  icon?: string;
  license?: { text: LocalizedText; url?: string };
  presets: { modules: string[]; accent: string };
  types: EntryTypeTemplate[];
  glossary: GlossaryTerm[];
  lists: { conditions: ConditionDef[]; actions?: ActionCardDef[] };
  actionEconomy?: { key: string; label: LocalizedText; count?: number }[];
  /** valueKey: item key of a values block the order comes from (turn model "fixed"). */
  turnModel: { kind: 'initiative' | 'free' | 'fixed'; valueKey?: string; label: LocalizedText };
  dice: { quick: string[]; formulaSyntax: 'standard'; pool?: PoolDiceDef; advantage?: AdvantageDef; howTo?: DiceHowToDef };
  ruleLinks: RuleLinkDef[];
  helpers?: string[];
  /** Stage 5: resources the whole party shares (Wilderfeast: Harmonie), kept at the campaign. */
  partyResources?: PartyResourceDef[];
  /** Home, projects and a short overview of the party in player mode (Wilderfeast: Rudel and Bau). */
  partyBase?: PartyBaseDef;
  /** Stage 5: extra values and targets in the combat tracker. */
  combat?: CombatRulesDef;
  /** Stage 6: random tables and the generators that roll on them. */
  tables?: ProfileTable[];
  generators?: GeneratorsDef;
  /** Stage 10. Missing: own months, still to be set up. */
  calendar?: ProfileCalendar;
}
