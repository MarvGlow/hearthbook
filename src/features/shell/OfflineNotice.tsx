import { useRegisterSW } from 'virtual:pwa-register/react';
import { useTranslation } from 'react-i18next';

/** Registers the service worker and tells the user once the app works offline. */
export function OfflineNotice() {
  const { t } = useTranslation();
  const {
    offlineReady: [offlineReady, setOfflineReady],
  } = useRegisterSW();

  if (!offlineReady) return null;
  return (
    <div className="notice panel" role="status">
      <span>{t('pwa.offlineReady')}</span>
      <button type="button" className="button" onClick={() => setOfflineReady(false)}>
        {t('pwa.dismiss')}
      </button>
    </div>
  );
}
