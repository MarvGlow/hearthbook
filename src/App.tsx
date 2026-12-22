import { useEffect, useState } from 'react';
import { useSettings } from './core/settings/settingsStore';
import { rememberPlace, restorePlace } from './core/ui/place';
import { useUi } from './core/ui/store';
import { Toast } from './core/ui/toast';
import { CampaignProvider, useCampaign } from './features/campaign/CampaignContext';
import { CampaignShell } from './features/campaign/CampaignShell';
import { PlayerShell } from './features/player/PlayerShell';
import { OfflineNotice } from './features/shell/OfflineNotice';
import { SettingsDialog } from './features/shell/SettingsDialog';
import { StartScreen } from './features/start/StartScreen';

interface Props {
  /** Service worker notice; left out in tests. */
  notice?: boolean;
}

export function App({ notice = true }: Props) {
  const loaded = useSettings((s) => s.loaded);
  const load = useSettings((s) => s.load);
  const campaignId = useUi((s) => s.campaignId);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let left = false;
    void load()
      .then(restorePlace)
      .then(() => {
        if (left) return;
        stop = rememberPlace();
        setPlaced(true);
      });
    return () => {
      left = true;
      stop?.();
    };
  }, [load]);

  // Wait for stored language, theme and place, so the app never flashes the wrong ones.
  if (!loaded || !placed) return null;
  const openSettings = () => setSettingsOpen(true);
  return (
    <>
      {campaignId ? (
        <CampaignProvider campaignId={campaignId}>
          <CampaignFrame onOpenSettings={openSettings} />
        </CampaignProvider>
      ) : (
        <StartScreen onOpenSettings={openSettings} />
      )}
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      {notice && <OfflineNotice />}
      <Toast />
    </>
  );
}

/** The mode of a campaign decides its frame: game master (three columns) or player (one column, SP7). */
function CampaignFrame({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { campaign } = useCampaign();
  return campaign.role === 'player' ? (
    <PlayerShell onOpenSettings={onOpenSettings} />
  ) : (
    <CampaignShell onOpenSettings={onOpenSettings} />
  );
}
