import { describe, expect, it } from 'vitest';
import { glossaryMatcher, glossaryTerms, ruleLinkUrl } from './glossary';
import { getProfile, validateProfile } from './registry';

const dnd = getProfile('dnd-2024')!;

describe('glossary (R2, R3)', () => {
  it('takes the glossary and the conditions of the profile', () => {
    const terms = glossaryTerms(dnd, 'de');
    expect(terms.find((t) => t.key === 'advantage')).toMatchObject({ term: 'Vorteil', color: 'neutral' });
    expect(terms.find((t) => t.key === 'poisoned')).toMatchObject({ term: 'Vergiftet', color: 'condition' });
    expect(glossaryTerms(dnd, 'en').find((t) => t.key === 'poisoned')?.term).toBe('Poisoned');
    expect(new Set(terms.map((t) => t.key)).size).toBe(terms.length);
  });

  it('finds whole words, ignoring case, longest term first', () => {
    const match = glossaryMatcher(glossaryTerms(dnd, 'de'));
    const segments = match('Der Kobold ist vergiftet und hat Vorteil. Unvergiftet bleibt Text.');
    expect(segments.filter((s) => s.kind === 'term').map((s) => s.value)).toEqual(['vergiftet', 'Vorteil']);
    expect(segments.map((s) => s.value).join('')).toBe('Der Kobold ist vergiftet und hat Vorteil. Unvergiftet bleibt Text.');
  });

  it('prefers the longer term when one contains another', () => {
    const match = glossaryMatcher([
      { key: 'a', term: 'Rettungswurf', short: '', color: 'neutral', termIn: () => '' },
      { key: 'b', term: 'Todesrettungswurf', short: '', color: 'neutral', termIn: () => '' },
      { key: 'c', term: 'Schwieriges Gelände', short: '', color: 'neutral', termIn: () => '' },
    ]);
    const terms = match('Todesrettungswurf im schwierigen Gelände, schwieriges Gelände!').filter((s) => s.kind === 'term');
    expect(terms.map((s) => s.kind === 'term' && s.term.key)).toEqual(['b', 'c']);
  });

  it('builds the search link with the term in the language of the source', () => {
    const link = dnd.ruleLinks[0]!;
    const poisoned = glossaryTerms(dnd, 'de').find((t) => t.key === 'poisoned')!;
    expect(ruleLinkUrl(link, poisoned.termIn(link.language ?? 'de'))).toBe('https://www.dndbeyond.com/search?q=Poisoned');
    expect(ruleLinkUrl({ label: 'x', urlTemplate: 'https://example.org/?q={term}' }, 'Schwieriges Gelände')).toBe(
      'https://example.org/?q=Schwieriges%20Gel%C3%A4nde',
    );
  });

  it('keeps the profile valid', () => {
    expect(validateProfile(dnd)).toEqual([]);
  });
});
