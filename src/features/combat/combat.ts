import { blockValueFor } from '../../core/model/blocks';
import { newId, nowIso } from '../../core/model/ids';
import type { ActiveCondition, Combat, Combatant, CombatantResource, CombatSummary, Entry, Id } from '../../core/model/types';
import { getTemplate } from '../../core/profiles/registry';
import type { CombatExtraDef, LocalizedText, SystemProfile } from '../../core/profiles/types';
import { isBroken } from '../../core/model/blocks';

/**
 * Combat tracker logic (K1–K8, T6). Pure functions: each returns a new combat and never touches
 * entries, so running values are not written back (K8). Texts for the log come from `t`.
 */
export type Translate = (key: string, options?: Record<string, unknown>) => string;
export type Localize = (text: LocalizedText | undefined) => string;

type CombatEntry = Pick<Entry, 'id' | 'name' | 'type' | 'blocks'>;

function toNumber(value: number | string | undefined): number | undefined {
  if (value === undefined || String(value).trim() === '') return undefined;
  const n = Number(String(value).replace('−', '-').replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

/** Raw value of an item of a values block, e.g. "cr" → "1/4". */
export function entryItemValue(
  entry: Pick<Entry, 'type' | 'blocks'>,
  profile: SystemProfile | undefined,
  key: string,
): number | string | undefined {
  const template = getTemplate(profile, entry.type);
  for (const def of template?.blocks ?? []) {
    if (def.kind !== 'values') continue;
    const value = blockValueFor(entry.blocks, def);
    if (value.kind !== 'values') continue;
    const item = value.items.find((i) => i.key === key);
    if (item) return item.value;
  }
  return undefined;
}

/** Number value of an item of a values block (e.g. "dex" for turn model "fixed"). */
export function entryValue(entry: CombatEntry, profile: SystemProfile | undefined, key: string): number | undefined {
  return toNumber(entryItemValue(entry, profile, key));
}

/**
 * K1: only types with a stat block can fight, i.e. those whose template has resources for combat
 * (hit points, stamina). Places, clues, items and people without values stay out.
 */
export function canFight(profile: SystemProfile | undefined, type: string): boolean {
  return getTemplate(profile, type)?.blocks.some((b) => b.kind === 'resources' && b.inCombat !== false) ?? false;
}

/** Resources and conditions of an entry as a combatant starts with them (K3). */
export function buildCombatant(
  entry: CombatEntry,
  profile: SystemProfile | undefined,
  side: Combatant['side'],
  lt: Localize,
): Combatant {
  const template = getTemplate(profile, entry.type);
  const resources: CombatantResource[] = [];
  const conditions: Combatant['conditions'] = [];
  for (const def of template?.blocks ?? []) {
    const value = blockValueFor(entry.blocks, def);
    if (value.kind === 'resources' && def.inCombat !== false) {
      for (const item of value.items) {
        // Unused tracks (e.g. temporary hit points of 0) stay out, except the very first resource.
        if (resources.length > 0 && item.max === 0 && item.current === 0) continue;
        const itemDef = def.items?.find((i) => i.key === item.key);
        const label = itemDef ? lt(itemDef.short ?? itemDef.label) : (item.label ?? item.key);
        // A creature starts unhurt; a player character keeps its current value, if one is entered.
        const current = side === 'foe' || item.current <= 0 ? item.max : item.current;
        const resource: CombatantResource = {
          key: `${def.key}.${item.key}`,
          label,
          current: Math.min(current, item.max || current),
          max: item.max,
        };
        if (def.brokenText) {
          resource.part = true;
          if (item.brokenText?.trim()) resource.brokenText = item.brokenText;
        }
        if (def.sharesDamage) resource.sharesDamage = true;
        resources.push(resource);
      }
    } else if (value.kind === 'conditions') {
      for (const item of value.items) {
        if (!conditions.some((c) => c.key === item.key)) conditions.push({ ...item, level: item.level || 1 });
      }
    }
  }
  const combatant: Combatant = { id: newId(), entryId: entry.id, name: entry.name, side, resources, conditions };
  const extras = combatExtras(profile, side);
  if (extras.length > 0) combatant.extra = Object.fromEntries(extras.map((x) => [x.key, x.min]));
  const valueKey = profile?.turnModel.valueKey;
  if (profile?.turnModel.kind === 'fixed' && valueKey) {
    const order = entryValue(entry, profile, valueKey);
    if (order !== undefined) combatant.order = order;
  }
  return combatant;
}

/** K1: a new combat with every player character of the party. */
export function startCombat(sceneId: Id, party: CombatEntry[], profile: SystemProfile | undefined, lt: Localize): Combat {
  const combat: Combat = {
    id: newId(),
    sceneId,
    turnModel: profile?.turnModel.kind ?? 'initiative',
    round: 1,
    activeIndex: 0,
    combatants: party.map((pc) => buildCombatant(pc, profile, 'party', lt)),
    log: [],
    startedAt: nowIso(),
  };
  return combat.turnModel === 'fixed' ? sortCombatants(combat) : combat;
}

/** "A", "B", …, "Z", "AA", "AB", … */
export function letter(index: number): string {
  let n = index;
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/**
 * K1: adds a creature (or any entry). The same entry added more than once gets letters:
 * "Schilfkobold A", "Schilfkobold B"; the first one is renamed when the second arrives.
 */
export function addCombatant(
  combat: Combat,
  entry: CombatEntry,
  profile: SystemProfile | undefined,
  lt: Localize,
  side: Combatant['side'] = entry.type === 'player-character' ? 'party' : 'foe',
): Combat {
  const same = combat.combatants.filter((c) => c.entryId === entry.id);
  const added = buildCombatant(entry, profile, side, lt);
  let combatants = combat.combatants;
  if (same.length > 0) {
    combatants = combatants.map((c) => (c.entryId === entry.id && c.name === entry.name ? { ...c, name: `${entry.name} ${letter(0)}` } : c));
    const used = new Set(combatants.filter((c) => c.entryId === entry.id).map((c) => c.name));
    let index = 0;
    while (used.has(`${entry.name} ${letter(index)}`)) index += 1;
    added.name = `${entry.name} ${letter(index)}`;
  }
  const next = { ...combat, combatants: [...combatants, added] };
  return combat.turnModel === 'fixed' ? sortCombatants(next) : next;
}

export function removeCombatant(combat: Combat, id: Id): Combat {
  const index = combat.combatants.findIndex((c) => c.id === id);
  if (index < 0) return combat;
  const combatants = combat.combatants.filter((c) => c.id !== id);
  let activeIndex = combat.activeIndex;
  if (index < activeIndex) activeIndex -= 1;
  if (activeIndex >= combatants.length) activeIndex = 0;
  return { ...combat, combatants, activeIndex };
}

/** Puts a removed combatant back where it was, e.g. after a slip of the finger. */
export function restoreCombatant(combat: Combat, combatant: Combatant, index: number, wasActive: boolean): Combat {
  if (combat.combatants.some((c) => c.id === combatant.id)) return combat;
  const at = Math.min(index, combat.combatants.length);
  const combatants = [...combat.combatants.slice(0, at), combatant, ...combat.combatants.slice(at)];
  const shifted = combat.combatants.length > 0 && at <= combat.activeIndex ? combat.activeIndex + 1 : combat.activeIndex;
  return { ...combat, combatants, activeIndex: wasActive ? at : shifted };
}

function update(combat: Combat, id: Id, change: (c: Combatant) => Combatant): Combat {
  return { ...combat, combatants: combat.combatants.map((c) => (c.id === id ? change(c) : c)) };
}

function log(combat: Combat, combatant: Combatant | undefined, text: string): Combat {
  return { ...combat, log: [...combat.log, { round: combat.round, combatantName: combatant?.name ?? '', text }] };
}

/** K2: enter the initiative (or another order value) once. */
export function setOrder(combat: Combat, id: Id, order: number | undefined): Combat {
  return update(combat, id, (c) => {
    const next = { ...c };
    if (order === undefined || !Number.isFinite(order)) delete next.order;
    else next.order = order;
    return next;
  });
}

/**
 * K2: highest value first; without a value last. Before the first turn the top one is at the turn;
 * later the combatant whose turn it is keeps it.
 */
export function sortCombatants(combat: Combat): Combat {
  const begun = combat.round > 1 || combat.activeIndex > 0;
  const activeId = begun ? combat.combatants[combat.activeIndex]?.id : undefined;
  const combatants = combat.combatants
    .map((c, index) => ({ c, index }))
    .sort((a, b) => {
      const oa = a.c.order ?? Number.NEGATIVE_INFINITY;
      const ob = b.c.order ?? Number.NEGATIVE_INFINITY;
      if (oa !== ob) return ob - oa;
      return a.index - b.index;
    })
    .map(({ c }) => c);
  const activeIndex = Math.max(0, combatants.findIndex((c) => c.id === activeId));
  return { ...combat, combatants, activeIndex };
}

/** K6: the profile's extra values (e.g. strides) a combatant of this side has. */
export function combatExtras(profile: SystemProfile | undefined, side: Combatant['side']): CombatExtraDef[] {
  return (profile?.combat?.extras ?? []).filter((x) => !x.side || x.side === side);
}

/** Whether the switch beside an extra value is on (e.g. other terrain). */
export function isFloorOn(combatant: Combatant, def: CombatExtraDef): boolean {
  return !!def.floor && !!combatant.switches?.includes(def.floor.key);
}

/** Lowest value right now: raised while the switch is on. */
export function extraMin(combatant: Combatant, def: CombatExtraDef): number {
  return def.floor && isFloorOn(combatant, def) ? Math.max(def.min, def.floor.atLeast) : def.min;
}

/** K6: the switch beside an extra value. On raises a lower value once; off leaves the value as it is. */
export function setFloor(combat: Combat, id: Id, def: CombatExtraDef, on: boolean, t: Translate, label: string, floorLabel: string): Combat {
  const combatant = combat.combatants.find((c) => c.id === id);
  const floor = def.floor;
  if (!combatant || !floor || isFloorOn(combatant, def) === on) return combat;
  const others = (combatant.switches ?? []).filter((key) => key !== floor.key);
  const changed = log(
    update(combat, id, (c) => ({ ...c, switches: on ? [...others, floor.key] : others })),
    combatant,
    t(on ? 'combat.log.switchOn' : 'combat.log.switchOff', { label: floorLabel }),
  );
  return on ? setExtra(changed, id, def, combatant.extra?.[def.key] ?? def.min, t, label) : changed;
}

/** K6: sets an extra value (e.g. strides 0–4), kept within its bounds. */
export function setExtra(combat: Combat, id: Id, def: CombatExtraDef, value: number, t: Translate, label: string): Combat {
  const combatant = combat.combatants.find((c) => c.id === id);
  if (!combatant || !Number.isFinite(value)) return combat;
  const next = Math.max(extraMin(combatant, def), Math.min(def.max, Math.round(value)));
  if ((combatant.extra?.[def.key] ?? def.min) === next) return combat;
  const changed = update(combat, id, (c) => ({ ...c, extra: { ...c.extra, [def.key]: next } }));
  return log(changed, combatant, t('combat.log.extra', { label, value: next }));
}

/** K6: the combatant this one is after (e.g. a monster's target); undefined clears it. */
export function setTarget(combat: Combat, id: Id, targetId: Id | undefined, t: Translate): Combat {
  const combatant = combat.combatants.find((c) => c.id === id);
  if (!combatant || combatant.targetId === targetId) return combat;
  const target = combat.combatants.find((c) => c.id === targetId);
  const changed = update(combat, id, (c) => {
    const next = { ...c };
    if (target) next.targetId = target.id;
    else delete next.targetId;
    return next;
  });
  return log(changed, combatant, target ? t('combat.log.target', { name: target.name }) : t('combat.log.noTarget'));
}

/** The resource that decides "defeated": the first one with a maximum that is not a part. */
export function mainResource(combatant: Combatant): CombatantResource | undefined {
  return combatant.resources.find((r) => r.max > 0 && !r.part) ?? combatant.resources.find((r) => !r.part);
}

/** First resource with a maximum (e.g. hit points) is at zero. */
export function isDefeated(combatant: Combatant): boolean {
  const main = mainResource(combatant);
  return main !== undefined && main.current <= 0;
}

/**
 * K5: next turn. Defeated creatures are skipped; after the last one a new round begins.
 * Turn model "free": starts a new round and clears every "hat gehandelt".
 */
/** A monster picks its target each round: a new round clears all targets. */
function withoutTarget(c: Combatant): Combatant {
  if (c.targetId === undefined) return c;
  const { targetId: _target, ...rest } = c;
  return rest;
}

export function nextTurn(combat: Combat, t: Translate): Combat {
  if (combat.combatants.length === 0) return combat;
  if (combat.turnModel === 'free') {
    const round = combat.round + 1;
    const next = { ...combat, round, combatants: combat.combatants.map((c) => withoutTarget({ ...c, acted: false })) };
    return log(next, undefined, t('combat.log.round', { round }));
  }
  const count = combat.combatants.length;
  let index = combat.activeIndex;
  let round = combat.round;
  for (let step = 0; step < count; step += 1) {
    index += 1;
    if (index >= count) {
      index = 0;
      round += 1;
    }
    const candidate = combat.combatants[index];
    if (candidate && !(candidate.side === 'foe' && isDefeated(candidate))) break;
  }
  let next: Combat = { ...combat, activeIndex: index, round };
  if (round !== combat.round) {
    next = { ...next, combatants: next.combatants.map(withoutTarget) };
    next = log(next, undefined, t('combat.log.round', { round }));
  }
  return next;
}

/** Turn model "free": tick "hat gehandelt". */
export function setActed(combat: Combat, id: Id, acted: boolean): Combat {
  return update(combat, id, (c) => ({ ...c, acted }));
}

/**
 * K4: damage (negative amount) or healing (positive) on a resource, kept between 0 and its maximum.
 * Without a maximum the value only stops at 0.
 */
export function changeResource(combat: Combat, id: Id, key: string, amount: number, t: Translate): Combat {
  const combatant = combat.combatants.find((c) => c.id === id);
  const resource = combatant?.resources.find((r) => r.key === key);
  if (!combatant || !resource || !Number.isFinite(amount) || amount === 0) return combat;
  const ceiling = resource.max > 0 ? resource.max : Number.POSITIVE_INFINITY;
  const current = Math.max(0, Math.min(ceiling, resource.current + amount));
  // Part damage (Wilderfeast): the main resource loses the same amount, even if the part is already broken.
  const main = amount < 0 && resource.sharesDamage ? mainResource(combatant) : undefined;
  const linked = main && main.key !== key ? main : undefined;
  const mainCurrent = linked ? Math.max(0, linked.current + amount) : undefined;
  const changed: Combatant = {
    ...combatant,
    resources: combatant.resources.map((r) =>
      r.key === key ? { ...r, current } : linked && r.key === linked.key ? { ...r, current: mainCurrent ?? r.current } : r,
    ),
  };
  let next = update(combat, id, () => changed);
  const values = { label: resource.label, amount: Math.abs(amount), from: resource.current, to: current };
  next = log(next, combatant, t(amount < 0 ? 'combat.log.damage' : 'combat.log.heal', values));
  if (linked && mainCurrent !== undefined) {
    const shared = { label: linked.label, amount: Math.abs(amount), from: linked.current, to: mainCurrent };
    next = log(next, combatant, t('combat.log.damage', shared));
  }
  if (resource.part && !isBroken(resource) && current <= 0 && resource.max > 0) {
    next = log(next, combatant, t('combat.log.broken', { label: resource.label }));
  }
  if (!isDefeated(combatant) && isDefeated(changed)) {
    next = log(next, combatant, t(combatant.side === 'foe' ? 'combat.log.defeated' : 'combat.log.down'));
  }
  return next;
}

/** Direct correction of current and maximum (e.g. a creature without hit points in its entry). */
export function setResource(combat: Combat, id: Id, key: string, patch: { current?: number; max?: number }): Combat {
  return update(combat, id, (c) => ({
    ...c,
    resources: c.resources.map((r) => {
      if (r.key !== key) return r;
      const max = patch.max !== undefined ? Math.max(0, Math.floor(patch.max)) : r.max;
      const current = patch.current !== undefined ? Math.max(0, Math.floor(patch.current)) : r.current;
      return { ...r, max, current: max > 0 ? Math.min(current, max) : current };
    }),
  }));
}

/** K4: condition on (level 1) or off. */
export function toggleCondition(combat: Combat, id: Id, key: string, label: string, t: Translate): Combat {
  const combatant = combat.combatants.find((c) => c.id === id);
  if (!combatant) return combat;
  const has = combatant.conditions.some((c) => c.key === key);
  return setConditionLevel(combat, id, key, has ? 0 : 1, label, t);
}

/** Sets the level of a condition; 0 removes it. Stops at the profile's maximum level. */
export function setConditionLevel(
  combat: Combat,
  id: Id,
  key: string,
  level: number,
  label: string,
  t: Translate,
  maxLevel?: number,
  /** Text of an own condition. */
  own?: Pick<ActiveCondition, 'text' | 'helpful'>,
): Combat {
  const combatant = combat.combatants.find((c) => c.id === id);
  if (!combatant) return combat;
  const target = Math.max(0, Math.min(maxLevel ?? Number.POSITIVE_INFINITY, Math.floor(level)));
  const existing = combatant.conditions.find((c) => c.key === key);
  if ((existing?.level ?? 0) === target) return combat;
  const conditions =
    target === 0
      ? combatant.conditions.filter((c) => c.key !== key)
      : existing
        ? combatant.conditions.map((c) => (c.key === key ? { ...c, level: target } : c))
        : [...combatant.conditions, { ...own, key, level: target }];
  const next = update(combat, id, (c) => ({ ...c, conditions }));
  const text =
    target === 0
      ? t('combat.log.conditionEnds', { label })
      : maxLevel
        ? t('combat.log.conditionLevel', { label, level: target })
        : t('combat.log.condition', { label });
  return log(next, combatant, text);
}

/** K7: "Kampf beenden" writes a short summary with the log into the session. */
export function summarize(combat: Combat, sceneTitle: string, t: Translate): CombatSummary {
  const foes = combat.combatants.filter((c) => c.side === 'foe');
  const defeated = foes.filter(isDefeated).length;
  const parts = [
    t('combat.summary.rounds', { count: combat.round }),
    t('combat.summary.foes', { defeated, count: foes.length }),
  ];
  const summary = sceneTitle ? `${t('combat.summary.in', { scene: sceneTitle })} · ${parts.join(' · ')}` : parts.join(' · ');
  return { id: combat.id, sceneId: combat.sceneId, rounds: combat.round, summary, log: combat.log };
}
