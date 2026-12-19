import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { Id } from '../../core/model/types';
import { loadMedia } from './mediaRepo';

/** Bumped when folder access was granted or files were added, so images load again. */
export const useMediaVersion = create<{ version: number; bump: () => void }>()((set) => ({
  version: 0,
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

export type MediaUrl =
  | { status: 'loading' }
  | { status: 'ok'; url: string }
  | { status: 'missing' }
  | { status: 'noAccess' };

/** Object URL for a media reference, with the warning states of G10. */
export function useMediaUrl(campaignId: Id, path: string | undefined): MediaUrl {
  const version = useMediaVersion((s) => s.version);
  const key = `${campaignId}|${path ?? ''}|${version}`;
  // The loaded state remembers which request it answers; a newer request shows "loading".
  const [state, setState] = useState<{ key: string; value: MediaUrl } | null>(null);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    let url: string | undefined;
    loadMedia(campaignId, path)
      .then((result) => {
        if (cancelled) return;
        if (result.status === 'ok') {
          url = URL.createObjectURL(result.blob);
          setState({ key, value: { status: 'ok', url } });
        } else {
          setState({ key, value: { status: result.status } });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ key, value: { status: 'missing' } });
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [campaignId, path, key]);

  if (!path) return { status: 'missing' };
  return state?.key === key ? state.value : { status: 'loading' };
}
