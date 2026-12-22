import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { ConfirmDialog } from '../../core/ui/Dialog';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';
import { DraftInput } from '../entries/blocks/DraftInput';
import { EntryCard } from '../entries/EntryCard';
import { LinkText } from '../entries/LinkText';
import { LinkTextField } from '../entries/LinkTextField';
import { SceneMapsField } from '../maps/TableMaps';
import { SceneMusicField } from '../music/SceneMusicField';
import { SceneHelpers } from '../helpers/registry';
import { EntryPicker } from './EntryPicker';
import {
  addScene,
  createSession,
  deleteScene,
  deleteSession,
  moveScene,
  pinEntry,
  renameScene,
  setScenePlan,
  unpinEntry,
  updateSession,
} from './sessionRepo';
import { sessionLabel, useCurrentSession, usePreviousSession } from './useSession';
import './sessions.css';

/** Choice of session plus "Neue Sitzung" (P1). */
export function SessionSelect({ allowNew = true }: { allowNew?: boolean }) {
  const { t } = useTranslation();
  const { campaign, sessions } = useCampaign();
  const session = useCurrentSession();
  const setSessionId = useUi((s) => s.setSessionId);
  return (
    <div className="row session-select">
      {sessions.length > 0 && session && (
        <select
          className="select"
          aria-label={t('sessions.choose')}
          value={session.id}
          onChange={(event) => setSessionId(event.target.value)}
        >
          {[...sessions].reverse().map((s) => (
            <option key={s.id} value={s.id}>
              {sessionLabel(t, s)}
            </option>
          ))}
        </select>
      )}
      {allowNew && (
        <button
          type="button"
          className="button button--small"
          onClick={async () => setSessionId((await createSession(campaign.id)).id)}
        >
          {t('sessions.newSession')}
        </button>
      )}
    </div>
  );
}

/** Left column in "Vorbereiten · Sitzung planen": session and its scenes (P1, P2). */
export function SessionSidebar() {
  const { t } = useTranslation();
  const session = useCurrentSession();
  const planSceneId = useUi((s) => s.planSceneId);
  const setPlanSceneId = useUi((s) => s.setPlanSceneId);
  const [newTitle, setNewTitle] = useState('');
  const selected = session?.scenes.find((s) => s.id === planSceneId) ?? session?.scenes[0];

  return (
    <div className="stack">
      <SessionSelect />
      {!session ? (
        <p className="empty-hint small">{t('sessions.none')}</p>
      ) : (
        <>
          <p className="label">{t('sessions.scenesOf', { number: session.number })}</p>
          {session.scenes.length === 0 && <p className="empty-hint small">{t('sessions.noScenes')}</p>}
          <ol className="scene-list">
            {session.scenes.map((scene, index) => (
              <li key={scene.id} className="scene-list__item">
                <button
                  type="button"
                  className="button scene-list__open"
                  aria-current={selected?.id === scene.id ? 'true' : undefined}
                  onClick={() => setPlanSceneId(scene.id)}
                >
                  {index + 1}. {scene.title || t('sessions.untitledScene')}
                </button>
                <span className="scene-list__move">
                  <button
                    type="button"
                    className="button button--small button--ghost"
                    aria-label={t('sessions.moveUp', { name: scene.title })}
                    title={t('sessions.moveUp', { name: scene.title })}
                    disabled={index === 0}
                    onClick={() => void moveScene(session.id, scene.id, -1)}
                  >
                    <Icon name="up" />
                  </button>
                  <button
                    type="button"
                    className="button button--small button--ghost"
                    aria-label={t('sessions.moveDown', { name: scene.title })}
                    title={t('sessions.moveDown', { name: scene.title })}
                    disabled={index === session.scenes.length - 1}
                    onClick={() => void moveScene(session.id, scene.id, 1)}
                  >
                    <Icon name="down" />
                  </button>
                </span>
              </li>
            ))}
          </ol>
          <form
            className="row"
            onSubmit={async (event) => {
              event.preventDefault();
              const title = newTitle.trim() || t('sessions.sceneN', { number: session.scenes.length + 1 });
              const scene = await addScene(session.id, title);
              setNewTitle('');
              setPlanSceneId(scene.id);
            }}
          >
            <label className="visually-hidden" htmlFor="new-scene">
              {t('sessions.newSceneLabel')}
            </label>
            <input
              id="new-scene"
              className="input scene-list__new"
              value={newTitle}
              placeholder={t('sessions.newScenePlaceholder')}
              onChange={(event) => setNewTitle(event.target.value)}
            />
            <button type="submit" className="button">
              {t('sessions.addScene')}
            </button>
          </form>
        </>
      )}
    </div>
  );
}

