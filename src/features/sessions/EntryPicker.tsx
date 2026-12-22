import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Id } from '../../core/model/types';
import { typeLabel } from '../../core/profiles/registry';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { searchEntries } from '../search/searchEntries';

interface Props {
  label: string;
  placeholder: string;
  /** Ids not to offer (e.g. already pinned). */
  exclude: Id[];
  /** Offers only these entries; without it, all. */
  accepts?: (entry: KnownEntry) => boolean;
  /** Entries with a lower rank come first, whatever was typed. */
  rank?: (entry: KnownEntry) => number;
  /** Shown when nothing fits what was typed. */
  emptyHint?: string;
  onPick: (id: Id) => void;
}

/** Finds an entry of the campaign by name and picks it (P4: pin an entry to a scene). */
export function EntryPicker({ label, placeholder, exclude, accepts, rank, emptyHint, onPick }: Props) {
  const { i18n } = useTranslation();
  const { entries, byId, profile } = useCampaign();
  const inputId = useId();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const results = useMemo(
    () =>
      searchEntries(
        query,
        entries.filter((e) => !exclude.includes(e.id) && (accepts?.(e) ?? true)),
        (id) => byId.get(id)?.name,
        Number.POSITIVE_INFINITY,
      )
        .sort((a, b) => (rank ? rank(a) - rank(b) : 0))
        .slice(0, 8),
    [query, entries, byId, exclude, accepts, rank],
  );

  function pick(id: Id) {
    onPick(id);
    setQuery('');
    setActive(0);
  }

  return (
    <div className="entry-picker">
      <label className="visually-hidden" htmlFor={inputId}>
        {label}
      </label>
      <input
        id={inputId}
        className="input"
        type="search"
        value={query}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (event.key === 'Enter') {
            event.preventDefault();
            const entry = results[active];
            if (entry) pick(entry.id);
          } else if (event.key === 'Escape' && query) {
            event.stopPropagation();
            setQuery('');
          }
        }}
      />
      {emptyHint && query.trim() && results.length === 0 && (
        <p className="muted small" role="status">
          {emptyHint}
        </p>
      )}
      {results.length > 0 && (
        <ul id={listId} role="listbox" className="suggestions panel" aria-label={label}>
          {results.map((entry, index) => (
            <li
              key={entry.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className="suggestions__item"
              onMouseDown={(event) => {
                event.preventDefault();
                pick(entry.id);
              }}
            >
              {entry.name}
              <span className="muted small">&nbsp;· {typeLabel(profile, entry.type, i18n.language)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
