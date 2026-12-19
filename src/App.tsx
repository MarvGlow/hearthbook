import { useEffect } from 'react';
import { useSettings } from './core/settings/settingsStore';
import { AppShell } from './features/shell/AppShell';
import { OfflineNotice } from './features/shell/OfflineNotice';

export function App() {
  const loaded = useSettings((s) => s.loaded);
  const load = useSettings((s) => s.load);

  useEffect(() => {
    void load();
  }, [load]);

  // Wait for stored language and theme, so the app never flashes the wrong ones.
  if (!loaded) return null;
  return <AppShell notice={<OfflineNotice />} />;
}
