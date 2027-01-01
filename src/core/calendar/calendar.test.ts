import { describe, expect, it } from 'vitest';
import type { CampaignCalendar, GameDate } from '../model/types';
import { getProfile } from '../profiles/registry';
import { calendarReady, compareKeys, dateKey, defaultCalendar, formatDate, formatRange, monthPage, nextDate, normalizeCalendar, shiftMonth, type DateWords } from './calendar';
import { monthsFromTemplate } from './templates';

const de: DateWords = { language: 'de', year: (y) => `Jahr ${y}`, journey: (n) => `Reise ${n}` };
const own: CampaignCalendar = {
  ...defaultCalendar(undefined, 'de'),
  startYear: 312,
  months: [
    { id: 'tau', name: 'Taumond', days: 30 },
    { id: 'nebel', name: 'Nebelmond', days: 20 },
  ],
  weekdays: ['Herdtag', 'Markttag', 'Ruhetag'],
  firstWeekday: 1,
};
const on = (year: number, month: string, day: number): GameDate => ({ kind: 'months', year, month, day });
const real = defaultCalendar(getProfile('cthulhu'), 'de');
const realOn = (year: number, month: number, day: number): GameDate => ({ kind: 'gregorian', year, month, day });
const wild = defaultCalendar(getProfile('wilderfeast'), 'de');

describe('own months', () => {
  it('counts days over months and years, also before year 1', () => {
    expect(nextDate(own, on(312, 'tau', 30))).toEqual(on(312, 'nebel', 1));
    expect(nextDate(own, on(312, 'nebel', 20))).toEqual(on(313, 'tau', 1));
    expect(nextDate(own, on(-1, 'nebel', 20))).toEqual(on(0, 'tau', 1));
  });

  it('writes dates and ranges', () => {
    expect(formatDate(own, on(312, 'nebel', 14), de)).toBe('14. Nebelmond 312');
    expect(formatDate({ ...own, yearSuffix: 'n. d. Flut' }, on(312, 'nebel', 14), { ...de, language: 'en' })).toBe('14 Nebelmond 312 n. d. Flut');
    expect(formatRange(own, on(312, 'nebel', 14), on(312, 'nebel', 16), de)).toBe('14.–16. Nebelmond 312');
    expect(formatRange(own, on(312, 'tau', 30), on(312, 'nebel', 2), de)).toBe('30. Taumond – 2. Nebelmond 312');
    expect(formatRange(own, on(312, 'nebel', 20), on(313, 'tau', 1), de)).toBe('20. Nebelmond 312 – 1. Taumond 313');
  });

  it('puts the weekdays where the settings say', () => {
    expect(monthPage(own, { year: 312, monthIndex: 0, day: 1 }, 'de')).toMatchObject({ days: 30, offset: 1 });
    // 30 days later, in a week of three days.
    expect(monthPage(own, { year: 312, monthIndex: 1, day: 1 }, 'de').offset).toBe(1);
    expect(monthPage(own, { year: 313, monthIndex: 0, day: 1 }, 'de').offset).toBe((1 + 50) % 3);
    expect(shiftMonth(own, { year: 312, monthIndex: 0, day: 1 }, -1)).toEqual({ year: 311, monthIndex: 1, day: 1 });
  });

  it('keeps dates when months are renamed, reordered or made shorter', () => {
    const changed = { ...own, months: [{ id: 'nebel', name: 'Dunstmond', days: 10 }, own.months[0]!] };
    expect(formatDate(changed, on(312, 'nebel', 14), de)).toBe('10. Dunstmond 312');
  });

  it('has templates and is only ready with months', () => {
    expect(calendarReady(defaultCalendar(getProfile('dnd-2024'), 'de'))).toBe(false);
    const template = monthsFromTemplate('real', 'de');
    expect(template.months[1]).toMatchObject({ name: 'Februar', days: 28 });
    expect(template.weekdays[0]).toBe('Montag');
    expect(monthsFromTemplate('moons', 'de').months).toHaveLength(12);
  });
});

describe('real calendar', () => {
  it('knows leap years and weekdays', () => {
    expect(nextDate(real, realOn(1924, 2, 28))).toEqual(realOn(1924, 2, 29));
    expect(nextDate(real, realOn(1925, 2, 28))).toEqual(realOn(1925, 3, 1));
    // 1 March 1925 was a Sunday.
    expect(monthPage(real, { year: 1925, monthIndex: 2, day: 1 }, 'de')).toMatchObject({ days: 31, offset: 6 });
    expect(formatDate(real, realOn(1925, 3, 14), de)).toBe('14. März 1925');
    expect(formatRange(real, realOn(1925, 3, 14), realOn(1925, 3, 16), de)).toMatch(/^14\.[–\s]+16\. März 1925$/);
  });
});

describe('journeys (Wilderfeast)', () => {
  const hunt: GameDate = { kind: 'journeys', year: 2, season: 'winter', journey: 3, phase: 'hunt' };

  it('goes through the phases, then to the next journey', () => {
    expect(formatDate(wild, hunt, de)).toBe('Winter, Jahr 2 · Reise 3 · Jagd');
    const feast = nextDate(wild, hunt);
    expect(formatDate(wild, nextDate(wild, feast), de)).toBe('Winter, Jahr 2 · Reise 3 · Freizeit');
    expect(formatDate(wild, nextDate(wild, nextDate(wild, feast)), de)).toBe('Winter, Jahr 2 · Reise 4 · Pfad');
    expect(formatRange(wild, hunt, feast, de)).toBe('Winter, Jahr 2 · Reise 3 · Jagd – Festmahl');
  });

  it('works without seasons and years', () => {
    expect(formatDate({ ...wild, useSeasons: false, useYears: false }, hunt, de)).toBe('Reise 3 · Jagd');
  });

  it('orders by year, season, journey and phase', () => {
    const key = (patch: object) => dateKey(wild, { ...hunt, ...patch } as GameDate)!;
    expect(compareKeys(key({}), key({ phase: 'feast' }))).toBeLessThan(0);
    expect(compareKeys(key({ season: 'spring', journey: 2 }), key({}))).toBeLessThan(0);
    expect(compareKeys(key({ year: 1, journey: undefined, phase: undefined }), key({}))).toBeLessThan(0);
  });
});

it('leaves dates of another kind of calendar alone', () => {
  expect(dateKey(own, realOn(1925, 3, 14))).toBeNull();
  expect(formatDate(own, realOn(1925, 3, 14), de)).toBeUndefined();
});

it('repairs hand-edited calendars', () => {
  expect(normalizeCalendar({ kind: 'moon' })).toBeUndefined();
  expect(normalizeCalendar({ kind: 'months', months: [{ id: 'a', name: 'A', days: 0 }, { name: 'B' }], weekdays: ['x'], firstWeekday: 5 })).toMatchObject({
    startYear: 1,
    months: [{ id: 'a', name: 'A', days: 1 }],
    firstWeekday: 0,
    useYears: true,
  });
});