/** Middle column: session details and the plan of the chosen scene (P2–P4). */
export function SessionPlanner() {
  const { t } = useTranslation();
  const session = useCurrentSession();
  const planSceneId = useUi((s) => s.planSceneId);
  const setSessionId = useUi((s) => s.setSessionId);
  const [deleting, setDeleting] = useState(false);
  if (!session) {
    return (
      <div className="stack">
        <h2>{t('phaseQuestion.prepare')}</h2>
        <p className="empty-hint">{t('sessions.none')}</p>
      </div>
    );
  }
  const scene = session.scenes.find((s) => s.id === planSceneId) ?? session.scenes[0];

  return (
    <div className="stack session-planner">
      <header className="session-planner__head">
        <h2>{t('sessions.sessionN', { number: session.number })}</h2>
        <label className="field">
          <span className="label">{t('sessions.title')}</span>
          <DraftInput
            value={session.title ?? ''}
            placeholder={t('sessions.titlePlaceholder')}
            onCommit={(title) => void updateSession(session.id, { title: title.trim() || undefined })}
          />
        </label>
        <label className="field">
          <span className="label">{t('sessions.date')}</span>
          <input
            type="date"
            className="input"
            value={session.date ?? ''}
            onChange={(event) => void updateSession(session.id, { date: event.target.value || undefined })}
          />
        </label>
        <button type="button" className="button button--small button--ghost" onClick={() => setDeleting(true)}>
          {t('sessions.deleteSession')}
        </button>
      </header>

      {scene ? (
        <ScenePlan key={scene.id} session={session} scene={scene} />
      ) : (
        <p className="empty-hint">{t('sessions.noScenesMain')}</p>
      )}

      <ConfirmDialog
        open={deleting}
        title={t('sessions.deleteSessionTitle')}
        message={t('sessions.deleteSessionMessage', { number: session.number })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          setSessionId(null);
          void deleteSession(session.id);
        }}
      />
    </div>
  );
}

function ScenePlan({ session, scene }: { session: SessionRecord; scene: Scene }) {
  const { t } = useTranslation();
  const { byId } = useCampaign();
  const openEntry = useUi((s) => s.openEntry);
  const [deleting, setDeleting] = useState(false);
  const pinned = scene.pinnedEntryIds.map((id) => byId.get(id)).filter((e) => e !== undefined);

  return (
    <section className="stack scene-plan" aria-labelledby="scene-title">
      <label className="field">
        <span className="label">{t('sessions.sceneTitle')}</span>
        <DraftInput
          id="scene-title"
          className="input scene-plan__title"
          value={scene.title}
          onCommit={(title) => void renameScene(session.id, scene.id, title)}
        />
      </label>
      <div className="field">
        <span className="label">{t('sessions.plan')}</span>
        <LinkTextField
          value={scene.plan.text}
          label={t('sessions.plan')}
          placeholder={t('sessions.planPlaceholder')}
          onSave={(text) => void setScenePlan(session.id, scene.id, text)}
        />
      </div>
      <div className="stack">
        <span className="label">{t('sessions.pinned')}</span>
        {pinned.length === 0 && <p className="muted small">{t('sessions.noPins')}</p>}
        <ul className="pin-list">
          {pinned.map((entry) => (
            <li key={entry.id} className="pin-list__item">
              <EntryCard entry={entry} onOpen={() => openEntry(entry.id)} />
              <button
                type="button"
                className="button button--small button--ghost"
                aria-label={t('sessions.unpin', { name: entry.name })}
                title={t('sessions.unpin', { name: entry.name })}
                onClick={() => void unpinEntry(session.id, scene.id, entry.id)}
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
        <EntryPicker
          label={t('sessions.pinLabel')}
          placeholder={t('sessions.pinPlaceholder')}
          exclude={scene.pinnedEntryIds}
          onPick={(id) => void pinEntry(session.id, scene.id, id)}
        />
      </div>
      <SceneMapsField session={session} scene={scene} />
      <SceneMusicField session={session} scene={scene} />
      <div>
        <button type="button" className="button button--small button--ghost" onClick={() => setDeleting(true)}>
          {t('sessions.deleteScene')}
        </button>
      </div>
      <ConfirmDialog
        open={deleting}
        title={t('sessions.deleteSceneTitle')}
        message={t('sessions.deleteSceneMessage', { name: scene.title })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          void deleteScene(session.id, scene.id);
        }}
      />
    </section>
  );
}

/** Right column while planning: what the last recap left for this session (N1, N7). */
export function SessionContext() {
  const { t } = useTranslation();
  const session = useCurrentSession();
  const previous = usePreviousSession(session);
  const planSceneId = useUi((s) => s.planSceneId);
  if (!session) return null;
  const todos = previous?.recap.nextTodos ?? [];
  const scene = session.scenes.find((s) => s.id === planSceneId) ?? session.scenes[0];
  return (
    <div className="stack">
      {scene && <SceneHelpers session={session} scene={scene} />}
      <section className="stack" aria-labelledby="prev-recap">
        <h2 id="prev-recap" className="label">
          {t('recap.previously')}
        </h2>
        {previous?.recap.previously.trim() ? (
          <p className="small pre-wrap">{previous.recap.previously}</p>
        ) : (
          <p className="muted small">{t('sessions.noPrevious')}</p>
        )}
      </section>
      <section className="stack" aria-labelledby="prev-todos">
        <h2 id="prev-todos" className="label">
          {t('sessions.todosFromLast')}
        </h2>
        {todos.length === 0 ? (
          <p className="muted small">{t('sessions.noTodos')}</p>
        ) : (
          <ul className="plain-list small">
            {todos.map((todo) => (
              <li key={todo.id} className={todo.done ? 'muted' : undefined}>
                {todo.done ? <Icon name="check" /> : '•'}{' '}
                <LinkText text={todo.text} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
