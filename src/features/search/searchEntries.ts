import { plainText } from '../../core/links/richText';
import type { Entry, Id } from '../../core/model/types';

/**
 * G5: finds entries by name, tag or text. Name matches come first, then tags, then text.
 * Archived entries are left out (they are only in the archive).
 */
export function searchEntries<T extends Entry>(
  query: string,
  entries: T[],
  nameOf: (id: Id) => string | undefined,
  limit = 30,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: { entry: T; score: number }[] = [];
  for (const entry of entries) {
    if (entry.archived) continue;
    const name = entry.name.toLowerCase();
    let score = 0;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 80;
    else if (name.includes(q)) score = 60;
    else if (entry.tags.some((tag) => tag.toLowerCase().includes(q))) score = 40;
    else {
      const text = [entry.summary, entry.body.text].map((s) => plainText(s, nameOf)).join(' ').toLowerCase();
      if (text.includes(q)) score = 20;
    }
    if (score > 0) scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0, limit)
    .map((s) => s.entry);
}
