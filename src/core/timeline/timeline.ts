import { compareKeys, dateKey, isGameDate } from '../calendar/calendar';
import { extractLinks, remapLinks, toRichText, unlink } from '../links/richText';
import { newId, nowIso } from '../model/ids';
import type { CampaignCalendar, Entry, GameDate, Id, Session, TimelineEvent } from '../model/types';

/** Stage 10 (Z1): sessions with their taken-over changes and own events, in the order of the game world. */

export interface DateSpan {
  start: GameDate;
  end: GameDate;
}

/**
 * Game dates of all sessions. A session without its own date begins where the one before ended,
 * unless its time was written as text: then nothing is guessed, neither for it nor for those after it.
 */
export function sessionSpans(calendar: CampaignCalendar, sessions: readonly Session[]): Map<Id, DateSpan> {
  const spans = new Map<Id, DateSpan>();
  let today: GameDate | undefined;
  for (const session of [...sessions].sort((a, b) => a.number - b.number)) {
    const start = session.gameDate ?? (session.recap.timeText.trim() ? undefined : today);
    const startKey = dateKey(calendar, start);
    today = undefined;
    if (!start || !startKey) continue;
    const endKey = session.gameDate && dateKey(calendar, session.gameDateEnd);
    const end = session.gameDateEnd && endKey && compareKeys(endKey, startKey) > 0 ? session.gameDateEnd : start;
    spans.set(session.id, { start, end });
    today = end;
  }
  return spans;
}

/** Whether anything happened in the session yet; otherwise it is still planned. */
export const wasPlayed = (s: Session): boolean =>
  s.liveNotes.length > 0 || s.combats.length > 0 || s.recap.previously.trim() !== '' || s.scenes.some((scene) => scene.playedAt);

/** A change that was taken over from a live note. */
export interface TimelineChange {
  id: Id;
  /** Text with link markers. */
  text: string;
  /** Entry whose history it is in; missing for "Setting & Sonstiges". */
  entryId?: Id;
  status?: string;
}

export type TimelineItem =
  | { kind: 'session'; id: Id; session: Session; span?: DateSpan; changes: TimelineChange[] }
  | { kind: 'event'; id: Id; event: TimelineEvent };

export interface Timeline {
  items: TimelineItem[];
  /** Events without a date (or with one of another calendar). */
  undated: TimelineEvent[];
}

function changesBySession(sessions: readonly Session[], entries: readonly Entry[]): Map<Id, TimelineChange[]> {
  const byNote = new Map<Id, { entryId: Id; status?: string }>();
  for (const entry of entries) {
    for (const item of entry.history) if (item.liveNoteId) byNote.set(item.liveNoteId, { entryId: entry.id, status: item.status });
  }
  return new Map(
    sessions.map((s) => [
      s.id,
      s.liveNotes
        .filter((note) => note.state === 'accepted')
        .sort((a, b) => a.at.localeCompare(b.at))
        .map((note) => ({ id: note.id, text: note.text.text, ...byNote.get(note.id) })),
    ]),
  );
}

