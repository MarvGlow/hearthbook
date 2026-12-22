import { useEffect } from 'react';
import { useUi } from './store';

/** Whether the open map or board fills the window; Escape makes it small again. */
export function useMaximized(): [boolean, (maximized: boolean) => void] {
  const maximized = useUi((s) => s.mapMaximized);
  const setMaximized = useUi((s) => s.setMapMaximized);

  useEffect(() => {
    if (!maximized) return;
    function onKey(event: KeyboardEvent) {
      // An open preview, a dialog or a field takes its own Escape first.
      if (event.key !== 'Escape' || event.defaultPrevented || useUi.getState().peekId || document.querySelector('dialog[open]')) return;
      setMaximized(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maximized, setMaximized]);

  return [maximized, setMaximized];
}
