import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '../../core/i18n';
import type { Entry } from '../../core/model/types';
import { getProfile, localize } from '../../core/profiles/registry';
import {
  addCombatant,
  changeResource,
  combatExtras,
  isDefeated,
  nextTurn,
  setActed,
  setExtra,
  setFloor,
  setTarget,
  startCombat,
  type Translate,
} from './combat';

const lt = (text: Parameters<typeof localize>[0]) => localize(text, 'de');
const t: Translate = (key, options) => i18n.t(key as never, options as never) as unknown as string;
type E = Pick<Entry, 'id' | 'name' | 'type' | 'blocks'>;

/** Invented test data, no rulebook content. */
const wilder: E = {
  id: 'wren',
  name: 'Wren',
  type: 'player-character',
  blocks: {
    stamina: { kind: 'resources', items: [{ key: 'stamina', current: 10, max: 10 }] },
    tools: { kind: 'resources', items: [{ key: 't1', label: 'Hakenspeer', current: 2, max: 2, brokenText: 'Nur noch ein Stock.' }] },
  },
};

const monster: E = {
  id: 'gulper',
  name: 'Schlammschlinger',
  type: 'creature',
  blocks: {
    stamina: { kind: 'resources', items: [{ key: 'stamina', current: 0, max: 12 }] },
    parts: {
      kind: 'resources',
      items: [
        { key: 'p1', label: 'Panzer', current: 3, max: 3, brokenText: 'Ungeschützt: jeder Treffer zählt doppelt.' },
        { key: 'p2', label: 'Zunge', current: 2, max: 2 },
      ],
    },
  },
};