export function buildTimeline(
  calendar: CampaignCalendar,
  sessions: readonly Session[],
  events: readonly TimelineEvent[],
  entries: readonly Entry[],
): Timeline {
  const spans = sessionSpans(calendar, sessions);
  const changes = changesBySession(sessions, entries);
  const placed: { item: TimelineItem; key: number[] | null; rank: number }[] = [];
  const undated: TimelineEvent[] = [];

  // Sessions without a date stay next to their neighbours by number.
  const ordered = [...sessions].sort((a, b) => a.number - b.number);
  const keys = ordered.map((s) => dateKey(calendar, spans.get(s.id)?.start));
  const firstKey = keys.find((k) => k !== null) ?? null;
  let lastKey = firstKey;
  ordered.forEach((session, index) => {
    lastKey = keys[index] ?? lastKey;
    placed.push({
      item: { kind: 'session', id: session.id, session, span: spans.get(session.id), changes: changes.get(session.id) ?? [] },
      key: lastKey,
      rank: 1,
    });
  });
  for (const event of [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const key = dateKey(calendar, event.date);
    if (key) placed.push({ item: { kind: 'event', id: event.id, event }, key, rank: event.planned ? 2 : 0 });
    else undated.push(event);
  }
  // As long as no session has a date, events come first: they are the backstory.
  placed.sort((a, b) => {
    if (!a.key || !b.key) return (a.key ? 0 : 1) - (b.key ? 0 : 1);
    return compareKeys(a.key, b.key) || a.rank - b.rank;
  });
  return { items: placed.map((p) => p.item), undated };
}

/** Only what is about one entry: its events, and sessions with changes that name it. */
export function filterTimeline({ items, undated }: Timeline, entryId: Id): Timeline {
  return {
    items: items.flatMap((item): TimelineItem[] => {
      if (item.kind === 'event') return item.event.text.links.includes(entryId) ? [item] : [];
      const changes = item.changes.filter((c) => c.entryId === entryId || extractLinks(c.text).includes(entryId));
      return changes.length ? [{ ...item, changes }] : [];
    }),
    undated: undated.filter((event) => event.text.links.includes(entryId)),
  };
}

/** What is on a day; sessions fill every day from their beginning to their end. */
export function itemsOn(calendar: CampaignCalendar, { items }: Timeline, day: GameDate): TimelineItem[] {
  const at = dateKey(calendar, day);
  if (!at) return [];
  return items.filter((item) => {
    const start = dateKey(calendar, item.kind === 'event' ? item.event.date : item.span?.start);
    const end = item.kind === 'event' ? start : dateKey(calendar, item.span?.end);
    return start !== null && end !== null && compareKeys(start, at) <= 0 && compareKeys(at, end) <= 0;
  });
}

export function buildEvent(title: string, date?: GameDate): TimelineEvent {
  const now = nowIso();
  return { id: newId(), title: title.trim(), text: toRichText(''), ...(date ? { date } : {}), planned: false, createdAt: now, updatedAt: now };
}

/** Links to a deleted entry become its last name. */
export const unlinkEvents = (events: TimelineEvent[], id: Id, name: string): TimelineEvent[] =>
  events.map((e) => (e.text.links.includes(id) ? { ...e, text: toRichText(unlink(e.text.text, id, name)) } : e));

export const remapEvents = (events: TimelineEvent[], map: ReadonlyMap<Id, Id>): TimelineEvent[] =>
  events.map((e) => ({ ...e, text: toRichText(remapLinks(e.text.text, map)) }));

/** Months, seasons and phases that dates of the campaign use; they cannot be removed. */
export function usedCalendarIds(sessions: readonly Session[], events: readonly TimelineEvent[]): Set<Id> {
  const used = new Set<Id>();
  for (const date of [...sessions.flatMap((s) => [s.gameDate, s.gameDateEnd]), ...events.map((e) => e.date)]) {
    if (date?.kind === 'months') used.add(date.month);
    if (date?.kind === 'journeys') for (const id of [date.season, date.phase]) if (id) used.add(id);
  }
  return used;
}

/** Tolerates hand-edited files: what cannot be used is left out. */
export function normalizeEvents(value: unknown): TimelineEvent[] {
  if (!Array.isArray(value)) return [];
  const now = nowIso();
  return (value as Partial<TimelineEvent>[])
    .filter((e) => typeof e === 'object' && e !== null && typeof e.id === 'string')
    .map((e) => {
      const { date, ...rest } = e;
      return {
        ...rest,
        id: e.id as Id,
        title: typeof e.title === 'string' ? e.title : '',
        text: toRichText(typeof e.text?.text === 'string' ? e.text.text : ''),
        ...(isGameDate(date) ? { date } : {}),
        planned: e.planned === true,
        createdAt: e.createdAt ?? now,
        updatedAt: e.updatedAt ?? now,
      };
    });
}
