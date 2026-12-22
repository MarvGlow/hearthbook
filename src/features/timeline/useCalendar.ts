import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { defaultCalendar, type DateWords } from '../../core/calendar/calendar';
import type { CampaignCalendar, Id } from '../../core/model/types';
import { sessionSpans, type DateSpan } from '../../core/timeline/timeline';
import { useCampaign } from '../campaign/CampaignContext';

/** The calendar of the campaign, or the one its profile suggests. */
export function useCalendar(): CampaignCalendar {
  const { i18n } = useTranslation();
  const { campaign, profile } = useCampaign();
  return useMemo(() => campaign.calendar ?? defaultCalendar(profile, i18n.language), [campaign.calendar, profile, i18n.language]);
}

export function useDateWords(): DateWords {
  const { t, i18n } = useTranslation();
  return useMemo(
    () => ({
      language: i18n.language,
      year: (year) => t('calendar.yearN', { year }),
      journey: (number) => t('calendar.journeyN', { number }),
    }),
    [t, i18n.language],
  );
}

export function useSessionSpans(): Map<Id, DateSpan> {
  const { sessions } = useCampaign();
  const calendar = useCalendar();
  return useMemo(() => sessionSpans(calendar, sessions), [calendar, sessions]);
}