describe('combat with the stage 5 profiles', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });

  it('Wilderfeast: parts are resources with a broken text; a broken part does not defeat the monster', () => {
    const wf = getProfile('wilderfeast')!;
    let combat = startCombat('scene', [wilder], wf, lt);
    combat = addCombatant(combat, monster, wf, lt);
    const m = combat.combatants[1]!;
    expect(m.resources.map((r) => [r.label, r.current, r.max, !!r.part])).toEqual([
      ['Kondition', 12, 12, false],
      ['Panzer', 3, 3, true],
      ['Zunge', 2, 2, true],
    ]);
    combat = changeResource(combat, m.id, 'parts.p1', -3, t);
    const broken = combat.combatants[1]!.resources.find((r) => r.key === 'parts.p1')!;
    expect(broken.current).toBe(0);
    expect(broken.brokenText).toBe('Ungeschützt: jeder Treffer zählt doppelt.');
    expect(combat.log.at(-1)?.text).toBe('Panzer gebrochen');
    expect(isDefeated(combat.combatants[1]!)).toBe(false);
    combat = changeResource(combat, m.id, 'stamina.stamina', -12, t);
    expect(isDefeated(combat.combatants[1]!)).toBe(true);
  });

  it('Wilderfeast: damage to a part also lowers stamina, healing a part does not', () => {
    const wf = getProfile('wilderfeast')!;
    let combat = startCombat('scene', [wilder], wf, lt);
    combat = addCombatant(combat, { ...monster, blocks: { ...monster.blocks, stamina: { kind: 'resources', items: [{ key: 'stamina', current: 12, max: 12 }] } } }, wf, lt);
    const id = combat.combatants[1]!.id;
    const stamina = () => combat.combatants[1]!.resources.find((r) => r.key === 'stamina.stamina')!.current;
    combat = changeResource(combat, id, 'parts.p2', -1, t);
    expect(stamina()).toBe(11);
    combat = changeResource(combat, id, 'parts.p2', -2, t);
    expect(stamina()).toBe(9);
    combat = changeResource(combat, id, 'parts.p2', -1, t);
    expect(stamina()).toBe(8);
    combat = changeResource(combat, id, 'parts.p2', 2, t);
    expect(stamina()).toBe(8);
  });

  it('Wilderfeast: strides 0–4 for Wilders, a target for the monster, free turn model (K6)', () => {
    const wf = getProfile('wilderfeast')!;
    let combat = startCombat('scene', [wilder], wf, lt);
    combat = addCombatant(combat, monster, wf, lt);
    const [w, m] = combat.combatants;
    expect(combat.turnModel).toBe('free');
    expect(w!.extra).toEqual({ strides: 0 });
    expect(m!.extra).toBeUndefined();
    const strides = combatExtras(wf, 'party')[0]!;
    combat = setExtra(combat, w!.id, strides, 3, t, 'Strides');
    combat = setExtra(combat, w!.id, strides, 9, t, 'Strides');
    expect(combat.combatants[0]!.extra).toEqual({ strides: 4 });
    combat = setTarget(combat, m!.id, w!.id, t);
    expect(combat.combatants[1]!.targetId).toBe(w!.id);
    expect(combat.log.at(-1)?.text).toBe('hat jetzt Wren im Visier');
    combat = setActed(combat, w!.id, true);
    combat = nextTurn(combat, t);
    expect(combat.round).toBe(2);
    expect(combat.combatants[0]!.acted).toBe(false);
    // The monster picks a new target each round.
    expect(combat.combatants[1]!.targetId).toBeUndefined();
  });

  it('Wilderfeast: a terrain change keeps at least 2 strides, switching off changes nothing', () => {
    const wf = getProfile('wilderfeast')!;
    const strides = combatExtras(wf, 'party')[0]!;
    let combat = startCombat('scene', [wilder], wf, lt);
    const id = combat.combatants[0]!.id;
    const value = () => combat.combatants[0]!.extra!.strides;
    const terrain = (on: boolean) => (combat = setFloor(combat, id, strides, on, t, 'Schritte', 'Terrainwechsel'));
    terrain(true);
    expect(value()).toBe(2);
    combat = setExtra(combat, id, strides, 1, t, 'Schritte');
    expect(value()).toBe(2);
    terrain(false);
    expect(value()).toBe(2);
    combat = setExtra(combat, id, strides, 3, t, 'Schritte');
    terrain(true);
    expect(value()).toBe(3);
  });

  it('Call of Cthulhu: fixed order by DEX', () => {
    const coc = getProfile('cthulhu')!;
    const investigator = (id: string, name: string, dex: number): E => ({
      id,
      name,
      type: 'player-character',
      blocks: {
        characteristics: { kind: 'values', items: [{ key: 'dex', value: dex }] },
        hp: { kind: 'resources', items: [{ key: 'hp', current: 11, max: 11 }] },
        sanity: { kind: 'resources', items: [{ key: 'san', current: 55, max: 99 }] },
      },
    });
    const ghoul: E = {
      id: 'ghoul',
      name: 'Ghul',
      type: 'creature',
      blocks: { characteristics: { kind: 'values', items: [{ key: 'dex', value: 65 }] } },
    };
    let combat = startCombat('scene', [investigator('a', 'Ada', 40), investigator('b', 'Bert', 70)], coc, lt);
    combat = addCombatant(combat, ghoul, coc, lt);
    expect(combat.turnModel).toBe('fixed');
    expect(combat.combatants.map((c) => `${c.name} ${c.order}`)).toEqual(['Bert 70', 'Ghul 65', 'Ada 40']);
    // Sanity is a resource next to hit points; hit points decide "down".
    expect(combat.combatants[0]!.resources.map((r) => r.label)).toEqual(['TP', 'STA']);
  });

  it('D&D: spell slots and hit dice stay out of the combat tracker', () => {
    const dnd = getProfile('dnd-2024')!;
    const pc: E = {
      id: 'ilva',
      name: 'Ilva',
      type: 'player-character',
      blocks: {
        hp: { kind: 'resources', items: [{ key: 'hp', current: 20, max: 24 }] },
        hitDice: { kind: 'resources', items: [{ key: 'hd', current: 3, max: 3 }] },
        spellSlots: { kind: 'resources', items: [{ key: 'slot1', current: 2, max: 3 }] },
      },
    };
    const combat = startCombat('scene', [pc], dnd, lt);
    expect(combat.combatants[0]!.resources.map((r) => r.key)).toEqual(['hp.hp']);
  });
});
