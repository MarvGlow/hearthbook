import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { useCampaign } from '../campaign/CampaignContext';
import { LinkText } from '../entries/LinkText';
import { LinkTextField } from '../entries/LinkTextField';
import { addThread, createSession, updateThread } from '../sessions/sessionRepo';
import { setJournal, setSessionDate } from './playerRepo';

/** SP5: quests (open, ticked off) and one diary text per evening, newest first. */
export function JournalTab() {
  return (
    <div className="stack player__stack player__columns">
      <Quests />
      <Diary />
    </div>
  );
}

function Quests() {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const [text, setText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const open = campaign.openThreads.filter((q) => !q.done);
  const done = campaign.openThreads.filter((q) => q.done);

  const item = (quest: (typeof campaign.openThreads)[number]) => (
    <li key={quest.id} className="quest">
      <label className="quest__check">
        <input
          type="checkbox"
          checked={quest.done}
          onChange={(event) => void updateThread(campaign.id, quest.id, { done: event.target.checked })}
        />
        <span className={quest.done ? 'quest__text quest__text--done' : 'quest__text'}>
          <LinkText text={quest.text} />
        </span>
      </label>
      <button
        type="button"
        className="button button--small button--ghost"
        aria-label={t('player.removeQuest', { text: quest.text })}
        title={t('common.remove')}
        onClick={() => void updateThread(campaign.id, quest.id, null)}
      >
        <Icon name="close" />
      </button>
    </li>
  );

  return (
    <section className="panel stack" aria-labelledby="quests-title">
      <h2 id="quests-title" className="label">
        {t('player.quests')}
      </h2>
      {open.length === 0 && <p className="empty-hint">{t('player.questsEmpty')}</p>}
      <ul className="quest-list">{open.map(item)}</ul>
      <form
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          void addThread(campaign.id, text);
          setText('');
        }}
      >
        <label className="visually-hidden" htmlFor="new-quest">
          {t('player.newQuest')}
        </label>
        <input
          id="new-quest"
          className="input player__grow"
          value={text}
          placeholder={t('player.newQuestPlaceholder')}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="button" disabled={!text.trim()}>
          {t('common.add')}
        </button>
      </form>
      {done.length > 0 && (
        <>
          <button
            type="button"
            className="button button--ghost button--small"
            aria-expanded={showDone}
            onClick={() => setShowDone((v) => !v)}
          >
            {t('player.questsDone', { count: done.length })}
          </button>
          {showDone && <ul className="quest-list">{done.map(item)}</ul>}
        </>
      )}
    </section>
  );
}

function Diary() {
  const { t } = useTranslation();
  const { campaign, sessions } = useCampaign();
  const newestFirst = [...sessions].reverse();

  return (
    <section className="panel stack" aria-labelledby="diary-title">
      <div className="player__section-head">
        <h2 id="diary-title" className="label">
          {t('player.diary')}
        </h2>
        <button type="button" className="button button--primary" onClick={() => void createSession(campaign.id)}>
          {t('player.newEvening')}
        </button>
      </div>
      {newestFirst.length === 0 && <p className="empty-hint">{t('player.diaryEmpty')}</p>}
      {newestFirst.map((session) => (
        <article key={session.id} className="diary-entry stack" aria-labelledby={`evening-${session.id}`}>
          <div className="player__section-head">
            <h3 id={`evening-${session.id}`}>{t('player.eveningN', { number: session.number })}</h3>
            <label className="row small">
              <span className="visually-hidden">{t('player.eveningDate', { number: session.number })}</span>
              <input
                type="date"
                className="input diary-entry__date"
                value={session.date ?? ''}
                onChange={(event) => void setSessionDate(session.id, event.target.value)}
              />
            </label>
          </div>
          <LinkTextField
            value={session.journal ?? ''}
            label={t('player.diaryText', { number: session.number })}
            placeholder={t('player.diaryPlaceholder')}
            onSave={(text) => void setJournal(session.id, text)}
          />
        </article>
      ))}
    </section>
  );
}
