import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { calendarReady, formatDate } from '../../core/calendar/calendar';
import type { SessionRecord } from '../../core/db/types';
import { CalendarDialog } from './CalendarDialog';
import { SessionDates } from './SessionDates';
import { advanceSession } from './timelineRepo';
import { useCalendar, useDateWords, useSessionSpans } from './useCalendar';
import './timeline.css';

/** At the table, above the scenes: the date in the game world and one tap for the next day or phase. */
export function GameDateControl({ session }: { session: SessionRecord }) {
  const { t } = useTranslation();
  const calendar = useCalendar();
  const words = useDateWords();
  const span = useSessionSpans().get(session.id);
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const today = formatDate(calendar, span?.end, words);
  const next = calendar.kind === 'journeys' ? t('calendar.nextPhase') : t('calendar.nextDay');

  return (
    <div
      className="table-date"
      role="group"
      aria-label={t('calendar.gameDate')}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        setOpen(false);
        toggle.current?.focus();
      }}
    >
      <button
        ref={toggle}
        type="button"
        className="button table-date__today"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
      >
        {today ?? t('calendar.noDate')}
      </button>
      {span && (
        <button type="button" className="button table-date__next" title={next} aria-label={next} onClick={() => void advanceSession(session.id, calendar, span.start)}>
          {calendar.kind === 'journeys' ? <Icon name="forward" /> : t('calendar.nextDayShort')}
        </button>
      )}
      {open && (
        <div id={panelId} className="table-date__panel stack">
          {calendarReady(calendar) ? (
            <SessionDates session={session} atTable />
          ) : (
            <>
              <p className="small">{t('calendar.notReady')}</p>
              <button type="button" className="button button--small" onClick={() => setSettings(true)}>
                {t('calendar.setUp')}
              </button>
            </>
          )}
        </div>
      )}
      <CalendarDialog open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}
