import { useTranslation } from 'react-i18next';
import { useUi } from '../../core/ui/store';
import type { KnownEntry } from '../campaign/CampaignContext';
import { useBacklinks, useOutgoingLinks } from './useBacklinks';

/** V4: right column with "Verknüpft mit" and "Erwähnt in". */
export function LinksPanel({ entry }: { entry: KnownEntry | undefined }) {
  const { t } = useTranslation();
  const openEntry = useUi((s) => s.openEntry);
  const outgoing = useOutgoingLinks(entry);
  const backlinks = useBacklinks(entry?.id ?? '');

  if (!entry) {
    return (
      <section className="stack" aria-labelledby="how-title">
        <h2 id="how-title" className="label">
          {t('links.howTitle')}
        </h2>
        <p className="small">{t('links.howText')}</p>
        <p className="muted small">{t('links.howNew')}</p>
      </section>
    );
  }

  return (
    <div className="stack">
      <section className="stack" aria-labelledby="linked-title">
        <h2 id="linked-title" className="label">
          {t('links.linkedWith')}
        </h2>
        {outgoing.length === 0 ? (
          <p className="muted small">{t('links.noLinks')}</p>
        ) : (
          <div className="row">
            {outgoing.map((target) => (
              <button
                key={target.id}
                type="button"
                className={`button button--small${target.archived ? ' link--archived' : ''}`}
                onClick={() => openEntry(target.id)}
              >
                @{target.archived ? t('links.archivedLink', { name: target.name }) : target.name}
              </button>
            ))}
          </div>
        )}
      </section>
      <section className="stack" aria-labelledby="mentioned-title">
        <h2 id="mentioned-title" className="label">
          {t('links.mentionedIn')}
        </h2>
        {backlinks.length === 0 ? (
          <p className="muted small">{t('links.noBacklinks')}</p>
        ) : (
          <ul className="plain-list">
            {backlinks.map((source) => (
              <li key={source.id}>
                <button type="button" className="link" onClick={() => openEntry(source.id)}>
                  {t('links.entryMention', { name: source.name })}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
