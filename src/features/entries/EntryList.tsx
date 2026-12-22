import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import { typeLabel } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useUi, type SidebarTab } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { EntryCard } from './EntryCard';

type Sort = 'name' | 'updated';

/** E12: entries grouped by type, filterable by name, type and tags, sortable. */
export function EntryList() {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { campaign, entries, libraryEntries, profile } = useCampaign();
  const tab = useUi((s) => s.sidebarTab);
  const setTab = useUi((s) => s.setSidebarTab);
  const entryId = useUi((s) => s.entryId);
  const openEntry = useUi((s) => s.openEntry);
  const setNewEntryOpen = useUi((s) => s.setNewEntryOpen);
  const setGeneratorTab = useUi((s) => s.setGeneratorTab);
  const [filter, setFilter] = useState('');
  const [type, setType] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort>('name');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterId = useId();
  const storageKey = `hearthbook:collapsed:${campaign.id}`;
  const [collapsed, setCollapsed] = useState<string[]>(() => readCollapsed(storageKey));
  const toggleGroup = (key: string) => {
    const next = collapsed.includes(key) ? collapsed.filter((k) => k !== key) : [...collapsed, key];
    setCollapsed(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Private mode or full storage: the groups just won't stay collapsed after a restart.
    }
  };

  const source: KnownEntry[] = useMemo(() => {
    if (tab === 'library') return libraryEntries.filter((e) => !e.archived);
    return entries.filter((e) => (tab === 'archive' ? e.archived : !e.archived));
  }, [tab, entries, libraryEntries]);

  // A chosen tag stays visible, also in a tab without entries that have it.
  const tagChoices = useMemo(
    () => [...new Set([...source.flatMap((e) => e.tags), ...tags])].sort((a, b) => a.localeCompare(b)),
    [source, tags],
  );

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return source
      .filter((e) => !q || e.name.toLowerCase().includes(q))
      .filter((e) => !type || e.type === type)
      .filter((e) => tags.every((tag) => e.tags.includes(tag)))
      .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt)));
  }, [source, filter, type, tags, sort]);

  // Group in the order of the profile's types; unknown types at the end.
  const order = (profile?.types ?? []).map((tp) => tp.type);
  const groups = new Map<string, KnownEntry[]>();
  for (const e of visible) groups.set(e.type, [...(groups.get(e.type) ?? []), e]);
  const groupKeys = [...groups.keys()].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });

  const tabs: SidebarTab[] = ['world', 'archive', 'library'];
  const active = tags.length + (type ? 1 : 0);
  const filtered = filter.trim() !== '' || type !== '' || tags.length > 0;

  return (
    <div className="entry-list">
      <div className="entry-list__tabs" role="group" aria-label={t('layout.sidebar')}>
        {tabs.map((tb) => (
          <button key={tb} type="button" className="button button--small" aria-pressed={tab === tb} onClick={() => setTab(tb)}>
            {t(`entries.${tb}`)}
          </button>
        ))}
      </div>
      {tab === 'world' && (
        <div className="entry-list__create">
          <button type="button" className="button entry-list__new" onClick={() => setNewEntryOpen(true)} title="Strg+N">
            {t('entries.newEntry')}
          </button>
          <button type="button" className="button" onClick={() => setGeneratorTab('npc')}>
            <Icon name="sparkles" /> {t('generators.open')}
          </button>
        </div>
      )}

      <div className="entry-list__find">
        <input
          className="input"
          type="search"
          value={filter}
          placeholder={t('entries.filter')}
          aria-label={t('entries.filter')}
          onChange={(event) => setFilter(event.target.value)}
        />
        <button
          type="button"
          className="button entry-list__filter-toggle"
          aria-expanded={filterOpen}
          aria-controls={filterId}
          onClick={() => setFilterOpen(!filterOpen)}
        >
          {t('entries.filterToggle')}
          {active > 0 ? ` · ${active}` : ''} <Icon name={filterOpen ? 'chevron-down' : 'chevron-right'} />
        </button>
      </div>
      {filterOpen && (
        <div id={filterId} className="entry-list__filter" role="group" aria-label={t('entries.filterToggle')}>
          <div className="entry-list__controls">
            <label className="field">
              <span className="small muted">{t('entries.filterType')}</span>
              <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">{t('entries.allTypes')}</option>
                {(profile?.types ?? []).map((tp) => (
                  <option key={tp.type} value={tp.type}>
                    {lt(tp.label)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="small muted">{t('entries.sort')}</span>
              <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="name">{t('entries.sortName')}</option>
                <option value="updated">{t('entries.sortUpdated')}</option>
              </select>
            </label>
          </div>
          {tagChoices.length > 0 && (
            <div className="row" role="group" aria-label={t('entries.tagFilter')}>
              {tagChoices.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="chip chip--toggle"
                  aria-pressed={tags.includes(tag)}
                  onClick={() => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]))}
                >
                  {tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {active > 0 && (
        <button
          type="button"
          className="button button--small entry-list__reset"
          onClick={() => {
            setType('');
            setTags([]);
          }}
        >
          <Icon name="close" /> {t('entries.filterReset')}
        </button>
      )}

      {visible.length === 0 && (
        <p className="empty-hint small">
          {filtered
            ? t('entries.emptyFilter')
            : tab === 'archive'
              ? t('entries.emptyArchive')
              : tab === 'library'
                ? t('entries.emptyLibrary', { system: profile?.name ?? '' })
                : t('entries.emptyWorld')}
        </p>
      )}

      {groupKeys.map((key) => {
        const items = groups.get(key) ?? [];
        // While filtering, every match stays visible.
        const open = filtered || !collapsed.includes(key);
        const label = typeLabel(profile, key, i18n.language);
        return (
          <section key={key} className="entry-list__group" aria-label={label}>
            <h3 className="entry-list__heading">
              <button
                type="button"
                className="entry-list__toggle label"
                aria-expanded={open}
                onClick={() => toggleGroup(key)}
                disabled={filtered}
              >
                <Icon name={open ? 'chevron-down' : 'chevron-right'} />
                <Icon name={typeIcon(key)} className="entry-list__type" />
                {label} · {items.length}
              </button>
            </h3>
            {open && <ul className="entry-list__items">
              {items.map((e) => (
                <li key={e.id}>
                  <EntryCard entry={e} hideType active={e.id === entryId} onOpen={() => openEntry(e.id)} />
                </li>
              ))}
            </ul>}
          </section>
        );
      })}
    </div>
  );
}

function readCollapsed(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}
