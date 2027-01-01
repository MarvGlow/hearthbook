import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db/database';
import { resetDatabase } from '../../test/db';
import { createCampaign, setPartyResource, setPartyResourceMax } from '../campaigns/campaignRepo';
import { buildCampaignFile, importCampaignFile } from '../transfer/campaignFile';
import { addProject, normalizePartyBase, updatePartyBase, updateProject } from './partyBase';

describe('home and projects of the party', () => {
  beforeEach(resetDatabase);

  it('survives export and import as a copy', async () => {
    const { id } = await createCampaign({ name: 'Rudel', profileId: 'wilderfeast', role: 'player' });
    await updatePartyBase(id, { name: 'Alte Mühle', extensions: 'Räucherofen' });
    await addProject(id, 'Dach flicken', 10);
    const project = (await db.campaigns.get(id))!.partyBase!.projects[0]!;
    await updateProject(id, project.id, { progress: 6 });
    const copy = await importCampaignFile(await buildCampaignFile(id), 'copy');
    expect((await db.campaigns.get(copy))?.partyBase).toMatchObject({
      name: 'Alte Mühle',
      extensions: 'Räucherofen',
      projects: [{ name: 'Dach flicken', progress: 6, target: 10, done: false }],
    });
    await updateProject(id, project.id, null);
    expect((await db.campaigns.get(id))?.partyBase?.projects).toEqual([]);
  });

  it('tolerates damaged data', () => {
    expect(normalizePartyBase({ name: 3, projects: [null, { name: 'x', progress: -4, target: 'y' }] })).toMatchObject({
      name: '',
      projects: [{ name: 'x', progress: 0, target: 0, done: false }],
    });
    expect(normalizePartyBase(null).projects).toEqual([]);
  });

  it('lowers the value together with the maximum', async () => {
    const { id } = await createCampaign({ name: 'Rudel', profileId: 'wilderfeast', role: 'player' });
    await setPartyResource(id, 'harmony', 3, 3);
    await setPartyResourceMax(id, 'harmony', 2);
    expect(await db.campaigns.get(id)).toMatchObject({ partyResources: { harmony: 2 }, partyResourceMax: { harmony: 2 } });
  });
});
