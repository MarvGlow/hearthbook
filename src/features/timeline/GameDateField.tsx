import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { dateFromParts, dayParts, firstDate } from '../../core/calendar/calendar';
import type { CampaignCalendar, GameDate } from '../../core/model/types';
import { DraftInput } from '../entries/blocks/DraftInput';
import './timeline.css';

interface Props {
  label: string;
  calendar: CampaignCalendar;
  value: GameDate | undefined;
  /** Date to start with while there is none. */
  suggestion?: GameDate;
  onChange: (date: GameDate) => void;
  onClear?: () => void;
}

/** Picks a date of the game world, whatever way the campaign counts time. */
export function GameDateField({ label, calendar, value, suggestion, onChange, onClear }: Props) {
  const { t } = useTranslation();
  const labelId = useId();
  return (
    <div className="field" role="group" aria-labelledby={labelId}>
      <div className="game-date__head">
        <span id={labelId} className="small">
          {label}
        </span>
        {value && onClear && (
          <button type="button" className="button button--small button--ghost" aria-label={t('calendar.clearDate')} title={t('calendar.clearDate')} onClick={onClear}>
            <Icon name="close" />
          </button>
        )}
      </div>
      {value ? (
        <div className="game-date">
          {value.kind === 'gregorian' ? (
            <RealDate label={label} value={value} onChange={onChange} />
          ) : value.kind === 'months' ? (
            <MonthDate calendar={calendar} value={value} onChange={onChange} />
          ) : (
            <JourneyDate calendar={calendar} value={value} onChange={onChange} />
          )}
        </div>
      ) : (
        <button type="button" className="button button--small game-date__set" onClick={() => onChange(suggestion ?? firstDate(calendar))}>
          {t('calendar.setDate')}
        </button>
      )}
    </div>
  );
}

/** Whole number, saved on leaving the field; anything else keeps the old value. */
export function NumberField(props: {
  label: string;
  value: number | undefined;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
  onCommit: (value: number | undefined) => void;
  /** Allows an empty field. */
  optional?: boolean;
}) {
  const { label, value, min = -999_999, max = 999_999, onCommit, optional, ...rest } = props;
  return (
    <DraftInput
      {...rest}
      type="number"
      inputMode={min < 0 ? undefined : 'numeric'}
      min={min}
      max={max}
      step={1}
      aria-label={label}
      title={label}
      className={`input ${props.className ?? ''}`}
      value={value === undefined ? '' : String(value)}
      onCommit={(text) => {
        const number = Number.parseInt(text, 10);
        if (Number.isFinite(number)) onCommit(Math.min(max, Math.max(min, number)));
        else if (optional && !text.trim()) onCommit(undefined);
      }}
    />
  );
}

function MonthDate({ calendar, value, onChange }: { calendar: CampaignCalendar; value: GameDate; onChange: (date: GameDate) => void }) {
  const { t } = useTranslation();
  const parts = dayParts(calendar, value);
  if (!parts) return null;
  const set = (patch: Partial<typeof parts>) => {
    const next = { ...parts, ...patch };
    const days = calendar.months[next.monthIndex]?.days ?? 1;
    onChange(dateFromParts(calendar, { ...next, day: Math.min(next.day, days) }));
  };
  return (
    <>
      <NumberField
        label={t('calendar.day')}
        className="game-date__day"
        value={parts.day}
        min={1}
        max={calendar.months[parts.monthIndex]?.days}
        onCommit={(day) => day !== undefined && set({ day })}
      />
      <select
        className="select game-date__month"
        aria-label={t('calendar.month')}
        value={parts.monthIndex}
        onChange={(event) => set({ monthIndex: Number(event.target.value) })}
      >
        {calendar.months.map((month, index) => (
          <option key={month.id} value={index}>
            {month.name}
          </option>
        ))}
      </select>
      <NumberField label={t('calendar.year')} className="game-date__year" value={parts.year} onCommit={(year) => year !== undefined && set({ year })} />
    </>
  );
}

const pad = (n: number, length: number) => String(n).padStart(length, '0');

function RealDate({ label, value, onChange }: { label: string; value: GameDate & { kind: 'gregorian' }; onChange: (date: GameDate) => void }) {
  const stored = `${pad(value.year, 4)}-${pad(value.month, 2)}-${pad(value.day, 2)}`;
  // While typing a year the browser reports 0001, 0019, 0192 …; only the finished date is saved.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="date"
      className="input game-date__real"
      aria-label={label}
      value={draft ?? stored}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      onBlur={() => {
        const [year, month, day] = (draft ?? '').split('-').map(Number);
        if (draft !== stored && year && month && day) onChange({ kind: 'gregorian', year, month, day });
        setDraft(null);
      }}
    />
  );
}

function JourneyDate(props: { calendar: CampaignCalendar; value: GameDate & { kind: 'journeys' }; onChange: (date: GameDate) => void }) {
  const { t } = useTranslation();
  const { calendar, value, onChange } = props;
  const { seasons, phases } = calendar;
  // Season and year are always filled, so dates can be put in order.
  const set = (patch: Partial<typeof value>) => {
    const next = { ...value, ...patch };
    onChange({
      ...next,
      season: seasons.some((s) => s.id === next.season) ? next.season : seasons[0]?.id,
      year: next.year ?? calendar.startYear,
    });
  };
  return (
    <>
      {calendar.useSeasons && seasons.length > 0 && (
        <select className="select game-date__part" aria-label={t('calendar.season')} value={value.season} onChange={(event) => set({ season: event.target.value })}>
          {seasons.map((season) => (
            <option key={season.id} value={season.id}>
              {season.name}
            </option>
          ))}
        </select>
      )}
      {calendar.useYears && (
        <label className="game-date__labelled">
          <span className="small">{t('calendar.year')}</span>
          <NumberField
            label={t('calendar.year')}
            className="game-date__day"
            value={value.year ?? calendar.startYear}
            onCommit={(year) => year !== undefined && set({ year })}
          />
        </label>
      )}
      <label className="game-date__labelled">
        <span className="small">{t('calendar.journey')}</span>
        <NumberField
          label={t('calendar.journey')}
          className="game-date__day"
          value={value.journey}
          min={0}
          placeholder="–"
          optional
          onCommit={(journey) => set({ journey, phase: journey === undefined ? undefined : (value.phase ?? phases[0]?.id) })}
        />
      </label>
      {phases.length > 0 && value.journey !== undefined && (
        <select className="select game-date__part" aria-label={t('calendar.phase')} value={value.phase} onChange={(event) => set({ phase: event.target.value })}>
          {phases.map((phase) => (
            <option key={phase.id} value={phase.id}>
              {phase.name}
            </option>
          ))}
        </select>
      )}
    </>
  );
}
