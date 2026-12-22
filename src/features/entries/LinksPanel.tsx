import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon, type IconName } from '../../core/icons/icons';
import { useUi } from '../../core/ui/store';
import type { KnownEntry } from '../campaign/CampaignContext';
import { plainText } from '../../core/links/richText';
import { useCampaign } from '../campaign/CampaignContext';
import { relationsOf } from '../../core/board/board';
import { EntryRelations } from '../board/BoardPlaces';
import { SceneHelpers } from '../helpers/registry';
import { useBacklinks, useEventMentions, useMapMentions, useOutgoingLinks, useSessionMentions, type SessionMention } from './useBacklinks';

const MENTION_ICONS: Record<SessionMention['kind'], IconName> = { plan: 'session', scene: 'session', pin: 'pin', note: 'prepare' };

/** V4: right column with "Verknüpft mit" and "Erwähnt in". */
export function LinksPanel({ entry }: { entry: KnownEntry | undefined }) {
  const { t } = useTranslation();
  const openEntry = useUi((s) => s.openEntry);
  const outgoing = useOutgoingLinks(entry);
  const backlinks = useBacklinks(entry?.id ?? '');
  const mentions = useSessionMentions(entry?.id ?? '');
  const maps = useMapMentions(entry?.id ?? '');
  const events = useEventMentions(entry?.id ?? '');
  const openEvent = useUi((s) => s.openEvent);
  const openMap = useUi((s) => s.openMap);
  const openBoard = useUi((s) => s.openBoard);
  const { byId, campaign, sessions } = useCampaign();
  const onBoard = campaign.board?.nodes.some((n) => n.entryId === entry?.id) ?? false;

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

  // Helpers such as the encounter calculator: for a creature, the newest scene it is pinned to.
  const encounter =
    entry.type !== 'creature'
      ? undefined
      : [...sessions]
          .reverse()
          .flatMap((session) => [...session.scenes].reverse().map((scene) => ({ session, scene })))
          .find(({ scene }) => scene.pinnedEntryIds.includes(entry.id));

  return (
    <div className="stack">
      <section className="stack" aria-labelledby="linked-title">
        <h2 id="linked-title" className="label">
          {t('links.linkedWith')}
        </h2>
        <EntryRelations entry={entry} />
        {outgoing.length === 0 ? (
          relationsOf(campaign.board, entry.id).length === 0 && <p className="muted small">{t('links.noLinks')}</p>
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
        {backlinks.length === 0 && mentions.length === 0 && maps.length === 0 && events.length === 0 && !onBoard ? (
          <p className="muted small">{t('links.noBacklinks')}</p>
        ) : (
          <ul className="plain-list">
            {backlinks.map((source) => (
              <li key={source.id}>
                <button type="button" className="link" onClick={() => openEntry(source.id)}>
                  <Icon name={typeIcon(source.type)} /> {t('links.entryMention', { name: source.name })}
                </button>
              </li>
            ))}
            {onBoard && (
              <li>
                <button type="button" className="link" onClick={() => openBoard(entry.id)}>
                  <Icon name="board" /> {t('board.title')}
                </button>
              </li>
            )}
            {maps.map((map) => (
              <li key={map.id}>
                <button type="button" className="link" onClick={() => openMap(map.id)}>
                  <Icon name="map" /> {t('maps.mention', { name: map.name })}
                </button>
              </li>
            ))}
            {events.map((event) => (
              <li key={event.id}>
                <button type="button" className="link" onClick={() => openEvent(event.id)}>
                  <Icon name="timeline" /> {t('timeline.mention', { name: event.title })}
                </button>
              </li>
            ))}
            {mentions.map((m, index) => {
              const where = {
                number: m.session.number,
                scene: m.scene?.title ?? t('sessions.untitledScene'),
              };
              const label =
                m.kind === 'note'
                  ? t('links.noteMention', { ...where, text: plainText(m.text ?? '', (id) => byId.get(id)?.name) })
                  : t(`links.${m.kind}Mention`, where);
              return (
                <li key={`${m.session.id}-${m.kind}-${index}`}>
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      const ui = useUi.getState();
                      ui.setSessionId(m.session.id);
                      if (m.scene) ui.setPlanSceneId(m.scene.id);
                      ui.setPrepareView('session');
                    }}
                  >
                    <Icon name={MENTION_ICONS[m.kind]} /> {label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {encounter && <SceneHelpers session={encounter.session} scene={encounter.scene} />}
    </div>
  );
}
