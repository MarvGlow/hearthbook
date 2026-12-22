import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { MusicScene } from '../../core/model/types';

export function useSortedMusic(scenes: MusicScene[] | undefined): MusicScene[] {
  const { i18n } = useTranslation();
  return useMemo(
    () => [...(scenes ?? [])].sort((a, b) => a.name.localeCompare(b.name, i18n.language, { numeric: true })),
    [scenes, i18n.language],
  );
}
