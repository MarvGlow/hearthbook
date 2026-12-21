import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db/database';
import { getProfile } from '../../core/profiles/registry';
import { resetDatabase } from '../../test/db';
import { createCampaign, setPartyResource } from './campaignRepo';

describe('party resources (stage 5)', () => {
  beforeEach(resetDatabase);

  it('the Wilderfeast profile declares Harmonie with a maximum of 3', () => {
    const harmony = getProfile('wilderfeast')!.partyResources?.find((r) => r.key === 'harmony');
    expect(harmony?.max).toBe(3);
  });

  it('stores the value on the campaign, clamped between 0 and the maximum', async () => {
    const campaign = await createCampaign({ name: 'Rudel am Fluss', profileId: 'wilderfeast', role: 'gm' });
    await setPartyResource(campaign.id, 'harmony', 2, 3);
    expect((await db.campaigns.get(campaign.id))?.partyResources).toEqual({ harmony: 2 });
    await setPartyResource(campaign.id, 'harmony', 7, 3);
    expect((await db.campaigns.get(campaign.id))?.partyResources).toEqual({ harmony: 3 });
    await setPartyResource(campaign.id, 'harmony', -1, 3);
    expect((await db.campaigns.get(campaign.id))?.partyResources).toEqual({ harmony: 0 });
  });
});
