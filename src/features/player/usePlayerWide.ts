import { useSyncExternalStore } from 'react';
import { useSettings } from '../../core/settings/settingsStore';

/** From here on two columns are readable; "automatic" waits until there is comfortable room. */
const WIDE_MIN = 700;
const WIDE_AUTO = 900;

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined;
      list?.addEventListener?.('change', onChange);
      return () => list?.removeEventListener?.('change', onChange);
    },
    () => typeof window.matchMedia === 'function' && window.matchMedia(query).matches,
  );
}

/** Player mode side by side instead of one column: by the window size and the setting of this device. */
export function usePlayerWide(): boolean {
  const layout = useSettings((s) => s.playerLayout);
  const fits = useMediaQuery(`(min-width: ${WIDE_MIN}px)`);
  const roomy = useMediaQuery(`(min-width: ${WIDE_AUTO}px)`);
  return layout === 'wide' ? fits : layout === 'auto' && roomy;
}
