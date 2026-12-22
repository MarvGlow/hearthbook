import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { MAX_MONTH_DAYS } from '../../core/calendar/calendar';
import { CALENDAR_TEMPLATES, monthsFromTemplate } from '../../core/calendar/templates';
import { newId } from '../../core/model/ids';
import { CALENDAR_KINDS, type CalendarMonth, type CalendarName, type CampaignCalendar, type Id } from '../../core/model/types';
import { usedCalendarIds } from '../../core/timeline/timeline';
import { Dialog } from '../../core/ui/Dialog';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { NumberField } from './GameDateField';
import { updateCalendar } from './timelineRepo';
import { useCalendar } from './useCalendar';
import './timeline.css';

/** Z2: how the campaign counts time. Everything is saved right away. */
export function CalendarDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('calendar.settings')}
      wide
      actions={
        <button type="button" className="button button--primary" onClick={onClose}>
          {t('calendar.done')}
        </button>
      }
    >
      <CalendarForm />
    </Dialog>
  );
}

function CalendarForm() {
  const { t } = useTranslation();
  const { campaign, sessions } = useCampaign();
  const calendar = useCalendar();
  const radioName = useId();
  const change = (edit: (calendar: CampaignCalendar) => CampaignCalendar) => void updateCalendar(campaign.id, calendar, edit);
  const used = usedCalendarIds(sessions, campaign.events ?? []);

  return (
    <>
      <fieldset className="choice-group">
        <legend className="label">{t('calendar.kind')}</legend>
        {CALENDAR_KINDS.map((kind) => (
          <label key={kind} className="choice">
            <input type="radio" name={radioName} checked={calendar.kind === kind} onChange={() => change((c) => ({ ...c, kind }))} />
            {t(`calendar.kinds.${kind}`)}
          </label>
        ))}
      </fieldset>
      <p className="muted small">{t(`calendar.kindHint.${calendar.kind}`)}</p>
      {used.size > 0 && <p className="muted small">{t('calendar.keepHint')}</p>}
      {calendar.kind === 'months' && <MonthsForm calendar={calendar} used={used} change={change} />}
      {calendar.kind === 'journeys' && <JourneysForm calendar={calendar} used={used} change={change} />}
      {calendar.kind === 'gregorian' && (
        <label className="field calendar-form__year">
          <span className="small">{t('calendar.startYear')}</span>
          <NumberField
            label={t('calendar.startYear')}
            value={calendar.startYear}
            min={1}
            max={9999}
            onCommit={(startYear) => startYear !== undefined && change((c) => ({ ...c, startYear }))}
          />
        </label>
      )}
    </>
  );
}

interface FormProps {
  calendar: CampaignCalendar;
  used: ReadonlySet<Id>;
  change: (edit: (calendar: CampaignCalendar) => CampaignCalendar) => void;
}

