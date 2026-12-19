import { describe, expect, it } from 'vitest';
import {
  extractLinks,
  fromEditable,
  insertMention,
  linkMarker,
  mentionAt,
  plainText,
  remapLinks,
  segments,
  suggest,
  toEditable,
  unlink,
} from './richText';

const names: Record<string, string> = { a1: 'Merla Dorn', b2: 'Merla', c3: 'Gasthaus Zum Treibholz' };
const nameOf = (id: string) => names[id];
const all = Object.entries(names).map(([id, name]) => ({ id, name }));

describe('rich text links', () => {
  it('extracts linked ids once, in order', () => {
    expect(extractLinks(`${linkMarker('a1')} kennt ${linkMarker('c3')} und ${linkMarker('a1')}`)).toEqual(['a1', 'c3']);
  });

  it('splits text into plain parts and links', () => {
    expect(segments(`Bei ${linkMarker('c3')}.`)).toEqual([
      { kind: 'text', value: 'Bei ' },
      { kind: 'link', id: 'c3' },
      { kind: 'text', value: '.' },
    ]);
  });

  it('shows the current name, so renaming needs no text change', () => {
    const text = `Fragt ${linkMarker('a1')}`;
    expect(plainText(text, nameOf)).toBe('Fragt Merla Dorn');
    names.a1 = 'Merla Treibholz';
    expect(plainText(text, nameOf)).toBe('Fragt Merla Treibholz');
    names.a1 = 'Merla Dorn';
  });

  it('round-trips through editable text', () => {
    const stored = `${linkMarker('a1')} führt ${linkMarker('c3')}, nicht ${linkMarker('b2')}!`;
    const editable = toEditable(stored, nameOf);
    expect(editable.text).toBe('@Merla Dorn führt @Gasthaus Zum Treibholz, nicht @Merla!');
    expect(fromEditable(editable.text, editable.known, all)).toEqual({ text: stored, links: ['a1', 'c3', 'b2'] });
  });

  it('prefers the longest name and ignores case', () => {
    expect(fromEditable('Frag @merla dorn.', [], all).links).toEqual(['a1']);
    expect(fromEditable('Frag @Merla heute', [], all).links).toEqual(['b2']);
  });

  it('keeps the linked entry when two entries share a name', () => {
    const twins = [
      { id: 'x', name: 'Brom' },
      { id: 'y', name: 'Brom' },
    ];
    expect(fromEditable('@Brom', [{ id: 'y', name: 'Brom' }], twins).links).toEqual(['y']);
  });

  it('leaves e-mail addresses and unknown names as text', () => {
    const result = fromEditable('mail@merla.de und @Niemand', [], all);
    expect(result).toEqual({ text: 'mail@merla.de und @Niemand', links: [] });
  });

  it('turns deleted links into plain text and remaps ids', () => {
    expect(unlink(`Siehe ${linkMarker('a1')}`, 'a1', 'Merla Dorn')).toBe('Siehe Merla Dorn');
    expect(remapLinks(linkMarker('a1'), new Map([['a1', 'z9']]))).toBe(linkMarker('z9'));
  });

  it('finds the @ query at the caret and inserts the chosen name', () => {
    const text = 'Wir treffen @Mer';
    const mention = mentionAt(text, text.length);
    expect(mention).toEqual({ start: 12, query: 'Mer' });
    expect(mentionAt('mail@mer', 8)).toBeNull();
    expect(insertMention(text, mention!, text.length, 'Merla Dorn')).toEqual({
      text: 'Wir treffen @Merla Dorn ',
      caret: 24,
    });
  });

  it('suggests at most six names, recently used first', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ id: `id${i}`, name: `Kobold ${i}` }));
    const result = suggest('kob', many, ['id7']);
    expect(result).toHaveLength(6);
    expect(result[0]?.id).toBe('id7');
  });
});
