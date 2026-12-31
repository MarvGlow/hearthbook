import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import type { IconName } from '../../core/icons/icons';
import { useLocalize } from '../../core/profiles/useLocalize';
import { useSettings } from '../../core/settings/settingsStore';
import { PLAYER_TABS, useUi } from '../../core/ui/store';
import { markOpened } from '../campaigns/campaignRepo';
import { accentVariables } from '../campaign/accent';
import { useCampaign } from '../campaign/CampaignContext';
import { CampaignMenu } from '../campaign/CampaignMenu';
import { useCampaignShortcuts } from '../campaign/useCampaignShortcuts';
import { Warnings } from '../campaign/Warnings';
import { BoardTab } from '../board/BoardPlaces';
import { DiceBar } from '../dice/DiceBar';
import { NewEntryDialog } from '../entries/NewEntryDialog';
import { SaveHint } from '../shell/SaveHint';
import { CharacterChooser } from './CharacterChooser';
import { CharacterTab } from './CharacterTab';
import { JournalTab } from './JournalTab';
import { MapsTab } from './MapsTab';
import { PartyTab } from './PartyTab';
import { PeopleTab } from './PeopleTab';
import { PlayerEntryView } from './PlayerEntryView';
import { ownCharacter } from './playerRepo';
import { usePlayerWide } from './usePlayerWide';
import './player.css';

const TAB_ICONS: Record<(typeof PLAYER_TABS)[number], IconName> = {
  character: 'character',
  party: 'type-creature',
  journal: 'journal',
  people: 'people',
  board: 'board',
  maps: 'map',
  dice: 'dice',
};

interface Props {
  onOpenSettings: () => void;
}

/**
 * Player mode (SP1–SP7): large touch targets, navigation at the top (Charakter · Rudel, if the system has one ·
 * Tagebuch · Personen · Netz · Karten, if there are any · Würfel) with "Neu" for any kind of entry. One column on
 * small windows, side by side on large ones (setting of the device).
 */
export function PlayerShell({ onOpenSettings }: Props) {
  const { t } = useTranslation();
  const { campaign, profile, entries, byId } = useCampaign();
  const theme = useSettings((s) => s.theme);
  const tab = useUi((s) => s.playerTab);
  const setTab = useUi((s) => s.setPlayerTab);
  const entryId = useUi((s) => s.entryId);
  const closeCampaign = useUi((s) => s.closeCampaign);
  const setNewEntryOpen = useUi((s) => s.setNewEntryOpen);
  const [choosing, setChoosing] = useState(false);
  const character = ownCharacter(campaign.characterId, entries);
  // Maps come with a player package; without any the navigation stays as it is.
  const hasMaps = (campaign.maps?.length ?? 0) > 0;
  const openEntry = entryId ? byId.get(entryId) : undefined;

  const wide = usePlayerWide();
  const lt = useLocalize();
  const partyBase = profile?.partyBase;
  const tabs = PLAYER_TABS.filter((key) => (key !== 'maps' || hasMaps) && (key !== 'party' || partyBase));

  useCampaignShortcuts('player');

  useEffect(() => {
    void markOpened(campaign.id);
  }, [campaign.id]);

  const heading = character ? [character.name, character.pc?.classLevel].filter((x) => x?.trim()).join(' · ') : campaign.name;

  let content;
  if (!character || choosing) {
    content = <CharacterChooser onDone={() => setChoosing(false)} onCancel={character ? () => setChoosing(false) : undefined} />;
  } else if (openEntry) {
    content = <PlayerEntryView key={openEntry.id} entry={openEntry} />;
  } else if (tab === 'character') {
    content = <CharacterTab character={character} />;
  } else if (tab === 'party' && partyBase) {
    content = <PartyTab def={partyBase} />;
  } else if (tab === 'journal') {
    content = <JournalTab />;
  } else if (tab === 'people') {
    content = <PeopleTab />;
  } else if (tab === 'board') {
    content = <BoardTab />;
  } else if (tab === 'maps') {
    content = <MapsTab />;
  } else {
    content = (
      <div className="panel stack player__reading">
        <h2 className="label">{t('player.tab.dice')}</h2>
        <DiceBar inline />
      </div>
    );
  }

  return (
    <div className={`player${wide ? ' player--wide' : ''}`} style={accentVariables(campaign.accent, theme) as CSSProperties}>
      <header className="player__header panel">
        <button
          type="button"
          className="button player__back"
          onClick={closeCampaign}
          aria-label={t('header.backToCampaigns')}
          title={t('header.backToCampaigns')}
        >
          <Icon name="home" />
        </button>
        <div className="player__title">
          <span className="label">
            {t('player.headerLabel', { campaign: campaign.name, system: profile?.name ?? campaign.profileId })}
          </span>
          <h1>{heading}</h1>
          <SaveHint />
        </div>
        <CampaignMenu onOpenSettings={onOpenSettings} onChangeCharacter={character ? () => setChoosing(true) : undefined} />
      </header>

      <Warnings />

      {character && !choosing && (
        <nav className="player__nav" aria-label={t('player.nav')}>
          <div className="player__tabs">
            {tabs.map((key) => {
              const active = tab === key && !openEntry;
              return (
                <button
                  key={key}
                  type="button"
                  className="player__tab"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(key)}
                >
                  <Icon name={TAB_ICONS[key]} />
                  <span>{key === 'party' ? lt(partyBase?.tab) : t(`player.tab.${key}`)}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="button button--primary player__new" title={t('player.newEntryHint')} onClick={() => setNewEntryOpen(true)}>
            <Icon name="plus" /> {t('player.newEntry')}
          </button>
        </nav>
      )}

      <main className="player__main" aria-label={t('layout.content')}>
        {content}
      </main>

      {character && !choosing && <NewEntryDialog firstType="person" withSummary />}
    </div>
  );
}
