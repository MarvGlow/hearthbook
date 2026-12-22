import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { typeIcon } from '../../core/icons/icons';
import type { SessionRecord } from '../../core/db/types';
import { newId } from '../../core/model/ids';
import type { Id, LiveNote } from '../../core/model/types';
import { typeLabel } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { clockTime } from '../../core/ui/time';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { DraftTextarea } from '../entries/blocks/DraftTextarea';
import { LinkText } from '../entries/LinkText';
import { SessionSelect } from '../sessions/SessionPlanner';
import {
  acceptNote,
  addThread,
  groupNotes,
  rejectNote,
  reopenNote,
  setTodos,
  updateRecap,
  updateThread,
} from '../sessions/sessionRepo';
import { SessionDates } from '../timeline/SessionDates';
import { useCurrentSession } from '../sessions/useSession';
import { EntryPeek } from '../table/TableView';
import { setTimeText } from '../timeline/timelineRepo';
import { useSessionSpans } from '../timeline/useCalendar';
import './recap.css';

/** "Nachbereiten" (N1–N7) in six numbered sections (A6). */
export function RecapView() {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const session = useCurrentSession();
  const peekId = useUi((s) => s.peekId);
  const openBoard = useUi((s) => s.openBoard);
  const peek = peekId ? byId.get(peekId) : undefined;

  if (!session) {
    return (
      <main className="shell__content panel" aria-label={t('layout.content')}>
        <h2>{t('phaseQuestion.recap')}</h2>
        <p className="empty-hint">{t('recap.noSession')}</p>
      </main>
    );
  }

  return (
    <div className="recap">
      <div className="recap__main">
        <section className="panel stack" aria-labelledby="recap-1">
          <div className="row recap__head">
            <span className="label">{t('recap.heading', { number: session.number })}</span>
            <SessionSelect allowNew={false} />
            <button type="button" className="button button--small" onClick={() => openBoard()}>
              <Icon name="board" /> {t('board.openBoard')}
            </button>
          </div>
          <h2 id="recap-1">
            <label htmlFor="recap-previously">{t('recap.whatHappened')}</label>
          </h2>
          <DraftTextarea
            id="recap-previously"
            rows={4}
            value={session.recap.previously}
            placeholder={t('recap.previouslyPlaceholder')}
            onCommit={(previously) => void updateRecap(session.id, { previously })}
          />
          <p className="muted small">{t('recap.previouslyHint')}</p>
        </section>
        {peek && (
          <div className="panel">
            <EntryPeek entry={peek} />
          </div>
        )}
        <WorldChanges session={session} />
        <Events session={session} />
      </div>
      <div className="recap__side">
        <Threads session={session} />
        <Rewards session={session} />
        <NextTodos session={session} />
      </div>
    </div>
  );
}

