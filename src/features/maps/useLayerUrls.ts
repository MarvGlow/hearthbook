import { useEffect, useMemo, useState } from 'react';
import type { Id } from '../../core/model/types';
import { loadMedia } from '../media/mediaRepo';
import { useMediaVersion, type MediaUrl } from '../media/useMediaUrl';

/** Object URLs for the images of a map's layers, by path, with the warning states of G10. */
export function useLayerUrls(campaignId: Id, paths: string[]): ReadonlyMap<string, MediaUrl> {
  const version = useMediaVersion((s) => s.version);
  const list = [...new Set(paths)].sort().join('\n');
  const key = `${campaignId}|${version}|${list}`;
  const [state, setState] = useState<{ key: string; urls: ReadonlyMap<string, MediaUrl> } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    void Promise.all(
      list
        .split('\n')
        .filter(Boolean)
        .map(async (path): Promise<[string, MediaUrl]> => {
          const result = await loadMedia(campaignId, path).catch(() => ({ status: 'missing' as const }));
          if (result.status !== 'ok') return [path, { status: result.status }];
          if (cancelled) return [path, { status: 'loading' }];
          const url = URL.createObjectURL(result.blob);
          created.push(url);
          return [path, { status: 'ok', url }];
        }),
    ).then((entries) => {
      if (!cancelled) setState({ key, urls: new Map(entries) });
    });
    return () => {
      cancelled = true;
      for (const url of created) URL.revokeObjectURL(url);
    };
  }, [campaignId, list, key]);

  return useMemo(() => (state?.key === key ? state.urls : new Map<string, MediaUrl>()), [state, key]);
}
