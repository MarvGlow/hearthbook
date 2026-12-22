import { useEffect } from 'react';
import { useCampaign } from '../campaign/CampaignContext';
import { useMusic } from './musicStore';

/** Keeps the player in step with the open campaign, and the play keys of keyboard or headset with the player. */
export function useMusicSync(): void {
  const { campaign } = useCampaign();
  const { id, music } = campaign;

  useEffect(() => {
    useMusic.getState().sync(id, music ?? []);
  }, [id, music]);

  useEffect(() => {
    void useMusic.getState().loadMaster();
    const session = 'mediaSession' in navigator ? navigator.mediaSession : undefined;
    session?.setActionHandler('play', () => void useMusic.getState().play());
    session?.setActionHandler('pause', () => useMusic.getState().pause());
    session?.setActionHandler('nexttrack', () => useMusic.getState().skip());
    return () => {
      useMusic.getState().close();
      for (const action of ['play', 'pause', 'nexttrack'] as const) session?.setActionHandler(action, null);
    };
  }, [id]);
}
