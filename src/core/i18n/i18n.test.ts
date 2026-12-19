import { describe, expect, it } from 'vitest';
import de from './de.json';
import en from './en.json';

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('translations', () => {
  it('English has exactly the same keys as German', () => {
    expect(keys(en).sort()).toEqual(keys(de).sort());
  });

  it('no text is empty', () => {
    for (const [lng, res] of Object.entries({ de, en })) {
      for (const key of keys(res)) {
        const value = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], res);
        expect(value, `${lng}:${key}`).not.toBe('');
      }
    }
  });
});
