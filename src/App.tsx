import { useEffect, useState } from 'react';
import { useSettings } from './core/settings/settingsStore';
import { useUi } from './core/ui/store';
import { Toast } from './core/ui/toast';
import { CampaignProvider } from './features/campaign/CampaignContext';
import { CampaignShell } from './features/campaign/CampaignShell';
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

  useEffect(() => {
    void load();
  }, [load]);

  // Wait for stored language and theme, so the app never flashes the wrong ones.
  if (!loaded) return null;
  const openSettings = () => setSettingsOpen(true);
  return (
    <>
      {campaignId ? (
        <CampaignProvider campaignId={campaignId}>
          <CampaignShell onOpenSettings={openSettings} />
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
