import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import type { SessionRecord } from '../../core/db/types';
import { fromEditable, plainText, type LinkTarget } from '../../core/links/richText';
import type { LiveNote, Scene } from '../../core/model/types';
import { getTemplate, typeLabel } from '../../core/profiles/registry';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useUi } from '../../core/ui/store';
import { clockTime } from '../../core/ui/time';
import { toastWithUndo } from '../../core/ui/toast';
import { PartyResources } from '../party/PartyResources';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import { DraftTextarea } from '../entries/blocks/DraftTextarea';
import { EntryCompact } from '../entries/EntryView';
import { LinkText } from '../entries/LinkText';
import { MentionInput, type MentionInputHandle } from '../entries/MentionInput';
import { CombatantPanel, CombatTracker, StartCombatButton } from '../combat/CombatTracker';
import { TableBoard } from '../board/BoardPlaces';
import { TableMaps } from '../maps/TableMaps';
import { MediaImage } from '../media/MediaImage';
import { GameDateControl } from '../timeline/GameDateControl';
import { SessionSelect } from '../sessions/SessionPlanner';
import { addLiveNote, createSession, deleteLiveNote, setCurrentScene, updateSession } from '../sessions/sessionRepo';
import { currentSceneOf, useCurrentSession, usePreviousSession } from '../sessions/useSession';
import { openEntryFull } from './openEntryFull';
import { quickStatTexts } from './quickStats';
import './table.css';

/** "Am Tisch" (T1–T5, T7): scenes left, the current scene in the middle, party and situation right. */
export function TableView() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const session = useCurrentSession();
  const setSessionId = useUi((s) => s.setSessionId);
  const setPhase = useUi((s) => s.setPhase);
  const setPrepareView = useUi((s) => s.setPrepareView);

  if (!session) {
    return (
      <main className="shell__content panel table-empty" aria-label={t('layout.content')}>
        <h2>{t('phaseQuestion.table')}</h2>
        <p className="empty-hint">{t('table.noSession')}</p>
        <div className="row">
          <button
            type="button"
            className="button button--primary"
            onClick={async () => {
              const created = await createSession(campaign.id);
              setSessionId(created.id);
              setPrepareView('session');
              setPhase('prepare');
            }}
          >
            {t('table.planSession')}
          </button>
        </div>
      </main>
    );
  }

  const scene = currentSceneOf(session);

  return (
    <div className={`shell__columns table${session.combat ? ' table--combat' : ''}`}>
      <nav className="shell__sidebar panel" aria-label={t('table.scenes')}>
        <SceneNav session={session} current={scene} />
      </nav>
      <main className="shell__content panel" aria-label={t('layout.content')}>
        <SceneMain session={session} scene={scene} />
      </main>
      <aside className="shell__context panel" aria-label={t('layout.context')}>
        {session.combat ? (
          <>
            <CombatTracker session={session} combat={session.combat} scene={session.scenes.find((s) => s.id === session.combat?.sceneId) ?? scene} />
            <Situation session={session} />
          </>
        ) : (
          <>
            <PartyPanel />
            <Situation session={session} />
            <StartCombatButton session={session} scene={scene} />
          </>
        )}
      </aside>
    </div>
  );
}

