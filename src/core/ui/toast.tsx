import { create } from 'zustand';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export interface ToastAction {
  label: string;
  run: () => void;
}

interface ToastState {
  message: string | null;
  /** Grows with every message, so the same text twice in a row starts the time again. */
  count: number;
  action: ToastAction | undefined;
  tone: 'info' | 'error';
  show: (message: string, tone?: 'info' | 'error', action?: ToastAction) => void;
  hide: () => void;
}

/** Short messages after an action (import done, backup saved, …). */
export const useToast = create<ToastState>()((set) => ({
  message: null,
  count: 0,
  action: undefined,
  tone: 'info',
  show: (message, tone = 'info', action) => set((s) => ({ message, tone, action, count: s.count + 1 })),
  hide: () => set({ message: null, action: undefined }),
}));

export const toast = (message: string, tone: 'info' | 'error' = 'info') => useToast.getState().show(message, tone);

/** Says what was just removed or ended and offers to take it back, instead of asking beforehand. */
export const toastWithUndo = (message: string, label: string, undo: () => void) =>
  useToast.getState().show(message, 'info', { label, run: undo });

export function Toast() {
  const { t } = useTranslation();
  const message = useToast((s) => s.message);
  const tone = useToast((s) => s.tone);
  const hide = useToast((s) => s.hide);
  const action = useToast((s) => s.action);
  const count = useToast((s) => s.count);

  useEffect(() => {
    if (!message || tone === 'error') return;
    const timer = window.setTimeout(hide, action ? 10000 : 6000);
    return () => window.clearTimeout(timer);
  }, [message, tone, action, count, hide]);

  if (!message) return null;
  return (
    <div className={`toast panel${tone === 'error' ? ' toast--error' : ''}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {action && (
        <button
          type="button"
          className="button button--small button--primary"
          onClick={() => {
            hide();
            action.run();
          }}
        >
          {action.label}
        </button>
      )}
      <button type="button" className="button button--small" onClick={hide}>
        {t('common.close')}
      </button>
    </div>
  );
}
