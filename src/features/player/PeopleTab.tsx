import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import { getTemplate, typeLabel } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { PromptDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { cardFieldTexts } from '../entries/cardFields';
import { createEntry } from '../entries/entryRepo';
import { plainText } from '../../core/links/richText';

const PERSON = 'person';

/** SP5: people with the player's own suspicions; below them everything else the player knows (handouts, places …). */
export function PeopleTab() {
  const { t, i18n } = useTranslation();
  const lt = useLocalize();
  const { campaign, profile, entries, byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const [creating, setCreating] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const archived = entries.filter((e) => e.archived).sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  const visible = entries
    .filter((e) => !e.archived && e.id !== campaign.characterId)
    .sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  const people = visible.filter((e) => e.type === PERSON);
  const order = (profile?.types ?? []).map((tp) => tp.type);
  const others = new Map<string, KnownEntry[]>();
  for (const e of visible) if (e.type !== PERSON) others.set(e.type, [...(others.get(e.type) ?? []), e]);
  const otherGroups = [...others.entries()].sort(([a], [b]) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999));
  const nameOf = (id: string) => byId.get(id)?.name;

  const row = (entry: KnownEntry) => {
    const facts = cardFieldTexts(entry, getTemplate(profile, entry.type), lt, nameOf);
    const note = plainText(entry.gmNote, nameOf).trim();
    return (
      <li key={entry.id}>
        <button type="button" className="button player-list__item" onClick={() => openEntry(entry.id)}>
          <span className="player-list__name">{entry.name}</span>
          {facts.length > 0 && <span className="muted small">{facts.join(' · ')}</span>}
          {note && <span className="small player-list__note">{t('player.suspicionPreview', { text: note })}</span>}
        </button>
      </li>
    );
  };

  return (
    <div className="stack player__stack">
      <section className="panel stack" aria-labelledby="people-title">
        <div className="player__section-head">
          <h2 id="people-title" className="label">
            {t('player.tab.people')}
          </h2>
          <button type="button" className="button button--primary" onClick={() => setCreating(PERSON)}>
            {t('player.newPerson')}
          </button>
        </div>
        {people.length === 0 && <p className="empty-hint">{t('player.peopleEmpty')}</p>}
        <ul className="player-list">{people.map(row)}</ul>
      </section>

      <section className="panel stack" aria-labelledby="known-title">
        <div className="player__section-head">
          <h2 id="known-title" className="label">
            {t('player.known')}
          </h2>
          <button type="button" className="button" onClick={() => setCreating('note')}>
            {t('player.newNote')}
          </button>
        </div>
        {otherGroups.length === 0 && <p className="empty-hint">{t('player.knownEmpty')}</p>}
        {otherGroups.map(([type, list]) => (
          <div key={type} className="stack">
            <h3 className="label">
              <Icon name={typeIcon(type)} />
              {typeLabel(profile, type, i18n.language)}
            </h3>
            <ul className="player-list">{list.map(row)}</ul>
          </div>
        ))}
      </section>

      {archived.length > 0 && (
        <section className="stack" aria-label={t('player.archived', { count: archived.length })}>
          <button
            type="button"
            className="button button--ghost button--small"
            aria-expanded={showArchived}
            onClick={() => setShowArchived((v) => !v)}
          >
            {t('player.archived', { count: archived.length })}
          </button>
          {showArchived && <ul className="player-list">{archived.map(row)}</ul>}
        </section>
      )}

      <PromptDialog
        open={creating !== null}
        title={creating === PERSON ? t('player.newPerson') : t('player.newNote')}
        label={t('entries.name')}
        initial=""
        confirmLabel={t('common.create')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setCreating(null)}
        onConfirm={async (name) => {
          const type = creating ?? PERSON;
          setCreating(null);
          const entry = await createEntry(campaign.id, profile, { type, name });
          openEntry(entry.id);
        }}
      />
    </div>
  );
}
