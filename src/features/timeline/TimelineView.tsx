import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { calendarReady, dateKey, formatDate, formatRange, hasDays } from '../../core/calendar/calendar';
import type { GameDate, Id, TimelineEvent } from '../../core/model/types';
import { buildEvent, buildTimeline, filterTimeline, itemsOn, wasPlayed, type Timeline, type TimelineItem } from '../../core/timeline/timeline';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { LinkText } from '../entries/LinkText';
import { LinkTextField } from '../entries/LinkTextField';
import { EntryPicker } from '../sessions/EntryPicker';
import { sessionLabel } from '../sessions/useSession';
import { CalendarDialog } from './CalendarDialog';
import { GameDateField } from './GameDateField';
import { MonthView } from './MonthView';
import { addEvent, deleteEvent, updateEvent } from './timelineRepo';
import { useCalendar, useDateWords, useSessionSpans } from './useCalendar';
import './timeline.css';

/** "Today" in the game world: where the last session that has been played ended. */
function useToday(): GameDate | undefined {
  const { sessions } = useCampaign();
  const spans = useSessionSpans();
  const played = sessions.filter((s) => wasPlayed(s) && spans.has(s.id)).at(-1);
  return spans.get((played ?? sessions.find((s) => spans.has(s.id)))?.id ?? '')?.end;
}

function useTimeline(): Timeline {
  const { campaign, sessions, entries } = useCampaign();
  const calendar = useCalendar();
  const entryId = useUi((s) => s.timelineEntryId);
  return useMemo(() => {
    const all = buildTimeline(calendar, sessions, campaign.events ?? [], entries);
    return entryId ? filterTimeline(all, entryId) : all;
  }, [calendar, sessions, campaign.events, entries, entryId]);
}

function openSession(id: Id): void {
  const ui = useUi.getState();
  ui.setSessionId(id);
  ui.setPhase('recap');
}

const notArchived = (entry: KnownEntry) => !entry.archived;

/** Left column: list or month, filter, new event, settings of the calendar. */
export function TimelineSidebar() {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const calendar = useCalendar();
  const today = useToday();
  const month = useUi((s) => s.timelineMonth);
  const setMonth = useUi((s) => s.setTimelineMonth);
  const entryId = useUi((s) => s.timelineEntryId);
  const setEntry = useUi((s) => s.setTimelineEntry);
  const [settings, setSettings] = useState(false);
  const entry = entryId ? byId.get(entryId) : undefined;

  return (
    <div className="stack">
      {hasDays(calendar) && (
        <div className="row timeline-switch" role="group" aria-label={t('timeline.view')}>
          <button type="button" className="button button--small" aria-pressed={!month} onClick={() => setMonth(false)}>
            {t('timeline.list')}
          </button>
          <button type="button" className="button button--small" aria-pressed={month} onClick={() => setMonth(true)}>
            {t('timeline.month')}
          </button>
        </div>
      )}
      <NewEvent date={today} />
      <section className="stack" aria-labelledby="timeline-filter">
        <h2 id="timeline-filter" className="label">
          {t('timeline.filter')}
        </h2>
        {entryId ? (
          <button type="button" className="button button--small timeline-filter" title={t('timeline.filterClear')} onClick={() => setEntry(null)}>
            <span className="timeline-filter__name">{entry?.name ?? t('common.unknown')}</span>
            <Icon name="close" />
            <span className="visually-hidden">{t('timeline.filterClear')}</span>
          </button>
        ) : (
          <EntryPicker
            label={t('timeline.filterLabel')}
            placeholder={t('timeline.filterPlaceholder')}
            exclude={[]}
            accepts={notArchived}
            onPick={setEntry}
          />
        )}
      </section>
      <button type="button" className="button button--small" onClick={() => setSettings(true)}>
        <Icon name="settings" /> {t('calendar.settings')} …
      </button>
      <CalendarDialog open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}

function NewEvent({ date }: { date: GameDate | undefined }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const openEvent = useUi((s) => s.openEvent);
  const [title, setTitle] = useState('');
  return (
    <form
      className="row timeline-new"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!title.trim()) return;
        const created = buildEvent(title, date);
        await addEvent(campaign.id, created);
        setTitle('');
        openEvent(created.id);
      }}
    >
      <input
        className="input timeline-new__title"
        aria-label={t('timeline.newLabel')}
        placeholder={t('timeline.newPlaceholder')}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <button type="submit" className="button" disabled={!title.trim()}>
        {t('common.create')}
      </button>
    </form>
  );
}

