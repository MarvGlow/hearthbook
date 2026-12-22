import { useTranslation } from 'react-i18next';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign } from '../campaign/CampaignContext';
import { setSceneMusic } from './musicRepo';
import { useSortedMusic } from './useSortedMusic';

/** P5, while planning: the music that starts with this scene. */
export function SceneMusicField({ session, scene }: { session: SessionRecord; scene: Scene }) {
  const { t } = useTranslation();
  const { campaign } = useCampaign();
  const music = useSortedMusic(campaign.music);
  if (music.length === 0) return null;
  return (
    <label className="field">
      <span className="label">{t('music.sceneMusic')}</span>
      <select
        className="select"
        value={music.some((m) => m.id === scene.musicSceneId) ? scene.musicSceneId : ''}
        onChange={(event) => void setSceneMusic(session.id, scene.id, event.target.value || undefined)}
      >
        <option value="">{t('music.sceneMusicNone')}</option>
        {music.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </label>
  );
}