function SceneNav({ session, current }: { session: SessionRecord; current: Scene | undefined }) {
  const { t } = useTranslation();
  return (
    <div className="stack">
      <SessionSelect allowNew={false} />
      <GameDateControl session={session} />
      <h2 className="label">{t('table.scenesOf', { number: session.number })}</h2>
      {session.scenes.length === 0 ? (
        <p className="empty-hint small">{t('table.noScenes')}</p>
      ) : (
        <ol className="scene-list">
          {session.scenes.map((scene, index) => (
            <li key={scene.id}>
              <button
                type="button"
                className="button scene-list__open"
                aria-current={current?.id === scene.id ? 'true' : undefined}
                onClick={() => void setCurrentScene(session.id, scene.id)}
              >
                {index + 1}. {scene.title || t('sessions.untitledScene')}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function SceneMain({ session, scene }: { session: SessionRecord; scene: Scene | undefined }) {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const peekId = useUi((s) => s.peekId);
  const openEntry = useUi((s) => s.openEntry);
  const mapMaximized = useUi((s) => s.mapMaximized);
  const previous = usePreviousSession(session);
  const pinned = (scene?.pinnedEntryIds ?? []).map((id) => byId.get(id)).filter((e): e is KnownEntry => e !== undefined);
  const peek = peekId ? byId.get(peekId) : undefined;

  return (
    <div className="stack table-scene">
      {session.combat && <CombatantPanel session={session} combat={session.combat} />}
      {previous?.recap.previously.trim() && (
        <details className="table-recap" open={session.liveNotes.length === 0 && !session.combat}>
          <summary className="label">
            <Icon name="chevron-right" className="table-recap__chevron" /> {t('table.previously', { number: previous.number })}
          </summary>
          <p className="pre-wrap">{previous.recap.previously}</p>
        </details>
      )}
      {scene ? (
        <>
          <h2 className="table-scene__title">{scene.title || t('sessions.untitledScene')}</h2>
          {scene.plan.text.trim() && (
            <section className="stack" aria-labelledby="plan-label">
              <h3 id="plan-label" className="label">
                {t('sessions.plan')}
              </h3>
              <p className="pre-wrap table-scene__plan">
                <LinkText text={scene.plan.text} />
              </p>
            </section>
          )}
          {pinned.length > 0 && (
            <div className="row" role="group" aria-label={t('sessions.pinned')}>
              <span className="label">{t('sessions.pinned')}</span>
              {pinned.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="button button--small"
                  aria-pressed={peekId === entry.id}
                  onClick={() => (peekId === entry.id ? useUi.getState().closePeek() : openEntry(entry.id))}
                >
                  <Icon name={typeIcon(entry.type)} /> {entry.name}
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="empty-hint">{t('table.noScenes')}</p>
      )}
      {/* A map that fills the window shows the entry in the drawer instead. */}
      {peek && !mapMaximized && <EntryPeek entry={peek} />}
      {scene && <TableMaps scene={scene} />}
      <TableBoard />
      {scene && <LiveNotes session={session} scene={scene} pinned={pinned} />}
    </div>
  );
}

/** An entry in detail level "compact", opened from a pin, a link, the party or the search (T1, T7). */
export function EntryPeek({ entry }: { entry: KnownEntry }) {
  const { t, i18n } = useTranslation();
  const { profile } = useCampaign();
  const closePeek = useUi((s) => s.closePeek);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [entry.id]);

  return (
    <section ref={ref} className="entry-peek" aria-labelledby="peek-name">
      <header className="entry-peek__head">
        <div>
          <h3 id="peek-name" className="entry-peek__name">
            {entry.name}
          </h3>
          <span className="muted small">
            <Icon name={typeIcon(entry.type)} /> {typeLabel(profile, entry.type, i18n.language)}
          </span>
        </div>
        <div className="row">
          <button
            type="button"
            className="button button--small"
            onClick={() => openEntryFull(entry.id)}
          >
            {t('table.openFull')}
          </button>
          <button
            type="button"
            className="button button--small button--ghost"
            aria-label={t('common.close')}
            title={t('common.close')}
            onClick={closePeek}
          >
            <Icon name="close" />
          </button>
        </div>
      </header>
      <EntryCompact entry={entry} />
    </section>
  );
}

function LiveNotes({ session, scene, pinned }: { session: SessionRecord; scene: Scene; pinned: KnownEntry[] }) {
  const { t, i18n } = useTranslation();
  const { entries } = useCampaign();
  const [draft, setDraft] = useState('');
  const [known, setKnown] = useState<LinkTarget[]>([]);
  const input = useRef<MentionInputHandle>(null);
  const [writing, setWriting] = useState(false);
  const leaving = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(leaving.current), []);
  const allTargets = useMemo(() => entries.map((e) => ({ id: e.id, name: e.name })), [entries]);
  const notes = session.liveNotes.filter((n) => n.sceneId === scene.id);

  async function submit() {
    if (!draft.trim()) return;
    const text = fromEditable(draft, known, allTargets).text;
    setDraft('');
    setKnown([]);
    await addLiveNote(session.id, scene.id, text);
    input.current?.focus();
  }

  return (
    <section
      className="stack live-notes"
      aria-labelledby="live-notes-title"
      onFocus={() => {
        window.clearTimeout(leaving.current);
        setWriting(true);
      }}
      // A moment later, so nothing moves away under the finger that is just tapping it.
      onBlur={() => {
        leaving.current = window.setTimeout(() => setWriting(false), 300);
      }}
    >
      <h3 id="live-notes-title" className="label">
        {t('table.liveNotes')}
      </h3>
      <div className="live-notes__entry">
        <MentionInput
          handle={input}
          draft={draft}
          onDraftChange={setDraft}
          onLink={(target) => setKnown((k) => [...k.filter((x) => x.id !== target.id), target])}
          label={t('table.liveNoteLabel')}
          placeholder={t('table.liveNotePlaceholder')}
          multiline={false}
          onEnter={() => void submit()}
          className="live-notes__input"
        />
        <button type="button" className="button" onClick={() => void submit()}>
          {t('table.note')}
        </button>
      </div>
      {/* Only while writing: otherwise these look like the pinned entries above, which open instead. */}
      {pinned.length > 0 && (writing || draft.trim() !== '') && (
        <div className="row" role="group" aria-label={t('table.insert')}>
          <span className="muted small">{t('table.insert')}</span>
          {pinned.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="button button--small"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => input.current?.insertLink({ id: entry.id, name: entry.name })}
            >
              @{entry.name}
            </button>
          ))}
        </div>
      )}
      {notes.length === 0 ? (
        <p className="muted small">{t('table.noNotes')}</p>
      ) : (
        <ul className="live-notes__list">
          {notes.map((note) => (
            <LiveNoteRow key={note.id} sessionId={session.id} note={note} time={clockTime(note.at, i18n.language)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function LiveNoteRow({ sessionId, note, time }: { sessionId: string; note: LiveNote; time: string }) {
  const { t } = useTranslation();
  return (
    <li className="live-notes__item">
      <span className="muted small live-notes__time">{time}</span>
      <span className="live-notes__text">
        <LinkText text={note.text.text} />
      </span>
      {note.state === 'open' && (
        <button
          type="button"
          className="button button--small button--ghost"
          aria-label={t('table.deleteNote')}
          title={t('table.deleteNote')}
          onClick={async () => {
            const restore = await deleteLiveNote(sessionId, note.id);
            toastWithUndo(t('table.noteDeleted'), t('common.undo'), () => void restore());
          }}
        >
          <Icon name="close" />
        </button>
      )}
    </li>
  );
}

/** T3: the party from the player character entries. */
function PartyPanel() {
  const { t } = useTranslation();
  const lt = useLocalize();
  const { campaign, entries, profile, byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const party = entries
    .filter((e) => e.type === 'player-character' && !e.archived)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section className="stack" aria-labelledby="party-title">
      <h2 id="party-title" className="label">
        {t('table.party')}
      </h2>
      <PartyResources />
      {party.length === 0 && <p className="muted small">{t('table.noParty')}</p>}
      <ul className="party">
        {party.map((pc) => {
          const stats = quickStatTexts(pc, getTemplate(profile, pc.type), lt);
          return (
            <li key={pc.id}>
              <button type="button" className="party__member" onClick={() => openEntry(pc.id)}>
                {pc.image ? (
                  <MediaImage campaignId={campaign.id} media={pc.image} alt={pc.name} size="thumb" />
                ) : (
                  <span className="party__initial" aria-hidden="true">
                    {pc.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="party__text">
                  <span className="party__line">
                    <span className="party__name">{pc.name}</span>
                    {pc.pc?.classLevel && <span className="muted small">{pc.pc.classLevel}</span>}
                    {pc.pc?.playerName && <span className="muted small party__player">{pc.pc.playerName}</span>}
                  </span>
                  {stats.length > 0 && <span className="small">{stats.join(' · ')}</span>}
                  {pc.summary.trim() && (
                    <span className="small party__note">{plainText(pc.summary, (id) => byId.get(id)?.name)}</span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Situation({ session }: { session: SessionRecord }) {
  const { t } = useTranslation();
  return (
    <section className="stack" aria-labelledby="situation-title">
      <h2 id="situation-title" className="label">
        <label htmlFor="situation">{t('table.situation')}</label>
      </h2>
      <DraftTextarea
        id="situation"
        rows={4}
        value={session.situationNote ?? ''}
        placeholder={t('table.situationPlaceholder')}
        onCommit={(situationNote) => void updateSession(session.id, { situationNote })}
      />
    </section>
  );
}
