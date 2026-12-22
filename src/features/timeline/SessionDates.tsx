import { useTranslation } from 'react-i18next';
import { calendarReady } from '../../core/calendar/calendar';
import type { SessionRecord } from '../../core/db/types';
import { GameDateField } from './GameDateField';
import { setSessionStart, setSessionToday } from './timelineRepo';
import { useCalendar, useSessionSpans } from './useCalendar';

/** When a session begins and ends in the game world. At the table the end is "today". */
export function SessionDates({ session, atTable = false }: { session: SessionRecord; atTable?: boolean }) {
  const { t } = useTranslation();
  const calendar = useCalendar();
  const span = useSessionSpans().get(session.id);
  if (!calendarReady(calendar)) return null;
  return (
    <>
      <GameDateField
        label={t('calendar.sessionStart')}
        calendar={calendar}
        value={span?.start}
        onChange={(date) => void setSessionStart(session.id, calendar, date)}
        onClear={session.gameDate && !atTable ? () => void setSessionStart(session.id, calendar, undefined) : undefined}
      />
      {span && (
        <GameDateField
          label={t(atTable ? 'calendar.today' : 'calendar.sessionEnd')}
          calendar={calendar}
          value={span.end}
          onChange={(date) => void setSessionToday(session.id, calendar, date, span.start)}
        />
      )}
    </>
  );
}
