import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '../../core/i18n';
import type { Entry } from '../../core/model/types';
import { BUNDLED_PROFILES, getProfile, localize } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import {
  addCombatant,
  canFight,
  changeResource,
  isDefeated,
  letter,
  nextTurn,
  removeCombatant,
  setActed,
  setConditionLevel,
  setOrder,
  sortCombatants,
  startCombat,
  summarize,
  toggleCondition,
  type Translate,
} from './combat';

const dnd = getProfile('dnd-2024')!;
const lt = (text: Parameters<typeof localize>[0]) => localize(text, 'de');
const t: Translate = (key, options) => i18n.t(key as never, options as never) as unknown as string;

type E = Pick<Entry, 'id' | 'name' | 'type' | 'blocks'>;

function pc(id: string, name: string, hp: number, current = hp): E {
  return { id, name, type: 'player-character', blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current, max: hp }] } } };
}

const kobold: E = {
  id: 'kobold',
  name: 'Schilfkobold',
  type: 'creature',
  blocks: {
    hp: { kind: 'resources', items: [{ key: 'hp', current: 0, max: 7 }] },
    conditions: { kind: 'conditions', items: [] },
  },
};

describe('combat tracker', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });

  it('takes in every player character and adds the same creature twice as A and B (K1)', () => {
    let combat = startCombat('scene', [pc('ilva', 'Ilva', 24, 18), pc('brom', 'Brom', 31)], dnd, lt);
    expect(combat.combatants.map((c) => c.name)).toEqual(['Ilva', 'Brom']);
    expect(combat.combatants[0]?.resources[0]).toMatchObject({ label: 'TP', current: 18, max: 24 });
    combat = addCombatant(combat, kobold, dnd, lt);
    expect(combat.combatants.at(-1)?.name).toBe('Schilfkobold');
    combat = addCombatant(combat, kobold, dnd, lt);
    expect(combat.combatants.slice(2).map((c) => c.name)).toEqual(['Schilfkobold A', 'Schilfkobold B']);
    combat = addCombatant(combat, kobold, dnd, lt);
    expect(combat.combatants.at(-1)?.name).toBe('Schilfkobold C');
    // A creature starts unhurt, even if its entry says 0 current hit points.
    expect(combat.combatants.at(-1)?.resources[0]).toMatchObject({ current: 7, max: 7 });
    expect(combat.combatants.at(-1)?.side).toBe('foe');
  });

  it('writes letters past Z', () => {
    expect([letter(0), letter(25), letter(26), letter(27)]).toEqual(['A', 'Z', 'AA', 'AB']);
  });

  it('sorts by initiative, counts turns and rounds (K2, K5)', () => {
    let combat = startCombat('scene', [pc('ilva', 'Ilva', 24), pc('brom', 'Brom', 31)], dnd, lt);
    combat = addCombatant(combat, kobold, dnd, lt);
    const [ilva, brom, k] = combat.combatants.map((c) => c.id);
    combat = setOrder(combat, ilva!, 12);
    combat = setOrder(combat, brom!, 8);
    combat = setOrder(combat, k!, 15);
    combat = sortCombatants(combat);
    expect(combat.combatants.map((c) => c.name)).toEqual(['Schilfkobold', 'Ilva', 'Brom']);
    expect(combat.activeIndex).toBe(0);
    combat = nextTurn(combat, t);
    expect(combat.combatants[combat.activeIndex]?.name).toBe('Ilva');
    combat = nextTurn(combat, t);
    combat = nextTurn(combat, t);
    expect(combat.round).toBe(2);
    expect(combat.activeIndex).toBe(0);
    expect(combat.log.at(-1)?.text).toBe('Runde 2 beginnt');
  });

  it('keeps the turn with the same combatant when sorting again', () => {
    let combat = startCombat('scene', [pc('a', 'A', 5), pc('b', 'B', 5)], dnd, lt);
    combat = nextTurn(combat, t);
    combat = setOrder(combat, combat.combatants[1]!.id, 20);
    combat = sortCombatants(combat);
    expect(combat.combatants[combat.activeIndex]?.name).toBe('B');
  });

  it('skips defeated creatures', () => {
    let combat = startCombat('scene', [pc('a', 'A', 5)], dnd, lt);
    combat = addCombatant(combat, kobold, dnd, lt);
    combat = addCombatant(combat, kobold, dnd, lt);
    const koboldA = combat.combatants[1]!;
    combat = changeResource(combat, koboldA.id, 'hp.hp', -10, t);
    combat = nextTurn(combat, t);
    expect(combat.combatants[combat.activeIndex]?.name).toBe('Schilfkobold B');
  });

  it('enters damage and healing within limits and logs them (K4, K7)', () => {
    let combat = startCombat('scene', [], dnd, lt);
    combat = addCombatant(combat, kobold, dnd, lt);
    const id = combat.combatants[0]!.id;
    combat = changeResource(combat, id, 'hp.hp', -5, t);
    expect(combat.combatants[0]?.resources[0]?.current).toBe(2);
    combat = changeResource(combat, id, 'hp.hp', 10, t);
    expect(combat.combatants[0]?.resources[0]?.current).toBe(7);
    combat = changeResource(combat, id, 'hp.hp', -9, t);
    expect(combat.combatants[0]?.resources[0]?.current).toBe(0);
    expect(isDefeated(combat.combatants[0]!)).toBe(true);
    expect(combat.log.map((l) => l.text)).toEqual([
      '5 Schaden (TP 7 → 2)',
      '10 Heilung (TP 2 → 7)',
      '9 Schaden (TP 7 → 0)',
      'besiegt',
    ]);
    expect(combat.log[0]?.combatantName).toBe('Schilfkobold');
  });

  it('turns conditions on and off and keeps levels within the profile (K3, K4)', () => {
    let combat = startCombat('scene', [pc('a', 'Ilva', 5)], dnd, lt);
    const id = combat.combatants[0]!.id;
    combat = toggleCondition(combat, id, 'poisoned', 'Vergiftet', t);
    expect(combat.combatants[0]?.conditions).toEqual([{ key: 'poisoned', level: 1 }]);
    combat = toggleCondition(combat, id, 'poisoned', 'Vergiftet', t);
    expect(combat.combatants[0]?.conditions).toEqual([]);
    combat = setConditionLevel(combat, id, 'exhaustion', 2, 'Erschöpfung', t, 6);
    combat = setConditionLevel(combat, id, 'exhaustion', 9, 'Erschöpfung', t, 6);
    expect(combat.combatants[0]?.conditions).toEqual([{ key: 'exhaustion', level: 6 }]);
    expect(combat.log.map((l) => l.text)).toEqual(['Vergiftet', 'Vergiftet endet', 'Erschöpfung 2', 'Erschöpfung 6']);
  });

  it('never changes the entry it comes from (K8)', () => {
    const ilva = pc('ilva', 'Ilva', 24);
    const before = structuredClone(ilva);
    const combat = startCombat('scene', [ilva], dnd, lt);
    const after = changeResource(combat, combat.combatants[0]!.id, 'hp.hp', -10, t);
    expect(after.combatants[0]?.resources[0]?.current).toBe(14);
    expect(ilva).toEqual(before);
  });

  it('writes a summary for the session (K7)', () => {
    let combat = startCombat('scene', [pc('a', 'Ilva', 5)], dnd, lt);
    combat = addCombatant(combat, kobold, dnd, lt);
    combat = addCombatant(combat, kobold, dnd, lt);
    combat = changeResource(combat, combat.combatants[1]!.id, 'hp.hp', -7, t);
    combat = nextTurn(combat, t);
    combat = nextTurn(combat, t);
    const summary = summarize(combat, 'Im Schilf', t);
    expect(summary.rounds).toBe(2);
    expect(summary.summary).toBe('Kampf in „Im Schilf“ · 2 Runden · 1 von 2 Gegnern besiegt');
    expect(summary.log.length).toBeGreaterThan(0);
  });

  it('removes a combatant and keeps the turn in place', () => {
    let combat = startCombat('scene', [pc('a', 'A', 5), pc('b', 'B', 5), pc('c', 'C', 5)], dnd, lt);
    combat = nextTurn(combat, t);
    combat = nextTurn(combat, t);
    combat = removeCombatant(combat, combat.combatants[0]!.id);
    expect(combat.combatants[combat.activeIndex]?.name).toBe('C');
  });

  it('supports the turn models "free" and "fixed" from the profile (K2)', () => {
    const free: SystemProfile = { ...dnd, turnModel: { kind: 'free', label: 'Frei' } };
    let combat = startCombat('scene', [pc('a', 'A', 5), pc('b', 'B', 5)], free, lt);
    combat = setActed(combat, combat.combatants[0]!.id, true);
    expect(combat.combatants[0]?.acted).toBe(true);
    combat = nextTurn(combat, t);
    expect(combat.round).toBe(2);
    expect(combat.combatants.every((c) => !c.acted)).toBe(true);

    const fixed: SystemProfile = { ...dnd, turnModel: { kind: 'fixed', valueKey: 'ac', label: 'RK' } };
    const slow = { ...pc('s', 'Langsam', 5), blocks: { defense: { kind: 'values' as const, items: [{ key: 'ac', value: 10 }] } } };
    const quick = { ...pc('q', 'Schnell', 5), blocks: { defense: { kind: 'values' as const, items: [{ key: 'ac', value: 17 }] } } };
    combat = startCombat('scene', [slow, quick], fixed, lt);
    expect(combat.combatants.map((c) => [c.name, c.order])).toEqual([
      ['Schnell', 17],
      ['Langsam', 10],
    ]);
  });
});

describe('who can fight (K1)', () => {
  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s: only types with a stat block', (_id, profile) => {
    const types = profile.types.map((x) => x.type).filter((type) => canFight(profile, type));
    expect(types.sort()).toEqual(['creature', 'player-character']);
  });
});
