import { describe, expect, it } from 'vitest';
import { ENTRY_BASE_TYPES } from '../model/types';
import { BUNDLED_PROFILES, getProfile, localize, validateProfile } from './registry';

describe('bundled profiles', () => {
  it('ships every planned system', () => {
    expect(BUNDLED_PROFILES.map((p) => p.id).sort()).toEqual(['cthulhu', 'custom', 'dnd-2014', 'dnd-2024', 'pf2e', 'wilderfeast']);
  });

  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s only refers to blocks it defines', (_id, profile) => {
    expect(validateProfile(profile)).toEqual([]);
  });

  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s has a template for every base type', (_id, profile) => {
    expect(profile.types.map((t) => t.type).sort()).toEqual([...ENTRY_BASE_TYPES].sort());
  });

  it('has German and English labels', () => {
    const dnd = getProfile('dnd-2024')!;
    const creature = dnd.types.find((t) => t.type === 'creature')!;
    expect(localize(creature.label, 'de')).toBe('Kreatur');
    expect(localize(creature.label, 'en')).toBe('Creature');
  });
});
