import { useEffect, useRef, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../core/icons/Icon';
import { db } from '../../core/db/database';
import { useSettings } from '../../core/settings/settingsStore';
import { useUi, RECENT_LIMIT } from '../../core/ui/store';
import { markOpened } from '../campaigns/campaignRepo';
import { EntryList } from '../entries/EntryList';
import { EntryView } from '../entries/EntryView';
import { LinksPanel } from '../entries/LinksPanel';
import { NewEntryDialog } from '../entries/NewEntryDialog';
import { SearchDialog } from '../search/SearchDialog';
import { PhaseSwitcher } from '../shell/PhaseSwitcher';
import { SaveHint } from '../shell/SaveHint';
import { GeneratorDialog } from '../generators/GeneratorDialog';
import { DiceBar } from '../dice/DiceBar';
import { BoardEntries } from '../board/BoardEntries';
import { BoardMain } from '../board/BoardPlaces';
import { MapsSidebar, MapsView } from '../maps/MapsView';
import { MusicControl, MusicDock } from '../music/MusicControl';
import { MusicSidebar, MusicView } from '../music/MusicView';
import { TimelineSidebar, TimelineView } from '../timeline/TimelineView';
import { useMusicSync } from '../music/useMusicSync';
import { RecapView } from '../recap/RecapView';
import { EntryDrawer } from '../sessions/EntryDrawer';
import { SessionContext, SessionPlanner, SessionSidebar } from '../sessions/SessionPlanner';
import { useCurrentSession } from '../sessions/useSession';
import { TableView } from '../table/TableView';
import { accentVariables } from './accent';
import { CampaignMenu } from './CampaignMenu';
import { useCampaign } from './CampaignContext';
import { useCampaignShortcuts } from './useCampaignShortcuts';
import { Warnings } from './Warnings';
import '../shell/shell.css';

interface Props {
  onOpenSettings: () => void;
}

/** App frame of an open campaign: header, list, entry, links (docs/STYLE.md, "Grundgerüst"). */
export function CampaignShell({ onOpenSettings }: Props) {
  const { t } = useTranslation();
  const { campaign, profile, byId } = useCampaign();
  const theme = useSettings((s) => s.theme);
  const phase = useUi((s) => s.phase);
  const entryId = useUi((s) => s.entryId);
  const back = useUi((s) => s.back);
  const forward = useUi((s) => s.forward);
  const goBack = useUi((s) => s.goBack);
  const goForward = useUi((s) => s.goForward);
  const closeCampaign = useUi((s) => s.closeCampaign);
  const setSearchOpen = useUi((s) => s.setSearchOpen);
  // Campaign whose recent list has been loaded; until then nothing is written back.
  const recentLoadedFor = useRef<string | null>(null);
  const recent = useUi((s) => s.recent);
  const prepareView = useUi((s) => s.prepareView);
  const setPrepareView = useUi((s) => s.setPrepareView);
  const mapMaximized = useUi((s) => s.mapMaximized);
  const session = useCurrentSession();

  useCampaignShortcuts();
  useMusicSync();

  // Remember when the campaign was opened (S1) and which entries were opened last (G7).
  useEffect(() => {
    void markOpened(campaign.id);
    recentLoadedFor.current = null;
    void db.settings.get(`recent:${campaign.id}`).then((record) => {
      const ids = Array.isArray(record?.value) ? (record.value as string[]) : [];
      const current = useUi.getState().recent;
      useUi.getState().setRecent([...current, ...ids.filter((id) => !current.includes(id))].slice(0, RECENT_LIMIT));
      recentLoadedFor.current = campaign.id;
    });
  }, [campaign.id]);

  useEffect(() => {
    if (recentLoadedFor.current === campaign.id) void db.settings.put({ key: `recent:${campaign.id}`, value: recent });
  }, [recent, campaign.id]);

  const entry = entryId ? byId.get(entryId) : undefined;

  return (
    <div className="shell" style={accentVariables(campaign.accent, theme) as CSSProperties}>
      <header className="shell__header panel">
        <button type="button" className="button" onClick={closeCampaign}>
          <Icon name="home" /> {t('header.backToCampaigns')}
        </button>
        <div className="shell__title">
          <span className="label">
            {t('header.campaignLabel', { system: profile?.name ?? campaign.profileId })}
            {session && phase !== 'prepare' ? ` · ${t('sessions.sessionN', { number: session.number })}` : ''}
          </span>
          <h1 title={campaign.name}>{campaign.name}</h1>
          <SaveHint />
        </div>
        {/* Back and forward move through the entries in "Vorbereiten"; elsewhere nothing would be seen. */}
        {phase === 'prepare' && (
          <div className="row" role="group" aria-label={t('header.back')}>
            <button type="button" className="button button--small" onClick={goBack} disabled={back.length === 0} aria-label={t('header.back')} title={t('header.back')}>
              <Icon name="back" />
            </button>
            <button type="button" className="button button--small" onClick={goForward} disabled={forward.length === 0} aria-label={t('header.forward')} title={t('header.forward')}>
              <Icon name="forward" />
            </button>
          </div>
        )}
        <PhaseSwitcher />
        <button type="button" className="button shell__search" title={t('header.searchPlaceholder')} onClick={() => setSearchOpen(true)}>
          <Icon name="search" />
          <span className="shell__search-label">{t('header.search')}</span>
          <span className="muted shell__search-hint">{t('header.searchPlaceholder')}</span>
        </button>
        <CampaignMenu onOpenSettings={onOpenSettings} />
      </header>

      <Warnings />

      {phase === 'prepare' && (
        <div className="shell__columns">
          <nav className="shell__sidebar panel" aria-label={t('layout.sidebar')}>
            <div className="prepare-switch" role="group" aria-label={t('sessions.prepareSwitch')}>
              <button type="button" className="button button--small" aria-pressed={prepareView === 'world'} onClick={() => setPrepareView('world')}>
                <Icon name="world" /> {t('sessions.world')}
              </button>
              <button type="button" className="button button--small" aria-pressed={prepareView === 'session'} onClick={() => setPrepareView('session')}>
                <Icon name="session" /> {t('sessions.planSession')}
              </button>
              <button type="button" className="button button--small" aria-pressed={prepareView === 'maps'} onClick={() => setPrepareView('maps')}>
                <Icon name="map" /> {t('maps.title')}
              </button>
              <button type="button" className="button button--small" aria-pressed={prepareView === 'board'} title={t('board.title')} onClick={() => setPrepareView('board')}>
                <Icon name="board" /> {t('board.tab')}
              </button>
              <button type="button" className="button button--small" aria-pressed={prepareView === 'music'} onClick={() => setPrepareView('music')}>
                <Icon name="music" /> {t('music.title')}
              </button>
              <button type="button" className="button button--small" aria-pressed={prepareView === 'timeline'} onClick={() => setPrepareView('timeline')}>
                <Icon name="timeline" /> {t('timeline.title')}
              </button>
            </div>
            {prepareView === 'world' && <EntryList />}
            {prepareView === 'session' && <SessionSidebar />}
            {prepareView === 'maps' && <MapsSidebar />}
            {prepareView === 'board' && <BoardEntries />}
            {prepareView === 'music' && <MusicSidebar />}
            {prepareView === 'timeline' && <TimelineSidebar />}
          </nav>
          {prepareView === 'maps' ? (
            <MapsView />
          ) : prepareView === 'board' ? (
            <BoardMain />
          ) : prepareView === 'music' ? (
            <MusicView />
          ) : prepareView === 'timeline' ? (
            <TimelineView />
          ) : (
            <>
              <main className="shell__content panel" aria-label={t('layout.content')}>
                {prepareView === 'session' ? (
                  <SessionPlanner />
                ) : entry ? (
                  <EntryView key={entry.id} entry={entry} />
                ) : (
                  <div className="stack">
                    <h2>{t('phaseQuestion.prepare')}</h2>
                    <p className="empty-hint">{t('entries.noneSelected')}</p>
                  </div>
                )}
              </main>
              <aside className="shell__context panel" aria-label={t('layout.context')}>
                {prepareView === 'session' ? <SessionContext /> : <LinksPanel entry={entry} />}
              </aside>
            </>
          )}
        </div>
      )}
      {((phase === 'prepare' && prepareView !== 'world') || (phase === 'table' && mapMaximized)) && <EntryDrawer />}
      {phase === 'table' && (
        <>
          <TableView />
          <DiceBar generators lead={<MusicControl />} />
        </>
      )}
      {phase === 'recap' && <RecapView />}
      {phase !== 'table' && <MusicDock />}

      <SearchDialog />
      <NewEntryDialog />
      <GeneratorDialog />
    </div>
  );
}