/** Middle and right column. */
export function TimelineView() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const calendar = useCalendar();
  const timeline = useTimeline();
  const today = useToday();
  const month = useUi((s) => s.timelineMonth) && hasDays(calendar);
  const eventId = useUi((s) => s.eventId);
  const day = useUi((s) => s.timelineDay);
  const event = campaign.events?.find((e) => e.id === eventId);
  const [settings, setSettings] = useState(false);

  return (
    <>
      <main className="shell__content panel" aria-label={t('layout.content')}>
        <div className="stack">
          {!calendarReady(calendar) && (
            <div className="banner">
              <p>{t('calendar.notReady')}</p>
              <button type="button" className="button button--small" onClick={() => setSettings(true)}>
                {t('calendar.setUp')}
              </button>
            </div>
          )}
          {/* Stays open when the first months are there. */}
          <CalendarDialog open={settings} onClose={() => setSettings(false)} />
          {month ? <MonthView calendar={calendar} timeline={timeline} today={today} onOpenSession={openSession} /> : <TimelineList timeline={timeline} />}
        </div>
      </main>
      <aside className="shell__context panel" aria-label={t('layout.context')}>
        {event ? (
          <EventEditor key={event.id} event={event} suggestion={today} />
        ) : month && day ? (
          <DayPanel day={day} timeline={timeline} />
        ) : (
          <p className="muted small">{t(month ? 'timeline.monthHint' : 'timeline.hint')}</p>
        )}
      </aside>
    </>
  );
}