function WorldChanges({ session }: { session: SessionRecord }) {
  const { t, i18n } = useTranslation();
  const { byId, profile } = useCampaign();
  const groups = useMemo(() => groupNotes(session.liveNotes, (id) => byId.has(id)), [session.liveNotes, byId]);
  const openCount = session.liveNotes.filter((n) => n.state === 'open').length;

  return (
    <section className="panel stack" aria-labelledby="recap-2">
      <h2 id="recap-2" className="label">
        {t('recap.changes')}
      </h2>
      <p className="small">{t('recap.changesHint')}</p>
      {groups.length === 0 && <p className="muted small">{t('recap.noNotes')}</p>}
      {groups.length > 0 && openCount === 0 && <p className="small recap__done">{t('recap.allDone')}</p>}
      {groups.map((group) => {
        const entry = group.entryId ? byId.get(group.entryId) : undefined;
        return (
          <section key={group.entryId ?? 'loose'} className="recap-group" aria-label={entry?.name ?? t('recap.loose')}>
            <h3 className="recap-group__title">
              {entry ? (
                <button type="button" className="link recap-group__name" onClick={() => useUi.getState().openEntry(entry.id)}>
                  {entry.name}
                </button>
              ) : (
                <span className="recap-group__name">{t('recap.loose')}</span>
              )}
              <span className="muted small">
                {' · '}
                {entry && <Icon name={typeIcon(entry.type)} />} {entry ? typeLabel(profile, entry.type, i18n.language) : t('recap.looseHint')}
              </span>
            </h3>
            <ul className="plain-list">
              {group.notes.map((note) => (
                <NoteRow key={note.id} session={session} note={note} entryId={entry?.id} />
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}

function NoteRow({ session, note, entryId }: { session: SessionRecord; note: LiveNote; entryId?: Id }) {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState('');
  const sceneIndex = session.scenes.findIndex((s) => s.id === note.sceneId);

  return (
    <li className={`recap-note recap-note--${note.state}`}>
      <span className="muted small recap-note__where">
        {sceneIndex >= 0 ? `${t('recap.sceneN', { number: sceneIndex + 1 })} · ` : ''}
        {clockTime(note.at, i18n.language)}
      </span>
      <span className="recap-note__text">
        <LinkText text={note.text.text} />
      </span>
      {note.state === 'open' ? (
        <span className="row recap-note__actions">
          {entryId && (
            <input
              className="input recap-note__status"
              value={status}
              placeholder={t('recap.statusPlaceholder')}
              aria-label={t('recap.statusLabel')}
              onChange={(event) => setStatus(event.target.value)}
            />
          )}
          <button
            type="button"
            className="button button--small recap-note__accept"
            onClick={() => void acceptNote(session.id, note.id, entryId, status)}
          >
            {t('recap.accept')}
          </button>
          <button type="button" className="button button--small" onClick={() => void rejectNote(session.id, note.id)}>
            {t('recap.reject')}
          </button>
        </span>
      ) : (
        <span className="row recap-note__actions">
          <span className="small recap-note__state">{t(note.state === 'accepted' ? 'recap.accepted' : 'recap.rejected')}</span>
          <button type="button" className="button button--small button--ghost" onClick={() => void reopenNote(session.id, note.id)}>
            {t('recap.undo')}
          </button>
        </span>
      )}
    </li>
  );
}

/** N4: scenes played (combats follow with stage 3). */
function Events({ session }: { session: SessionRecord }) {
  const { t, i18n } = useTranslation();
  const played = session.scenes.filter((s) => s.playedAt);
  return (
    <section className="panel stack" aria-labelledby="recap-3">
      <h2 id="recap-3" className="label">
        {t('recap.events')}
      </h2>
      {played.length === 0 && session.combats.length === 0 && <p className="muted small">{t('recap.noEvents')}</p>}
      <ul className="plain-list">
        {played.map((scene) => (
          <li key={scene.id}>
            <Icon name="check" /> {t('recap.scenePlayed', { title: scene.title })}{' '}
            <span className="muted small">
              {clockTime(scene.playedAt ?? '', i18n.language)} ·{' '}
              {t('recap.noteCount', { count: session.liveNotes.filter((n) => n.sceneId === scene.id).length })}
            </span>
          </li>
        ))}
        {session.combats.map((combat) => (
          <li key={combat.id}>
            <details>
              <summary>{combat.summary}</summary>
              <ul className="small">
                {combat.log.map((item, index) => (
                  <li key={index}>
                    {item.round}: {item.combatantName} – {item.text}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** N5: open threads and clues across sessions (stored at the campaign). */
function Threads({ session }: { session: SessionRecord }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const [text, setText] = useState('');
  const threads = campaign.openThreads;
  return (
    <section className="panel stack" aria-labelledby="recap-4">
      <h2 id="recap-4" className="label">
        {t('recap.threads', { count: threads.filter((th) => !th.done).length })}
      </h2>
      {threads.length === 0 && <p className="muted small">{t('recap.noThreads')}</p>}
      <ul className="plain-list">
        {threads.map((thread) => (
          <li key={thread.id} className="check-row">
            <label className="check-row__label">
              <input
                type="checkbox"
                checked={thread.done}
                onChange={(event) => void updateThread(campaign.id, thread.id, { done: event.target.checked })}
              />
              <span className={thread.done ? 'muted check-row__done' : undefined}>{thread.text}</span>
            </label>
            <button
              type="button"
              className="button button--small button--ghost"
              aria-label={t('recap.removeItem', { text: thread.text })}
              title={t('common.remove')}
              onClick={() => void updateThread(campaign.id, thread.id, null)}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      <AddLine
        label={t('recap.addThread')}
        placeholder={t('recap.addThreadPlaceholder')}
        value={text}
        onChange={setText}
        onAdd={() => {
          void addThread(campaign.id, text, session.id);
          setText('');
        }}
      />
    </section>
  );
}

function Rewards({ session }: { session: SessionRecord }) {
  const { t } = useTranslation();
  const span = useSessionSpans().get(session.id);
  return (
    <section className="panel stack" aria-labelledby="recap-5">
      <h2 id="recap-5" className="label">
        {t('recap.rewards')}
      </h2>
      <label className="field">
        <span className="small">{t('recap.rewardsLabel')}</span>
        <DraftTextarea
          rows={3}
          value={session.recap.rewards}
          placeholder={t('recap.rewardsPlaceholder')}
          onCommit={(rewards) => void updateRecap(session.id, { rewards })}
        />
      </label>
      <button type="button" className="button button--small" onClick={() => useUi.getState().setGeneratorTab('loot')}>
        {t('generators.rollLoot')}
      </button>
      <SessionDates session={session} />
      <label className="field">
        <span className="small">{t('recap.timeLabel')}</span>
        <DraftInput
          value={session.recap.timeText}
          placeholder={t('recap.timePlaceholder')}
          onCommit={(timeText) => void setTimeText(session.id, timeText, span?.start)}
        />
      </label>
    </section>
  );
}

/** N7: tasks for the next session (shown again while planning it). */
function NextTodos({ session }: { session: SessionRecord }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const todos = session.recap.nextTodos;
  return (
    <section className="panel stack" aria-labelledby="recap-6">
      <h2 id="recap-6" className="label">
        {t('recap.next')}
      </h2>
      {todos.length === 0 && <p className="muted small">{t('recap.noTodos')}</p>}
      <ul className="plain-list">
        {todos.map((todo) => (
          <li key={todo.id} className="check-row">
            <label className="check-row__label">
              <input
                type="checkbox"
                checked={todo.done}
                onChange={(event) =>
                  void setTodos(session.id, (list) => list.map((x) => (x.id === todo.id ? { ...x, done: event.target.checked } : x)))
                }
              />
              <span className={todo.done ? 'muted check-row__done' : undefined}>{todo.text}</span>
            </label>
            <button
              type="button"
              className="button button--small button--ghost"
              aria-label={t('recap.removeItem', { text: todo.text })}
              title={t('common.remove')}
              onClick={() => void setTodos(session.id, (list) => list.filter((x) => x.id !== todo.id))}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      <AddLine
        label={t('recap.addTodo')}
        placeholder={t('recap.addTodoPlaceholder')}
        value={text}
        onChange={setText}
        onAdd={() => {
          const trimmed = text.trim();
          if (!trimmed) return;
          void setTodos(session.id, (list) => [...list, { id: newId(), text: trimmed, done: false }]);
          setText('');
        }}
      />
    </section>
  );
}

function AddLine(props: { label: string; placeholder: string; value: string; onChange: (v: string) => void; onAdd: () => void }) {
  const { t } = useTranslation();
  return (
    <form
      className="row add-line"
      onSubmit={(event) => {
        event.preventDefault();
        props.onAdd();
      }}
    >
      <input
        className="input add-line__input"
        value={props.value}
        aria-label={props.label}
        placeholder={props.placeholder}
        onChange={(event) => props.onChange(event.target.value)}
      />
      <button type="submit" className="button button--small" disabled={!props.value.trim()}>
        {t('common.add')}
      </button>
    </form>
  );
}
