import { newId } from '../model/ids';
import type { CampaignCalendar } from '../model/types';
import { gregorianWeekdays, monthNames } from './calendar';

/** Invented names, twelve months of 30 days. */
const MOONS: Record<'de' | 'en', { months: string[]; weekdays: string[] }> = {
  de: {
    months: [
      'Frostmond', 'Eismond', 'Taumond', 'Saatmond', 'Blütenmond', 'Sonnenmond',
      'Heumond', 'Glutmond', 'Erntemond', 'Weinmond', 'Nebelmond', 'Dunkelmond',
    ],
    weekdays: ['Herdtag', 'Markttag', 'Mitttag', 'Regentag', 'Schmiedetag', 'Festtag', 'Ruhetag'],
  },
  en: {
    months: [
      'Frostmoon', 'Icemoon', 'Thawmoon', 'Seedmoon', 'Bloommoon', 'Sunmoon',
      'Haymoon', 'Embermoon', 'Harvestmoon', 'Winemoon', 'Mistmoon', 'Darkmoon',
    ],
    weekdays: ['Hearthday', 'Marketday', 'Midday', 'Rainday', 'Forgeday', 'Feastday', 'Restday'],
  },
};

const REAL_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const CALENDAR_TEMPLATES = ['moons', 'real'] as const;
export type CalendarTemplate = (typeof CALENDAR_TEMPLATES)[number];

/** Months and weekdays to start with; every name and length can be changed afterwards. */
export function monthsFromTemplate(template: CalendarTemplate, language: string): Pick<CampaignCalendar, 'months' | 'weekdays' | 'firstWeekday'> {
  const moons = MOONS[language.startsWith('de') ? 'de' : 'en'];
  const names = template === 'moons' ? moons.months : monthNames({ kind: 'gregorian' } as CampaignCalendar, language);
  return {
    months: names.map((name, i) => ({ id: newId(), name, days: template === 'moons' ? 30 : (REAL_MONTH_DAYS[i] ?? 30) })),
    weekdays: template === 'moons' ? [...moons.weekdays] : gregorianWeekdays(language),
    firstWeekday: 0,
  };
}
