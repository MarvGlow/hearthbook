import { localize } from './registry';
import type { GlossaryTerm, RuleLinkDef, SystemProfile } from './types';

/** A glossary term as the text display needs it (R2). */
export interface ResolvedTerm {
  key: string;
  /** Term in the language of the UI, e.g. "Vergiftet". */
  term: string;
  short: string;
  color: NonNullable<GlossaryTerm['color']>;
  /** The term in another language, for rule sources written in it. */
  termIn: (language: string) => string;
}

/**
 * Terms of a profile: its glossary plus its conditions (as color "condition").
 * A glossary term wins over a condition with the same key or name.
 */
export function glossaryTerms(profile: SystemProfile | undefined, language: string): ResolvedTerm[] {
  if (!profile) return [];
  const out: ResolvedTerm[] = [];
  const seen = new Set<string>();
  const add = (term: ResolvedTerm) => {
    const name = term.term.trim().toLowerCase();
    if (!name || seen.has(`key:${term.key}`) || seen.has(`name:${name}`)) return;
    seen.add(`key:${term.key}`);
    seen.add(`name:${name}`);
    out.push(term);
  };
  for (const g of profile.glossary) {
    add({
      key: g.key,
      term: localize(g.term, language),
      short: localize(g.short, language),
      color: g.color ?? 'neutral',
      termIn: (lng) => localize(g.term, lng),
    });
  }
  for (const c of profile.lists.conditions) {
    add({
      key: c.key,
      term: localize(c.label, language),
      short: localize(c.short, language),
      color: 'condition',
      termIn: (lng) => localize(c.label, lng),
    });
  }
  return out;
}

export type GlossarySegment = { kind: 'text'; value: string } | { kind: 'term'; value: string; term: ResolvedTerm };

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Matcher for a list of terms; built once per profile and language. */
export function glossaryMatcher(terms: ResolvedTerm[]): (text: string) => GlossarySegment[] {
  if (terms.length === 0) return (text) => (text ? [{ kind: 'text', value: text }] : []);
  const byName = new Map(terms.map((t) => [t.term.toLowerCase(), t]));
  const alternatives = [...byName.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  // Whole words only, case ignored: "vergiftet" and "Vergiftet" match, "unvergiftet" does not.
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(${alternatives.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  return (text) => {
    const out: GlossarySegment[] = [];
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      const term = byName.get(match[0].toLowerCase());
      if (!term) continue;
      if (match.index > last) out.push({ kind: 'text', value: text.slice(last, match.index) });
      out.push({ kind: 'term', value: match[0], term });
      last = match.index + match[0].length;
    }
    if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
    return out;
  };
}

/** R3: search link for a term; the term is taken in the language of the rule source. */
export function ruleLinkUrl(link: RuleLinkDef, term: string): string {
  return link.urlTemplate.split('{term}').join(encodeURIComponent(term.trim()));
}
