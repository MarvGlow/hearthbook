import type { CalendarName, CampaignCalendar, GameDate, Id } from '../model/types';
import { localize } from '../profiles/registry';
import type { LocalizedText, SystemProfile } from '../profiles/types';

/** Stage 10 (Z2): dates of the game world. Everything here is pure; texts come in as parameters. */

const DAY_MS = 86_400_000;
const mod = (n: number, by: number): number => ((n % by) + by) % by;

const DEFAULT_SEASONS: { key: string; name: LocalizedText }[] = [
  { key: 'spring', name: { de: 'Frühling', en: 'Spring' } },
  { key: 'summer', name: { de: 'Sommer', en: 'Summer' } },
  { key: 'autumn', name: { de: 'Herbst', en: 'Autumn' } },
  { key: 'winter', name: { de: 'Winter', en: 'Winter' } },
];

/** The calendar a campaign has until it sets up its own. */
export function defaultCalendar(profile: SystemProfile | undefined, language: string): CampaignCalendar {
  const from = profile?.calendar;
  return {
    kind: from?.kind ?? 'months',
    startYear: from?.startYear ?? 1,
    months: [],
    weekdays: [],
    firstWeekday: 0,
    useYears: true,
    useSeasons: true,
    seasons: DEFAULT_SEASONS.map((s) => ({ id: s.key, name: localize(s.name, language) })),
    phases: (from?.phases ?? []).map((p) => ({ id: p.key, name: localize(p.name, language) })),
  };
}

/** Own months have to be set up before there can be dates. */
export const calendarReady = (calendar: CampaignCalendar): boolean => calendar.kind !== 'months' || calendar.months.length > 0;

/** Calendars with days have a month view. */
export const hasDays = (calendar: CampaignCalendar): boolean => calendar.kind !== 'journeys' && calendarReady(calendar);

const daysPerYear = (calendar: CampaignCalendar): number => calendar.months.reduce((sum, m) => sum + m.days, 0);

function gregorianOrdinal(year: number, monthIndex: number, day: number): number {
  const date = new Date(0);
  // Not Date.UTC: it reads the years 0–99 as 1900–1999.
  date.setUTCFullYear(year, monthIndex, day);
  return Math.round(date.getTime() / DAY_MS);
}

/** A day of a calendar with days, with the month as its position in the year. */
export interface DayParts {
  year: number;
  monthIndex: number;
  day: number;
}

export function dayParts(calendar: CampaignCalendar, date: GameDate): DayParts | null {
  if (date.kind !== calendar.kind || date.kind === 'journeys') return null;
  if (date.kind === 'gregorian') return { year: date.year, monthIndex: date.month - 1, day: date.day };
  const monthIndex = calendar.months.findIndex((m) => m.id === date.month);
  const month = calendar.months[monthIndex];
  // A month made shorter later keeps its dates, on its last day.
  return month ? { year: date.year, monthIndex, day: Math.min(date.day, month.days) } : null;
}

export function dateFromParts(calendar: CampaignCalendar, { year, monthIndex, day }: DayParts): GameDate {
  if (calendar.kind === 'gregorian') return { kind: 'gregorian', year, month: monthIndex + 1, day };
  return { kind: 'months', year, month: calendar.months[monthIndex]?.id ?? '', day };
}

function ordinal(calendar: CampaignCalendar, { year, monthIndex, day }: DayParts): number {
  if (calendar.kind === 'gregorian') return gregorianOrdinal(year, monthIndex, day);
  const before = calendar.months.slice(0, monthIndex).reduce((sum, m) => sum + m.days, 0);
  return year * daysPerYear(calendar) + before + day - 1;
}

function fromOrdinal(calendar: CampaignCalendar, value: number): DayParts {
  if (calendar.kind === 'gregorian') {
    const date = new Date(value * DAY_MS);
    return { year: date.getUTCFullYear(), monthIndex: date.getUTCMonth(), day: date.getUTCDate() };
  }
  const length = daysPerYear(calendar);
  let rest = mod(value, length);
  let monthIndex = 0;
  for (const month of calendar.months) {
    if (rest < month.days) break;
    rest -= month.days;
    monthIndex++;
  }
  return { year: Math.floor(value / length), monthIndex, day: rest + 1 };
}

const indexOf = (names: CalendarName[], id: Id | undefined): number => names.findIndex((n) => n.id === id);

/** Sortable position of a date; null if the date belongs to another kind of calendar or its month is gone. */
export function dateKey(calendar: CampaignCalendar, date: GameDate | undefined): number[] | null {
  if (!date || date.kind !== calendar.kind) return null;
  if (date.kind === 'journeys') {
    return [
      calendar.useYears ? (date.year ?? calendar.startYear) : 0,
      calendar.useSeasons ? Math.max(0, indexOf(calendar.seasons, date.season)) : 0,
      date.journey ?? 0,
      date.journey === undefined ? 0 : Math.max(0, indexOf(calendar.phases, date.phase)),
    ];
  }
  const parts = dayParts(calendar, date);
  return parts && [ordinal(calendar, parts)];
}