function TimelineList({ timeline: { items, undated } }: { timeline: Timeline }) {
  const { t } = useTranslation();
  const filtered = useUi((s) => s.timelineEntryId !== null);
  return (
    <>
      <h2>{t('timeline.title')}</h2>
      {items.length + undated.length === 0 && <p className="empty-hint">{t(filtered ? 'timeline.nothingFound' : 'timeline.empty')}</p>}
      {items.length > 0 && (
        <ol className="timeline">
          {items.map((item) => (
            <TimelineRow key={item.id} item={item} />
          ))}
        </ol>
      )}
      {undated.length > 0 && (
        <section className="stack" aria-labelledby="timeline-undated">
          <h3 id="timeline-undated" className="label">
            {t('timeline.undated')}
          </h3>
          <ol className="timeline">
            {undated.map((event) => (
              <TimelineRow key={event.id} item={{ kind: 'event', id: event.id, event }} />
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function TimelineRow({ item }: { item: TimelineItem }) {
  const { t } = useTranslation();
  const calendar = useCalendar();
  const words = useDateWords();
  const eventId = useUi((s) => s.eventId);
  const filtered = useUi((s) => s.timelineEntryId !== null);
  if (item.kind === 'event') {
    const { event } = item;
    return (
      <li className="timeline__item timeline__item--event" aria-current={event.id === eventId ? 'true' : undefined}>
        <RowHead date={formatDate(calendar, event.date, words)} planned={event.planned} title={event.title} onOpen={() => useUi.getState().openEvent(event.id)} />
        {event.text.text.trim() && (
          <p className="pre-wrap timeline__text">
            <LinkText text={event.text.text} />
          </p>
        )}
      </li>
    );
  }
  const { session, span, changes } = item;
  const written = session.recap.timeText.trim();
  const date = (span && formatRange(calendar, span.start, span.end, words)) ?? (written || undefined);
  const recap = session.recap.previously.trim();
  return (
    <li className="timeline__item">
      <RowHead date={date} planned={!wasPlayed(session)} title={sessionLabel(t, session)} onOpen={() => openSession(session.id)} />
      {span && written && <p className="muted small">{written}</p>}
      {recap && !filtered && <p className="pre-wrap timeline__text">{recap}</p>}
      {changes.length > 0 && (
        <ul className="timeline__changes" aria-label={t('timeline.changes')}>
          {changes.map((change) => (
            <li key={change.id}>
              <LinkText text={change.text} />
              {change.status && <span className="chip timeline__status">{change.status}</span>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function RowHead({ date, planned, title, onOpen }: { date: string | undefined; planned: boolean; title: string; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      {(date || planned) && (
        <p className="timeline__date">
          {date}
          {planned && <span className="timeline__planned">{t('timeline.planned')}</span>}
        </p>
      )}
      <h3 className="timeline__title">
        <button type="button" className="timeline__open" onClick={onOpen}>
          {title}
        </button>
      </h3>
    </>
  );
}

function EventEditor({ event, suggestion }: { event: TimelineEvent; suggestion: GameDate | undefined }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const calendar = useCalendar();
  const [deleting, setDeleting] = useState(false);
  // A date of another kind of calendar is kept until a new one is chosen.
  const date = dateKey(calendar, event.date) ? event.date : undefined;
  return (
    <section className="stack" aria-label={t('timeline.event')}>
      <header className="timeline-editor__head">
        <h2 className="label">{t('timeline.event')}</h2>
        <button
          type="button"
          className="button button--small button--ghost"
          aria-label={t('common.close')}
          title={t('common.close')}
          onClick={() => useUi.getState().openEvent(null)}
        >
          <Icon name="close" />
        </button>
      </header>
      <label className="field">
        <span className="small">{t('timeline.eventTitle')}</span>
        <DraftInput value={event.title} onCommit={(title) => title.trim() && void updateEvent(campaign.id, event.id, { title: title.trim() })} />
      </label>
      {calendarReady(calendar) && (
        <GameDateField
          label={t('timeline.eventDate')}
          calendar={calendar}
          value={date}
          suggestion={suggestion}
          onChange={(next) => void updateEvent(campaign.id, event.id, { date: next })}
          onClear={() => void updateEvent(campaign.id, event.id, { date: undefined })}
        />
      )}
      <label className="choice">
        <input type="checkbox" checked={event.planned} onChange={(e) => void updateEvent(campaign.id, event.id, { planned: e.target.checked })} />
        {t('timeline.plannedLabel')}
      </label>
      <div className="field">
        <span className="small">{t('timeline.eventText')}</span>
        <LinkTextField
          value={event.text.text}
          label={t('timeline.eventText')}
          placeholder={t('timeline.eventTextPlaceholder')}
          onSave={(text) => void updateEvent(campaign.id, event.id, { text })}
        />
      </div>
      <div>
        <button type="button" className="button button--small button--ghost" onClick={() => setDeleting(true)}>
          {t('timeline.delete')}
        </button>
      </div>
      <ConfirmDialog
        open={deleting}
        title={t('timeline.deleteTitle')}
        message={t('timeline.deleteMessage', { name: event.title })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          void deleteEvent(campaign.id, event.id);
        }}
      />
    </section>
  );
}

/** What is on a day of the month view, and a new event there. */
function DayPanel({ day, timeline }: { day: GameDate; timeline: Timeline }) {
  const { t } = useTranslation();
  const calendar = useCalendar();
  const words = useDateWords();
  const here = itemsOn(calendar, timeline, day);
  return (
    <section className="stack" aria-labelledby="timeline-day">
      <h2 id="timeline-day" className="timeline-day__title">
        {formatDate(calendar, day, words)}
      </h2>
      {here.length === 0 ? (
        <p className="muted small">{t('timeline.emptyDay')}</p>
      ) : (
        <ul className="plain-list">
          {here.map((item) => (
            <li key={item.id}>
              <button type="button" className="link" onClick={() => (item.kind === 'event' ? useUi.getState().openEvent(item.id) : openSession(item.id))}>
                {item.kind === 'event' ? item.event.title : sessionLabel(t, item.session)}
              </button>
            </li>
          ))}
        </ul>
      )}
      <NewEvent date={day} />
    </section>
  );
}
