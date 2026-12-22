import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { compareKeys, dateFromParts, dateKey, dayParts, firstDate, formatDate, monthNames, monthPage, shiftMonth, type DayParts } from '../../core/calendar/calendar';
import type { CampaignCalendar, GameDate, Id } from '../../core/model/types';
import { itemsOn, type Timeline } from '../../core/timeline/timeline';
import { useUi } from '../../core/ui/store';
import { sessionLabel } from '../sessions/useSession';
import { NumberField } from './GameDateField';
import { useDateWords } from './useCalendar';

interface Props {
  calendar: CampaignCalendar;
  timeline: Timeline;
  today: GameDate | undefined;
  onOpenSession: (id: Id) => void;
}

/** Columns when the calendar has no weekdays. */
const PLAIN_COLUMNS = 7;

/** Z2: a month with sessions and events on their days. */
export function MonthView({ calendar, timeline, today, onOpenSession }: Props) {
  const { t, i18n } = useTranslation();
  const words = useDateWords();
  const day = useUi((s) => s.timelineDay);
  const eventId = useUi((s) => s.eventId);
  const [page, setPage] = useState<DayParts | null>(null);
  const start = (today && dayParts(calendar, today)) ?? dayParts(calendar, firstDate(calendar));
  const shown = page ?? start;
  if (!shown) return null;

  const names = monthNames(calendar, i18n.language);
  const { days, weekdays, offset } = monthPage(calendar, shown, i18n.language);
  const columns = weekdays.length || PLAIN_COLUMNS;
  const cells = [...Array.from({ length: offset }, () => null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % columns) cells.push(null);
  const weeks = Array.from({ length: cells.length / columns }, (_, i) => cells.slice(i * columns, (i + 1) * columns));
  const isSame = (a: GameDate, b: GameDate | null | undefined) => {
    const [ka, kb] = [dateKey(calendar, a), dateKey(calendar, b ?? undefined)];
    return ka !== null && kb !== null && compareKeys(ka, kb) === 0;
  };

  return (
    <>
      <header className="month-head">
        <button type="button" className="button" aria-label={t('calendar.previousMonth')} title={t('calendar.previousMonth')} onClick={() => setPage(shiftMonth(calendar, shown, -1))}>
          <Icon name="back" />
        </button>
        <select
          className="select month-head__month"
          aria-label={t('calendar.month')}
          value={shown.monthIndex}
          onChange={(event) => setPage({ ...shown, monthIndex: Number(event.target.value) })}
        >
          {names.map((name, index) => (
            <option key={index} value={index}>
              {name}
            </option>
          ))}
        </select>
        <NumberField
          label={t('calendar.year')}
          className="game-date__year"
          value={shown.year}
          {...(calendar.kind === 'gregorian' ? { min: 1, max: 9999 } : {})}
          onCommit={(year) => year !== undefined && setPage({ ...shown, year })}
        />
        <button type="button" className="button" aria-label={t('calendar.nextMonth')} title={t('calendar.nextMonth')} onClick={() => setPage(shiftMonth(calendar, shown, 1))}>
          <Icon name="forward" />
        </button>
        {today && page && (
          <button type="button" className="button button--small" onClick={() => setPage(null)}>
            {t('calendar.toToday')}
          </button>
        )}
      </header>
      <div className="month-scroll">
        <table className="month" aria-label={t('calendar.tableLabel', { month: names[shown.monthIndex], year: shown.year })} style={{ minWidth: columns * 76 }}>
          {weekdays.length > 0 && (
            <thead>
              <tr>
                {weekdays.map((name, index) => (
                  <th key={index} scope="col" title={name}>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {weeks.map((week, row) => (
              <tr key={row}>
                {week.map((number, column) => {
                  if (number === null) return <td key={column} className="month__blank" />;
                  const date = dateFromParts(calendar, { ...shown, day: number });
                  return (
                    <td key={column} className={isSame(date, today) ? 'month__today' : undefined} aria-current={isSame(date, today) ? 'date' : undefined}>
                      <button
                        type="button"
                        className="month__day"
                        aria-label={t('calendar.chooseDay', { date: formatDate(calendar, date, words) })}
                        aria-pressed={isSame(date, day)}
                        onClick={() => useUi.getState().setTimelineDay(date)}
                      >
                        {number}
                      </button>
                      {itemsOn(calendar, timeline, date).map((item) => {
                        const title = item.kind === 'event' ? item.event.title : sessionLabel(t, item.session);
                        const planned = item.kind === 'event' && item.event.planned;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`month__item month__item--${item.kind}${planned ? ' month__item--planned' : ''}`}
                            title={planned ? `${title} (${t('timeline.planned')})` : title}
                            aria-pressed={item.kind === 'event' ? item.id === eventId : undefined}
                            onClick={() => (item.kind === 'event' ? useUi.getState().openEvent(item.id) : onOpenSession(item.id))}
                          >
                            {title}
                          </button>
                        );
                      })}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
