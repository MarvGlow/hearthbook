import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db/database';
import { fromEditable, linkMarker, plainText, toRichText } from '../../core/links/richText';
import { getProfile } from '../../core/profiles/registry';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import {
  archiveEntry,
  backlinks,
  createEntry,
  createLinkedNote,
  deleteEntry,
  renameEntry,
  restoreEntry,
  updateEntry,
} from './entryRepo';

const dnd = getProfile('dnd-2024');

async function setup() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const merla = await createEntry(campaign.id, dnd, { type: 'person', name: 'Merla Dorn' });
  const inn = await createEntry(campaign.id, dnd, { type: 'place', name: 'Gasthaus Zum Treibholz' });
  return { campaign, merla, inn };
}

describe('entries', () => {
  beforeEach(resetDatabase);

  it('creates an entry with the blocks of its template', async () => {
    const { campaign } = await setup();
    const creature = await createEntry(campaign.id, dnd, { type: 'creature', name: 'Moorschlinger' });
    expect(Object.keys(creature.blocks)).toEqual([
      'defense', 'hp', 'abilities', 'details', 'traits', 'actions', 'bonusActions', 'reactions', 'legendary',
      'conditions', 'behavior', 'habitat',
    ]);
    const pc = await createEntry(campaign.id, dnd, { type: 'player-character', name: 'Ilva' });
    expect(pc.pc?.quickStats).toEqual(['ac', 'hp', 'pp']);
  });

  it('stores links as ids and finds backlinks', async () => {
    const { merla, inn } = await setup();
    await updateEntry(inn.id, { body: toRichText(`Geführt von ${linkMarker(merla.id)}.`) });
    expect((await db.entries.get(inn.id))?.linkIds).toEqual([merla.id]);
    expect((await backlinks(merla.id)).map((e) => e.id)).toEqual([inn.id]);
  });

  it('keeps all links when an entry is renamed', async () => {
    const { merla, inn } = await setup();
    const known = [{ id: merla.id, name: merla.name }];
    await updateEntry(inn.id, { body: fromEditable('Geführt von @Merla Dorn.', [], known), summary: `Wirtin: ${linkMarker(merla.id)}` });
    await renameEntry(merla.id, 'Merla Treibholz');

    const stored = (await db.entries.get(inn.id))!;
    const nameOf = (id: string) => (id === merla.id ? 'Merla Treibholz' : undefined);
    expect(plainText(stored.body.text, nameOf)).toBe('Geführt von Merla Treibholz.');
    expect(plainText(stored.summary, nameOf)).toBe('Wirtin: Merla Treibholz');
    expect((await backlinks(merla.id)).map((e) => e.id)).toEqual([inn.id]);
    expect((await db.entries.get(merla.id))?.name).toBe('Merla Treibholz');
  });

  it('creates an empty note for an unknown name and links it right away', async () => {
    const { campaign, inn } = await setup();
    const cult = await createLinkedNote(campaign.id, dnd, 'Kult der Spirale');
    expect(cult.type).toBe('note');
    await updateEntry(inn.id, { body: toRichText(`Treffpunkt von ${linkMarker(cult.id)}`) });
    expect((await backlinks(cult.id)).map((e) => e.name)).toEqual(['Gasthaus Zum Treibholz']);
  });

  it('archives and restores without touching links', async () => {
    const { merla, inn } = await setup();
    await updateEntry(inn.id, { body: toRichText(linkMarker(merla.id)) });
    await archiveEntry(merla.id);
    expect((await db.entries.get(merla.id))?.archived).toBe(1);
    expect((await backlinks(merla.id)).length).toBe(1);
    await restoreEntry(merla.id);
    expect((await db.entries.get(merla.id))?.archived).toBe(0);
  });

  it('turns links into plain text when an entry is deleted', async () => {
    const { merla, inn } = await setup();
    await updateEntry(inn.id, { body: toRichText(`Geführt von ${linkMarker(merla.id)}.`) });
    await deleteEntry(merla.id);
    const stored = (await db.entries.get(inn.id))!;
    expect(stored.body).toEqual({ text: 'Geführt von Merla Dorn.', links: [] });
    expect(stored.linkIds).toEqual([]);
    expect(await db.entries.get(merla.id)).toBeUndefined();
  });
});
