import { create } from 'zustand';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

interface ToastState {
  message: string | null;
  tone: 'info' | 'error';
  show: (message: string, tone?: 'info' | 'error') => void;
  hide: () => void;
}

/** Short messages after an action (import done, backup saved, …). */
export const useToast = create<ToastState>()((set) => ({
  message: null,
  tone: 'info',
  show: (message, tone = 'info') => set({ message, tone }),
  hide: () => set({ message: null }),
}));

export const toast = (message: string, tone: 'info' | 'error' = 'info') => useToast.getState().show(message, tone);

export function Toast() {
  const { t } = useTranslation();
  const message = useToast((s) => s.message);
  const tone = useToast((s) => s.tone);
  const hide = useToast((s) => s.hide);

  useEffect(() => {
    if (!message || tone === 'error') return;
    const timer = window.setTimeout(hide, 6000);
    return () => window.clearTimeout(timer);
  }, [message, tone, hide]);

  if (!message) return null;
  return (
    <div className={`toast panel${tone === 'error' ? ' toast--error' : ''}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      <button type="button" className="button button--small" onClick={hide}>
        {t('common.close')}
      </button>
    </div>
  );
}
