import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCampaign } from '../campaign/CampaignContext';
import { createCharacter, setCharacter } from './playerRepo';
import { PLAYER_CHARACTER } from '../transfer/characterCard';

interface Props {
  onDone: () => void;
  /** Present when the player already has a character and only wants to switch. */
  onCancel?: () => void;
}

/** SP1: which character does the player play? A pregen from a player package or a new one from the template. */
export function CharacterChooser({ onDone, onCancel }: Props) {
  const { t } = useTranslation();
  const { campaign, profile, entries } = useCampaign();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const characters = entries
    .filter((e) => e.type === PLAYER_CHARACTER && !e.archived)
    .sort((a, b) => a.name.localeCompare(b.name));

  async function create() {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await createCharacter(campaign.id, profile, trimmed);
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel stack" aria-labelledby="chooser-title">
      <h2 id="chooser-title">{t('player.chooseTitle')}</h2>
      {characters.length > 0 && (
        <>
          <p className="muted">{t('player.chooseHint')}</p>
          <ul className="player-list">
            {characters.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="button player-list__item"
                  aria-pressed={campaign.characterId === c.id}
                  onClick={async () => {
                    await setCharacter(campaign.id, c.id);
                    onDone();
                  }}
                >
                  <span className="player-list__name">{c.name}</span>
                  <span className="muted small">{[c.pc?.classLevel, c.pc?.playerName].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <label className="field">
          <span className="label">{characters.length > 0 ? t('player.newCharacterOr') : t('player.newCharacter')}</span>
          <input
            className="input"
            value={name}
            placeholder={t('player.characterNamePlaceholder')}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="row">
          {onCancel && (
            <button type="button" className="button" onClick={onCancel}>
              {t('common.cancel')}
            </button>
          )}
          <button type="submit" className="button button--primary" disabled={!name.trim() || busy}>
            {t('player.createCharacter')}
          </button>
        </div>
      </form>
    </section>
  );
}