function MonthsForm({ calendar, used, change }: FormProps) {
  const { t, i18n } = useTranslation();
  const { months, weekdays } = calendar;
  if (months.length === 0) {
    return (
      <section className="stack">
        <h3 className="label">{t('calendar.startWith')}</h3>
        <div className="row">
          {CALENDAR_TEMPLATES.map((template) => (
            <button key={template} type="button" className="button" onClick={() => change((c) => ({ ...c, ...monthsFromTemplate(template, i18n.language) }))}>
              {t(`calendar.templates.${template}`)}
            </button>
          ))}
          <button
            type="button"
            className="button"
            onClick={() => change((c) => ({ ...c, months: [{ id: newId(), name: t('calendar.monthN', { number: 1 }), days: 30 }] }))}
          >
            {t('calendar.templates.empty')}
          </button>
        </div>
        <p className="muted small">{t('calendar.templateHint')}</p>
      </section>
    );
  }
  const total = months.reduce((sum, m) => sum + m.days, 0);
  return (
    <>
      <NameList
        title={t('calendar.monthsTitle', { count: total })}
        names={months}
        used={used}
        addLabel={t('calendar.addMonth')}
        build={(number): CalendarMonth => ({ id: newId(), name: t('calendar.monthN', { number }), days: 30 })}
        onChange={(edit) => change((c) => ({ ...c, months: edit(c.months) }))}
        extra={(month) => (
          <label className="game-date__labelled">
            <NumberField
              label={t('calendar.daysOf', { name: month.name })}
              className="game-date__day"
              value={month.days}
              min={1}
              max={MAX_MONTH_DAYS}
              onCommit={(days) =>
                days !== undefined && change((c) => ({ ...c, months: c.months.map((m) => (m.id === month.id ? { ...m, days } : m)) }))
              }
            />
            <span className="small">{t('calendar.days')}</span>
          </label>
        )}
      />
      <label className="field">
        <span className="label">{t('calendar.weekdays')}</span>
        <DraftInput
          value={weekdays.join(', ')}
          placeholder={t('calendar.weekdaysPlaceholder')}
          onCommit={(text) => {
            const next = text.split(',').map((name) => name.trim()).filter(Boolean);
            change((c) => ({ ...c, weekdays: next, firstWeekday: next[c.firstWeekday] ? c.firstWeekday : 0 }));
          }}
        />
        <span className="muted small">{t('calendar.weekdaysHint')}</span>
      </label>
      <div className="row calendar-form__years">
        <label className="field calendar-form__year">
          <span className="small">{t('calendar.startYear')}</span>
          <NumberField
            label={t('calendar.startYear')}
            value={calendar.startYear}
            onCommit={(startYear) => startYear !== undefined && change((c) => ({ ...c, startYear }))}
          />
        </label>
        <label className="field">
          <span className="small">{t('calendar.yearSuffix')}</span>
          <DraftInput
            value={calendar.yearSuffix ?? ''}
            placeholder={t('calendar.yearSuffixPlaceholder')}
            onCommit={(yearSuffix) => change((c) => ({ ...c, yearSuffix: yearSuffix.trim() || undefined }))}
          />
        </label>
        {weekdays.length > 0 && (
          <label className="field">
            <span className="small">{t('calendar.firstWeekday', { month: months[0]?.name, year: calendar.startYear })}</span>
            <select
              className="select"
              value={calendar.firstWeekday}
              onChange={(event) => {
                const firstWeekday = Number(event.target.value);
                change((c) => ({ ...c, firstWeekday }));
              }}
            >
              {weekdays.map((name, index) => (
                <option key={index} value={index}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </>
  );
}

function JourneysForm({ calendar, used, change }: FormProps) {
  const { t } = useTranslation();
  const build = (number: number): CalendarName => ({ id: newId(), name: t('calendar.nameN', { number }) });
  return (
    <>
      <NameList
        title={t('calendar.phases')}
        names={calendar.phases}
        used={used}
        addLabel={t('calendar.addPhase')}
        build={build}
        onChange={(edit) => change((c) => ({ ...c, phases: edit(c.phases) }))}
      />
      <div className="row">
        <label className="choice">
          <input
            type="checkbox"
            checked={calendar.useSeasons}
            onChange={(event) => {
              const useSeasons = event.target.checked;
              change((c) => ({ ...c, useSeasons }));
            }}
          />
          {t('calendar.useSeasons')}
        </label>
        <label className="choice">
          <input
            type="checkbox"
            checked={calendar.useYears}
            onChange={(event) => {
              const useYears = event.target.checked;
              change((c) => ({ ...c, useYears }));
            }}
          />
          {t('calendar.useYears')}
        </label>
      </div>
      {calendar.useSeasons && (
        <NameList
          title={t('calendar.seasons')}
          names={calendar.seasons}
          used={used}
          addLabel={t('calendar.addSeason')}
          build={build}
          onChange={(edit) => change((c) => ({ ...c, seasons: edit(c.seasons) }))}
        />
      )}
    </>
  );
}

interface NameListProps<T extends CalendarName> {
  title: string;
  names: T[];
  used: ReadonlySet<Id>;
  addLabel: string;
  build: (number: number) => T;
  onChange: (edit: (names: T[]) => T[]) => void;
  extra?: (item: T) => React.ReactNode;
}

/** Names in order: rename, move, remove, add. What dates use cannot be removed. */
function NameList<T extends CalendarName>({ title, names, used, addLabel, build, onChange, extra }: NameListProps<T>) {
  const { t } = useTranslation();
  const move = (id: Id, by: 1 | -1) =>
    onChange((list) => {
      const from = list.findIndex((n) => n.id === id);
      const item = list[from];
      if (!item || !list[from + by]) return list;
      const next = list.filter((n) => n.id !== id);
      next.splice(from + by, 0, item);
      return next;
    });
  return (
    <section className="stack calendar-names" aria-label={title}>
      <h3 className="label">{title}</h3>
      <ol className="calendar-names__list">
        {names.map((item, index) => (
          <li key={item.id}>
            <DraftInput
              value={item.name}
              aria-label={t('calendar.nameOf', { number: index + 1 })}
              onCommit={(name) => name.trim() && onChange((list) => list.map((n) => (n.id === item.id ? { ...n, name: name.trim() } : n)))}
            />
            {extra?.(item)}
            <span className="calendar-names__buttons">
              <RowButton label={t('sessions.moveUp', { name: item.name })} disabled={index === 0} onClick={() => move(item.id, -1)}>
                <Icon name="up" />
              </RowButton>
              <RowButton label={t('sessions.moveDown', { name: item.name })} disabled={index === names.length - 1} onClick={() => move(item.id, 1)}>
                <Icon name="down" />
              </RowButton>
              <RowButton
                label={used.has(item.id) ? t('calendar.inUse', { name: item.name }) : t('calendar.remove', { name: item.name })}
                disabled={used.has(item.id)}
                onClick={() => onChange((list) => list.filter((n) => n.id !== item.id))}
              >
                <Icon name="close" />
              </RowButton>
            </span>
          </li>
        ))}
      </ol>
      <div>
        <button type="button" className="button button--small" onClick={() => onChange((list) => [...list, build(list.length + 1)])}>
          {addLabel}
        </button>
      </div>
    </section>
  );
}

function RowButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="button button--small button--ghost" aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
