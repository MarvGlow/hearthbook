import { getBlockDef, getTemplate, localize } from './registry';
import type { SystemProfile } from './types';

/** Style and/or skill named in a text, by the keys of the values blocks behind the dice pool. */
export interface TestRef {
  style?: string;
  skill?: string;
}

export type TestSegment = { kind: 'text'; value: string } | { kind: 'test'; value: string; ref: TestRef };

/** The values blocks of the character that fill the dice pool (Wilderfeast: Stile and Fertigkeiten). */
export function poolBlocks(profile: SystemProfile | undefined) {
  const pool = profile?.dice.pool;
  if (!pool?.countBlock) return undefined;
  const template = getTemplate(profile, 'player-character');
  const styles = getBlockDef(template, pool.countBlock);
  const skills = pool.bonusBlock ? getBlockDef(template, pool.bonusBlock) : undefined;
  return styles ? { styles, skills } : undefined;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Finds tests such as "Trickreiches Handwerk" or "MÄCHTIGER GRIFF". Style names are adjectives and may
 * be inflected. `rules`: the text is a rule text (ability, action card), so a style or skill on its own
 * counts too; elsewhere "Schlag" or "Suche" are usually just words.
 */
export function testMatcher(
  profile: SystemProfile | undefined,
  language: string,
  rules: boolean,
): ((text: string) => TestSegment[]) | undefined {
  const blocks = poolBlocks(profile);
  if (!blocks) return undefined;
  const stem = (label: string) => label.replace(/e$/, '');
  const named = (items: { key: string; label: Parameters<typeof localize>[0] }[] | undefined, form: (label: string) => string) =>
    new Map((items ?? []).map((i) => [form(localize(i.label, language)).toLowerCase(), i.key]));
  const styles = named(blocks.styles.items, stem);
  const skills = named(blocks.skills?.items, (label) => label);
  // Written with a capital or in capitals; lower case would match everyday words.
  const written = (names: Iterable<string>, lower = false) =>
    [...names]
      .sort((a, b) => b.length - a.length)
      .flatMap((n) => [n.charAt(0).toUpperCase() + n.slice(1), n.toUpperCase(), ...(lower ? [n] : [])])
      .map(escape)
      .join('|');
  const ending = '(?:e[rnsm]?|E[RNSM]?)?';
  const edge = '(?![\\p{L}\\p{N}])';
  const pair = `(${written(styles.keys(), rules)})${ending}(?:\\s+|\\s*[+/&]\\s*)(${written(skills.keys())})${edge}`;
  const single = `(${written(styles.keys())})${ending}${edge}|(${written(skills.keys())})${edge}`;
  const parts = [...(skills.size > 0 ? [pair] : []), ...(rules && skills.size > 0 ? [single] : [])];
  if (parts.length === 0) return undefined;
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join('|')})`, 'gu');
  return (text) => {
    const out: TestSegment[] = [];
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      const style = styles.get((match[1] ?? match[3] ?? '').toLowerCase());
      const skill = skills.get((match[2] ?? match[4] ?? '').toLowerCase());
      if (match.index > last) out.push({ kind: 'text', value: text.slice(last, match.index) });
      out.push({ kind: 'test', value: match[0], ref: { ...(style ? { style } : {}), ...(skill ? { skill } : {}) } });
      last = match.index + match[0].length;
    }
    if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
    return out;
  };
}