export function compareKeys(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Date the pickers start with as long as none is known. */
export function firstDate(calendar: CampaignCalendar): GameDate {
  if (calendar.kind !== 'journeys') return dateFromParts(calendar, { year: calendar.startYear, monthIndex: 0, day: 1 });
  return {
    kind: 'journeys',
    year: calendar.startYear,
    season: calendar.seasons[0]?.id,
    journey: 1,
    phase: calendar.phases[0]?.id,
  };
}

/** The next day; with journeys the next phase, and after the last phase the next journey. */
export function nextDate(calendar: CampaignCalendar, date: GameDate): GameDate {
  if (date.kind === 'journeys') {
    const { phases } = calendar;
    if (date.journey === undefined) return { ...date, journey: 1, phase: phases[0]?.id };
    const next = phases[indexOf(phases, date.phase) + 1];
    return next ? { ...date, phase: next.id } : { ...date, journey: date.journey + 1, phase: phases[0]?.id };
  }
  const parts = dayParts(calendar, date);
  return parts ? dateFromParts(calendar, fromOrdinal(calendar, ordinal(calendar, parts) + 1)) : date;
}

/** Month `by` months away from the given one. */
export function shiftMonth(calendar: CampaignCalendar, { year, monthIndex }: DayParts, by: number): DayParts {
  const count = calendar.kind === 'gregorian' ? 12 : calendar.months.length;
  const total = year * count + monthIndex + by;
  return { year: Math.floor(total / count), monthIndex: mod(total, count), day: 1 };
}

const gregorianFormat = (language: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' });
const gregorianDate = (year: number, monthIndex: number, day: number) => new Date(gregorianOrdinal(year, monthIndex, day) * DAY_MS);

export function monthNames(calendar: CampaignCalendar, language: string): string[] {
  if (calendar.kind !== 'gregorian') return calendar.months.map((m) => m.name);
  const format = gregorianFormat(language, { month: 'long' });
  return Array.from({ length: 12 }, (_, i) => format.format(gregorianDate(2001, i, 1)));
}

/** Monday first. */
export function gregorianWeekdays(language: string, style: 'short' | 'long' = 'long'): string[] {
  const format = gregorianFormat(language, { weekday: style });
  // 1 January 2001 was a Monday.
  return Array.from({ length: 7 }, (_, i) => format.format(gregorianDate(2001, 0, i + 1)));
}

export interface MonthPage {
  days: number;
  /** Names of the columns; empty if the calendar has no weekdays. */
  weekdays: string[];
  /** Column of the first day. */
  offset: number;
}

export function monthPage(calendar: CampaignCalendar, { year, monthIndex }: DayParts, language: string): MonthPage {
  const first = ordinal(calendar, { year, monthIndex, day: 1 });
  if (calendar.kind === 'gregorian') {
    const next = shiftMonth(calendar, { year, monthIndex, day: 1 }, 1);
    // Day 0 (1 January 1970) was a Thursday.
    return { days: ordinal(calendar, next) - first, weekdays: gregorianWeekdays(language), offset: mod(first + 3, 7) };
  }
  const { weekdays, startYear, firstWeekday } = calendar;
  const anchor = ordinal(calendar, { year: startYear, monthIndex: 0, day: 1 });
  return {
    days: calendar.months[monthIndex]?.days ?? 0,
    weekdays,
    offset: weekdays.length ? mod(first - anchor + firstWeekday, weekdays.length) : 0,
  };
}

/** Texts a date needs in the language of the UI. */
export interface DateWords {
  language: string;
  year: (year: string) => string;
  journey: (journey: number) => string;
}

const dayText = (day: number, language: string): string => (language.startsWith('de') ? `${day}.` : `${day}`);

function yearText(calendar: CampaignCalendar, year: number): string {
  const suffix = calendar.yearSuffix?.trim();
  return `${String(year).replace('-', '−')}${suffix ? ` ${suffix}` : ''}`;
}

function journeyParts(calendar: CampaignCalendar, date: GameDate & { kind: 'journeys' }, words: DateWords) {
  const season = calendar.useSeasons ? calendar.seasons.find((s) => s.id === date.season)?.name : undefined;
  const year = calendar.useYears && date.year !== undefined ? words.year(yearText(calendar, date.year)) : undefined;
  const journey = date.journey === undefined ? undefined : words.journey(date.journey);
  const phase = date.journey === undefined ? undefined : calendar.phases.find((p) => p.id === date.phase)?.name;
  return { base: [[season, year].filter(Boolean).join(', '), journey].filter(Boolean).join(' · '), phase };
}

/** e.g. "14. Nebelmond 312" or "Winter, Jahr 2 · Reise 3 · Jagd"; undefined if the date does not fit the calendar. */
export function formatDate(calendar: CampaignCalendar, date: GameDate | undefined, words: DateWords): string | undefined {
  if (!date || date.kind !== calendar.kind) return undefined;
  if (date.kind === 'journeys') {
    const { base, phase } = journeyParts(calendar, date, words);
    return [base, phase].filter(Boolean).join(' · ');
  }
  const parts = dayParts(calendar, date);
  if (!parts) return undefined;
  if (date.kind === 'gregorian') {
    return gregorianFormat(words.language, { dateStyle: 'long' }).format(gregorianDate(parts.year, parts.monthIndex, parts.day));
  }
  return `${dayText(parts.day, words.language)} ${calendar.months[parts.monthIndex]?.name} ${yearText(calendar, parts.year)}`;
}

/** e.g. "14.–16. Nebelmond 312"; a range within one day is that day. */
export function formatRange(calendar: CampaignCalendar, start: GameDate, end: GameDate, words: DateWords): string | undefined {
  const from = dateKey(calendar, start);
  const to = dateKey(calendar, end);
  if (!from || !to || compareKeys(from, to) === 0) return formatDate(calendar, start, words);
  if (start.kind === 'journeys' && end.kind === 'journeys') {
    const a = journeyParts(calendar, start, words);
    const b = journeyParts(calendar, end, words);
    if (a.base === b.base && a.phase && b.phase) return `${a.base} · ${a.phase} – ${b.phase}`;
  }
  const a = dayParts(calendar, start);
  const b = dayParts(calendar, end);
  if (a && b && calendar.kind === 'gregorian') {
    return gregorianFormat(words.language, { dateStyle: 'long' }).formatRange(
      gregorianDate(a.year, a.monthIndex, a.day),
      gregorianDate(b.year, b.monthIndex, b.day),
    );
  }
  const last = formatDate(calendar, end, words);
  if (a && b && a.year === b.year) {
    const day = dayText(a.day, words.language);
    if (a.monthIndex === b.monthIndex) return `${day}–${last}`;
    return `${day} ${calendar.months[a.monthIndex]?.name} – ${last}`;
  }
  return `${formatDate(calendar, start, words)} – ${last}`;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isInt = (value: unknown): value is number => Number.isSafeInteger(value);
const optional = (value: unknown, check: (v: unknown) => boolean): boolean => value === undefined || check(value);
const isString = (value: unknown): value is string => typeof value === 'string';

export function isGameDate(value: unknown): value is GameDate {
  if (!isObject(value)) return false;
  if (value.kind === 'journeys') {
    return optional(value.year, isInt) && optional(value.season, isString) && optional(value.journey, isInt) && optional(value.phase, isString);
  }
  if (!isInt(value.year) || !isInt(value.day) || value.day < 1) return false;
  if (value.kind === 'months') return isString(value.month);
  return value.kind === 'gregorian' && isInt(value.month) && value.month >= 1 && value.month <= 12 && value.day <= 31;
}

const names = (value: unknown): CalendarName[] =>
  Array.isArray(value) ? value.filter((n) => isObject(n) && isString(n.id) && isString(n.name)).map((n) => ({ ...n })) : [];

export const MAX_MONTH_DAYS = 400;

/** Tolerates hand-edited files: what cannot be used is left out. */
export function normalizeCalendar(value: unknown): CampaignCalendar | undefined {
  if (!isObject(value)) return undefined;
  const { kind } = value;
  if (kind !== 'months' && kind !== 'gregorian' && kind !== 'journeys') return undefined;
  const weekdays = Array.isArray(value.weekdays) ? value.weekdays.filter(isString) : [];
  return {
    kind,
    startYear: isInt(value.startYear) ? value.startYear : 1,
    ...(isString(value.yearSuffix) && value.yearSuffix ? { yearSuffix: value.yearSuffix } : {}),
    months: names(value.months).map((m) => {
      const { days } = m as { days?: unknown };
      return { ...m, days: isInt(days) ? Math.min(MAX_MONTH_DAYS, Math.max(1, days)) : 30 };
    }),
    weekdays,
    firstWeekday: isInt(value.firstWeekday) && weekdays[value.firstWeekday] !== undefined ? value.firstWeekday : 0,
    useYears: value.useYears !== false,
    useSeasons: value.useSeasons !== false,
    seasons: names(value.seasons),
    phases: names(value.phases),
  };
}
