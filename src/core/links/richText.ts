import type { Id, RichText } from '../model/types';

/**
 * Links are stored as markers by id inside plain text: "Knows {{link:7f3a}} for years".
 * The name is never stored in the text, so renaming an entry never breaks a link.
 */
const LINK_PATTERN = /\{\{link:([^}\s]+)\}\}/g;

export function linkMarker(id: Id): string {
  return `{{link:${id}}}`;
}

/** All linked ids in order of first appearance, without duplicates. */
export function extractLinks(text: string): Id[] {
  const ids = new Set<Id>();
  for (const match of text.matchAll(LINK_PATTERN)) ids.add(match[1] as Id);
  return [...ids];
}

export function toRichText(text: string): RichText {
  return { text, links: extractLinks(text) };
}

export const emptyRichText = (): RichText => ({ text: '', links: [] });

export type Segment = { kind: 'text'; value: string } | { kind: 'link'; id: Id };

/** Splits text into plain parts and links, for display. */
export function segments(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK_PATTERN)) {
    const index = match.index;
    if (index > last) out.push({ kind: 'text', value: text.slice(last, index) });
    out.push({ kind: 'link', id: match[1] as Id });
    last = index + match[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', value: text.slice(last) });
  return out;
}

/** Plain text with the current names, e.g. for search or for a deleted link. */
export function plainText(text: string, nameOf: (id: Id) => string | undefined): string {
  return text.replace(LINK_PATTERN, (marker, id: string) => nameOf(id) ?? marker);
}

/** Replaces every link to `id` with its last name as plain text (used when an entry is deleted). */
export function unlink(text: string, id: Id, name: string): string {
  return text.split(linkMarker(id)).join(name);
}

/** Replaces ids in all markers, e.g. when importing a copy with new ids. Unknown ids stay. */
export function remapLinks(text: string, map: ReadonlyMap<Id, Id>): string {
  return text.replace(LINK_PATTERN, (marker, id: string) => {
    const next = map.get(id);
    return next ? linkMarker(next) : marker;
  });
}

export interface LinkTarget {
  id: Id;
  name: string;
}

export interface EditableText {
  /** Text as the user edits it, links written as "@Name". */
  text: string;
  /** The links that were in the text when editing began; they win over other entries with the same name. */
  known: LinkTarget[];
}

/** Turns stored text into editable text with "@Name". */
export function toEditable(text: string, nameOf: (id: Id) => string | undefined): EditableText {
  const known: LinkTarget[] = [];
  const editable = text.replace(LINK_PATTERN, (marker, id: string) => {
    const name = nameOf(id);
    if (name === undefined) return marker;
    known.push({ id, name });
    return `@${name}`;
  });
  return { text: editable, known };
}

const BOUNDARY_BEFORE = /[\s([{"'„“‚‘«»/–—-]/u;
const BOUNDARY_AFTER = /[\s.,;:!?)\]}"'“”‘’«»/–—-]/u;

function isBoundaryBefore(text: string, index: number): boolean {
  return index === 0 || BOUNDARY_BEFORE.test(text.charAt(index - 1));
}

function isBoundaryAfter(text: string, index: number): boolean {
  return index >= text.length || BOUNDARY_AFTER.test(text.charAt(index));
}

/**
 * Turns edited text back into stored text: every "@Name" that matches an entry
 * becomes a marker. The longest name wins ("@Merla Dorn" before "@Merla");
 * with equal names the links from `known` win. Case is ignored.
 * "@" inside a word (e.g. an e-mail address) and unknown names stay plain text.
 */
export function fromEditable(text: string, known: LinkTarget[], candidates: LinkTarget[]): RichText {
  const ordered = [...known, ...candidates]
    .filter((c) => c.name.trim().length > 0)
    .map((c, order) => ({ ...c, lower: c.name.toLowerCase(), order }))
    .sort((a, b) => b.name.length - a.name.length || a.order - b.order);
  const lowerText = text.toLowerCase();

  let out = '';
  let i = 0;
  while (i < text.length) {
    const at = text.indexOf('@', i);
    if (at < 0) break;
    out += text.slice(i, at);
    let matched = false;
    if (isBoundaryBefore(text, at)) {
      for (const c of ordered) {
        const end = at + 1 + c.name.length;
        if (lowerText.startsWith(c.lower, at + 1) && isBoundaryAfter(text, end)) {
          out += linkMarker(c.id);
          i = end;
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      out += '@';
      i = at + 1;
    }
  }
  out += text.slice(i);
  return toRichText(out);
}

export interface MentionQuery {
  /** Position of the "@". */
  start: number;
  /** What was typed after the "@" up to the caret. */
  query: string;
}

/** The "@…" the caret is in, if any. A query ends at a line break and is at most 40 characters long. */
export function mentionAt(text: string, caret: number): MentionQuery | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf('@');
  if (at < 0 || !isBoundaryBefore(text, at)) return null;
  const query = before.slice(at + 1);
  if (query.includes('\n') || query.length > 40 || query.startsWith(' ')) return null;
  return { start: at, query };
}

/** Replaces the "@query" at `mention` with "@Name " and returns the new text and caret. */
export function insertMention(
  text: string,
  mention: MentionQuery,
  caret: number,
  name: string,
): { text: string; caret: number } {
  const inserted = `@${name} `;
  const after = text.slice(caret).replace(/^ /, '');
  return { text: text.slice(0, mention.start) + inserted + after, caret: mention.start + inserted.length };
}

/**
 * Suggestions for "@query": names containing the query, at most `limit`,
 * recently used first, then alphabetical.
 */
export function suggest<T extends LinkTarget>(
  query: string,
  targets: T[],
  recentIds: Id[],
  limit = 6,
): T[] {
  const q = query.trim().toLowerCase();
  const rank = new Map(recentIds.map((id, index) => [id, index]));
  return targets
    .filter((t) => t.name.toLowerCase().includes(q))
    .sort((a, b) => {
      const ra = rank.get(a.id) ?? Number.POSITIVE_INFINITY;
      const rb = rank.get(b.id) ?? Number.POSITIVE_INFINITY;
      if (ra !== rb) return ra - rb;
      const sa = a.name.toLowerCase().startsWith(q) ? 0 : 1;
      const sb = b.name.toLowerCase().startsWith(q) ? 0 : 1;
      return sa - sb || a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}
