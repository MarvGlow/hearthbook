import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { typeLabel } from '../../core/profiles/registry';
import { Dialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { searchEntries } from './searchEntries';
import './search.css';

/** G5/G7: Ctrl+K searches the open campaign and its library; empty input shows recently opened entries. */
export function SearchDialog() {
  const { t } = useTranslation();
  const open = useUi((s) => s.searchOpen);
  const setOpen = useUi((s) => s.setSearchOpen);
  return (
    <Dialog open={open} onClose={() => setOpen(false)} title={t('search.title')} wide className="search">
      <SearchPanel onClose={() => setOpen(false)} />
    </Dialog>
  );
}

/** Mounted each time the search opens, so it starts empty. */
function SearchPanel({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const { entries, libraryEntries, byId, profile } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const setTab = useUi((s) => s.setSidebarTab);
  const recentIds = useUi((s) => s.recent);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const results: KnownEntry[] = useMemo(() => {
    if (!query.trim()) {
      return recentIds.map((id) => byId.get(id)).filter((e): e is KnownEntry => e !== undefined && !e.archived);
    }
    return searchEntries(query, [...entries, ...libraryEntries], (id) => byId.get(id)?.name);
  }, [query, recentIds, entries, libraryEntries, byId]);

  function choose(entry: KnownEntry) {
    onClose();
    if (entry.container === 'library') setTab('library');
    openEntry(entry.id);
  }

  return (
    <>
      <input
        className="input search__input"
        type="search"
        value={query}
        placeholder={t('search.placeholder')}
        aria-label={t('search.placeholder')}
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
        autoFocus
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
            if (entry) choose(entry);
          }
        }}
      />
      <p className="label">{query.trim() ? t('search.results') : t('search.recent')}</p>
      {results.length === 0 ? (
        <p className="muted">{query.trim() ? t('search.noResults') : t('search.noRecent')}</p>
      ) : (
        <ul id={listId} role="listbox" className="search__results" aria-label={t('search.results')}>
          {results.map((entry, index) => (
            <li
              key={entry.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className="search__result"
              onClick={() => choose(entry)}
              onMouseEnter={() => setActive(index)}
            >
              <span className="search__name">{entry.name}</span>
              <span className="muted small">
                {typeLabel(profile, entry.type, i18n.language)}
                {entry.container === 'library' ? ` · ${t('search.library')}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
