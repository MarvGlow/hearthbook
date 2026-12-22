import { describe, expect, it } from 'vitest';
import { bundleEffects } from './effects';
import { BUNDLED_PROFILES, getProfile, localize } from './registry';
import { EFFECT_AREAS, type ConditionDef } from './types';

const conditions: ConditionDef[] = [
  {
    key: 'dazed',
    label: 'Verdattert',
    short: 'Weiß nicht, wo oben ist.',
    effects: [
      { area: 'movement', tone: 'bad', text: 'Taumelt' },
      { area: 'rolls', tone: 'bad', text: 'Würfe: Nachteil' },
    ],
  },
  {
    key: 'soaked',
    label: 'Durchnässt',
    short: 'Tropfnass.',
    maxLevel: 3,
    effects: [
      { area: 'rolls', tone: 'bad', text: 'Würfe: Nachteil' },
      { area: 'movement', tone: 'bad', text: 'Halb so schnell', fromLevel: 2, toLevel: 2 },
      { area: 'movement', tone: 'bad', text: 'Steht still', fromLevel: 3 },
    ],
  },
  { key: 'lucky', label: 'Vom Glück geküsst', short: 'Heute klappt alles.' },
];
const texts = (active: { key: string; level: number }[]) =>
  bundleEffects(active, conditions).map((g) => [g.area, ...g.effects.map((e) => localize(e.text, 'de'))]);

describe('bundled effects of conditions', () => {
  it('groups by area in a fixed order and shows the same text once with all sources', () => {
    const groups = bundleEffects([{ key: 'dazed', level: 1 }, { key: 'soaked', level: 1 }], conditions);
    expect(groups.map((g) => g.area)).toEqual(['rolls', 'movement']);
    expect(groups[0]?.effects).toHaveLength(1);
    expect(groups[0]?.effects[0]?.sources.map((s) => s.key)).toEqual(['dazed', 'soaked']);
  });

  it('follows the level', () => {
    expect(texts([{ key: 'soaked', level: 1 }])).toEqual([['rolls', 'Würfe: Nachteil']]);
    expect(texts([{ key: 'soaked', level: 2 }])[1]).toEqual(['movement', 'Halb so schnell']);
    expect(texts([{ key: 'soaked', level: 3 }])[1]).toEqual(['movement', 'Steht still']);
  });

  it('falls back to the short text and skips unknown conditions', () => {
    expect(texts([{ key: 'lucky', level: 1 }, { key: 'eigener Zustand', level: 1 }])).toEqual([['other', 'Heute klappt alles.']]);
  });

  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s has effects in both languages for every condition', (_id, profile) => {
    for (const condition of profile.lists.conditions) {
      expect(condition.effects?.length, condition.key).toBeGreaterThan(0);
      for (const effect of condition.effects ?? []) {
        expect(EFFECT_AREAS).toContain(effect.area);
        expect(typeof effect.text === 'object' && effect.text.de && effect.text.en, condition.key).toBeTruthy();
      }
      // Every level says something.
      for (let level = 1; level <= (condition.maxLevel ?? 1); level++) {
        expect(bundleEffects([{ key: condition.key, level }], [condition]), `${condition.key} ${level}`).not.toEqual([]);
      }
    }
  });

  it('keeps the exhaustion of both D&D editions apart', () => {
    const at = (id: string, level: number) =>
      bundleEffects([{ key: 'exhaustion', level }], getProfile(id)?.lists.conditions ?? []).flatMap((g) => g.effects.map((e) => localize(e.text, 'de')));
    expect(at('dnd-2014', 1)).not.toContain('Bewegungsrate halbiert');
    expect(at('dnd-2014', 2)).toContain('Bewegungsrate halbiert');
    expect(at('dnd-2014', 5)).toContain('Bewegungsrate 0');
    expect(at('dnd-2014', 5)).not.toContain('Bewegungsrate halbiert');
    expect(at('dnd-2024', 1)).toContain('W20-Würfe: −2 je Stufe');
  });
});
