import { compareKeys, dateKey, nextDate } from '../../core/calendar/calendar';
import { db } from '../../core/db/database';
import { toRichText } from '../../core/links/richText';
import { nowIso } from '../../core/model/ids';
import type { CampaignCalendar, GameDate, Id, TimelineEvent } from '../../core/model/types';
import { saving } from '../../core/ui/saveStatus';
import { mutateSession } from '../sessions/sessionRepo';

async function mutateEvents(campaignId: Id, change: (events: TimelineEvent[]) => TimelineEvent[]): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) throw new Error(`Campaign ${campaignId} not found`);
      await db.campaigns.update(campaignId, { events: change(campaign.events ?? []), updatedAt: nowIso() });
    }),
  );
}

export const addEvent = (campaignId: Id, event: TimelineEvent): Promise<void> => mutateEvents(campaignId, (events) => [...events, event]);

export type EventPatch = Partial<Pick<TimelineEvent, 'title' | 'planned' | 'date'>> & { text?: string };

/** `date: undefined` in the patch takes the date away. */
export function updateEvent(campaignId: Id, id: Id, { text, ...patch }: EventPatch): Promise<void> {
  return mutateEvents(campaignId, (events) =>
    events.map((e) => (e.id === id ? { ...e, ...patch, ...(text === undefined ? {} : { text: toRichText(text) }), updatedAt: nowIso() } : e)),
  );
}

export const deleteEvent = (campaignId: Id, id: Id): Promise<void> => mutateEvents(campaignId, (events) => events.filter((e) => e.id !== id));

/** Changes the calendar; `fallback` is what the campaign used so far without having its own. */
export async function updateCalendar(
  campaignId: Id,
  fallback: CampaignCalendar,
  change: (calendar: CampaignCalendar) => CampaignCalendar,
): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) return;
      await db.campaigns.update(campaignId, { calendar: change(campaign.calendar ?? fallback), updatedAt: nowIso() });
    }),
  );
}

const isAfter = (calendar: CampaignCalendar, a: GameDate | undefined, b: GameDate): boolean => {
  const [ka, kb] = [dateKey(calendar, a), dateKey(calendar, b)];
  return ka !== null && kb !== null && compareKeys(ka, kb) > 0;
};

/** Sets when the session begins; without a date the session has none of its own any more. */
export function setSessionStart(sessionId: Id, calendar: CampaignCalendar, date: GameDate | undefined): Promise<void> {
  return mutateSession(sessionId, (s) => {
    if (date) s.gameDate = date;
    else delete s.gameDate;
    if (!date || !isAfter(calendar, s.gameDateEnd, date)) delete s.gameDateEnd;
  });
}

/** Sets "today" at the table. `start`: where the session begins as long as it has no date of its own. */
export function setSessionToday(sessionId: Id, calendar: CampaignCalendar, date: GameDate, start: GameDate | undefined): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const from = dateKey(calendar, s.gameDate) ? s.gameDate : start;
    if (from && isAfter(calendar, date, from)) {
      s.gameDate = from;
      s.gameDateEnd = date;
    } else {
      s.gameDate = date;
      delete s.gameDateEnd;
    }
  });
}

/** "+1 Tag" or the next phase. Reads the stored date, so two quick taps count as two. */
export function advanceSession(sessionId: Id, calendar: CampaignCalendar, start: GameDate): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const from = s.gameDate && dateKey(calendar, s.gameDate) ? s.gameDate : start;
    const today = s.gameDateEnd && isAfter(calendar, s.gameDateEnd, from) ? s.gameDateEnd : from;
    s.gameDate = from;
    s.gameDateEnd = nextDate(calendar, today);
  });
}

/** Note about the time (N6). `start` is kept as the session's own date, because a note alone means "no date known". */
export function setTimeText(sessionId: Id, timeText: string, start: GameDate | undefined): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.recap = { ...s.recap, timeText };
    if (start) s.gameDate ??= start;
  });
}
