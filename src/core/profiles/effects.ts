import type { ActiveCondition } from '../model/types';
import { EFFECT_AREAS, type ConditionDef, type ConditionEffectDef, type EffectArea, type LocalizedText } from './types';

export interface BundledEffect {
  text: LocalizedText;
  tone?: ConditionEffectDef['tone'];
  /** Conditions this effect comes from. */
  sources: ConditionDef[];
}

export interface EffectGroup {
  area: EffectArea;
  effects: BundledEffect[];
}

/**
 * The conditions of the profile plus the own ones someone has (a name and maybe a text), so both
 * are shown the same way.
 */
export function withOwnConditions(active: readonly ActiveCondition[], conditions: ConditionDef[]): ConditionDef[] {
  const known = new Set(conditions.map((c) => c.key));
  const own = active.filter((a) => !known.has(a.key));
  if (own.length === 0) return conditions;
  return [
    ...conditions,
    ...own.map(
      ({ key, text, helpful }): ConditionDef => ({
        key,
        label: key,
        short: text ?? '',
        icon: helpful ? 'sparkles' : 'info',
        ...(helpful ? { helpful } : {}),
        effects: text ? [{ area: 'other', tone: helpful ? 'good' : 'bad', text }] : [],
      }),
    ),
  ];
}

/**
 * The short texts of all active conditions, bundled by area. The same text from two conditions
 * appears once with both sources. This only collects texts; nothing is offset or calculated (X3).
 */
export function bundleEffects(active: { key: string; level: number }[], conditions: ConditionDef[]): EffectGroup[] {
  const defs = new Map(conditions.map((c) => [c.key, c]));
  const groups = new Map<EffectArea, Map<string, BundledEffect>>();
  for (const { key, level } of active) {
    const def = defs.get(key);
    if (!def) continue;
    // A condition without effects still says what it does.
    const effects: ConditionEffectDef[] = def.effects ?? [{ area: 'other', text: def.short }];
    for (const { area, tone, text, fromLevel, toLevel } of effects) {
      if (level < (fromLevel ?? 0) || level > (toLevel ?? Number.POSITIVE_INFINITY)) continue;
      const group = groups.get(area) ?? new Map<string, BundledEffect>();
      groups.set(area, group);
      const id = `${tone ?? ''}|${JSON.stringify(text)}`;
      const known = group.get(id);
      if (known) known.sources.push(def);
      else group.set(id, { text, tone, sources: [def] });
    }
  }
  return EFFECT_AREAS.flatMap((area) => {
    const group = groups.get(area);
    return group ? [{ area, effects: [...group.values()] }] : [];
  });
}
