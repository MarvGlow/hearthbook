import { useLiveQuery } from 'dexie-react-hooks';
import type { Id } from '../../core/model/types';
import { getCampaignFolder } from '../media/mediaRepo';

/** MU2: music needs the campaign folder (Windows). undefined while loading. */
export function useMusicFolder(campaignId: Id): boolean | undefined {
  return useLiveQuery(async () => (await getCampaignFolder(campaignId)) !== undefined, [campaignId]);
}
