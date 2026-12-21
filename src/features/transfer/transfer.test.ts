import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db/database';
import { FILE_FORMAT_VERSION } from '../../core/db/format';
import { linkMarker, toRichText } from '../../core/links/richText';
import { getProfile } from '../../core/profiles/registry';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, deleteEntry, updateEntry } from '../entries/entryRepo';
import { copyToLibrary, libraryIdFor, takeFromLibrary } from '../library/libraryRepo';
import { storeMediaInternally } from '../media/mediaRepo';
import {
  buildCampaignFile,
  importCampaignFile,
  parseCampaignFile,
  serialize,
} from './campaignFile';
import { buildLibraryFile, importLibraryFile, parseLibraryFile } from './libraryFile';
import { buildPackage, readPackage, importPackage } from './package';

const dnd = getProfile('dnd-2024');

async function sampleCampaign() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const merla = await createEntry(campaign.id, dnd, { type: 'person', name: 'Merla Dorn' });
  const inn = await createEntry(campaign.id, dnd, { type: 'place', name: 'Gasthaus Zum Treibholz' });
  await updateEntry(inn.id, {
    body: toRichText(`Geführt von ${linkMarker(merla.id)}.`),
    gmNote: 'Hintertür zum Steg.',
    tags: ['hafen'],
    image: { path: 'medien/orte/treibholz.jpg', kind: 'image' },
  });
  await updateEntry(merla.id, { gallery: [{ path: 'medien/orte/treibholz.jpg', kind: 'image' }] });
  const archived = await createEntry(campaign.id, dnd, { type: 'note', name: 'Alte Spur' });
  await db.entries.update(archived.id, { archived: 1 });
  return { campaign, merla, inn };
}

describe('campaign file', () => {
  beforeEach(resetDatabase);

  it('carries format, format version and profile id', async () => {
    const { campaign } = await sampleCampaign();
    const file = await buildCampaignFile(campaign.id);
    expect(file.format).toBe('hearthbook.campaign');
    expect(file.formatVersion).toBe(FILE_FORMAT_VERSION);
    expect(file.profile.id).toBe('dnd-2024');
    expect(file.campaign.entryIds).toHaveLength(3);
    expect(file.media).toEqual([{ path: 'medien/orte/treibholz.jpg', kind: 'image' }]);
    // Archived stays yes/no in the file.
    expect(file.entries.map((e) => e.archived).sort()).toEqual([false, false, true]);
  });

  it('round-trips export and import without losing anything', async () => {
    const { campaign, merla } = await sampleCampaign();
    const before = await buildCampaignFile(campaign.id);
    const text = serialize(before);
    await resetDatabase();

    const parsed = parseCampaignFile(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const id = await importCampaignFile(parsed.file, 'replace');
    expect(id).toBe(campaign.id);
    const after = await buildCampaignFile(id);
    expect(after.entries).toEqual(before.entries);
    expect(after.campaign).toEqual(before.campaign);
    expect((await db.entries.where('linkIds').equals(merla.id).count())).toBe(1);
  });

  it('imports as copy with new ids and working links', async () => {
    const { campaign, merla, inn } = await sampleCampaign();
    const file = await buildCampaignFile(campaign.id);
    const copyId = await importCampaignFile(file, 'copy');
    expect(copyId).not.toBe(campaign.id);
    const copies = await db.entries.where('campaignId').equals(copyId).toArray();
    expect(copies).toHaveLength(3);
    const copiedInn = copies.find((e) => e.name === inn.name)!;
    const copiedMerla = copies.find((e) => e.name === merla.name)!;
    expect(copiedMerla.id).not.toBe(merla.id);
    expect(copiedInn.body.links).toEqual([copiedMerla.id]);
    // The original is untouched.
    expect(await db.entries.where('campaignId').equals(campaign.id).count()).toBe(3);
  });

  it('explains files it cannot read', () => {
    expect(parseCampaignFile('kein json')).toEqual({ ok: false, problem: { code: 'invalidJson' } });
    expect(parseCampaignFile(JSON.stringify({ format: 'hearthbook.library', formatVersion: 1 }))).toMatchObject({
      ok: false,
      problem: { code: 'wrongFormat' },
    });
    expect(parseCampaignFile(JSON.stringify({ format: 'hearthbook.campaign', formatVersion: 99 }))).toMatchObject({
      ok: false,
      problem: { code: 'newerVersion', version: 99 },
    });
    expect(
      parseCampaignFile(JSON.stringify({ format: 'hearthbook.campaign', formatVersion: 1, profile: { id: 'gurps' } })),
    ).toEqual({ ok: false, problem: { code: 'missingProfile', profileId: 'gurps' } });
  });
});

describe('package', () => {
  beforeEach(resetDatabase);

  it('round-trips a campaign with its images', async () => {
    const { campaign } = await sampleCampaign();
    const image = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/jpeg' });
    await storeMediaInternally(campaign.id, 'medien/orte/treibholz.jpg', 'image', image);
    const file = await buildCampaignFile(campaign.id);
    const { zip, missing } = await buildPackage(file, campaign.id, async (b) => b);
    expect(missing).toEqual([]);
    await resetDatabase();

    const parsed = readPackage(zip);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const id = await importPackage(parsed, 'replace');
    const stored = await db.media.get(`${id}:medien/orte/treibholz.jpg`);
    expect(stored).toBeDefined();
    expect(new Uint8Array(await stored!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(await db.entries.where('campaignId').equals(id).count()).toBe(3);
  });

  it('lists missing images instead of failing', async () => {
    const { campaign } = await sampleCampaign();
    const file = await buildCampaignFile(campaign.id);
    const { missing } = await buildPackage(file, campaign.id, async (b) => b);
    expect(missing).toEqual(['medien/orte/treibholz.jpg']);
  });

  it('refuses something that is not a package', () => {
    expect(readPackage(new Uint8Array([1, 2, 3]))).toEqual({ ok: false, problem: { code: 'notAPackage' } });
  });
});

describe('library', () => {
  beforeEach(resetDatabase);

  it('copies entries into the library without campaign links or GM notes', async () => {
    const { inn } = await sampleCampaign();
    const record = await copyToLibrary(inn.id, 'dnd-2024');
    expect(record.campaignId).toBe(libraryIdFor('dnd-2024'));
    expect(record.body).toEqual({ text: 'Geführt von Merla Dorn.', links: [] });
    expect(record.gmNote).toBe('');
  });

  it('round-trips the library file', async () => {
    const { inn } = await sampleCampaign();
    await copyToLibrary(inn.id, 'dnd-2024');
    const file = await buildLibraryFile('dnd-2024');
    await resetDatabase();
    const parsed = parseLibraryFile(serialize(file));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(await importLibraryFile(parsed.file)).toMatchObject({ added: 1, updated: 0 });
    expect(await importLibraryFile(parsed.file)).toMatchObject({ added: 0, updated: 0 });
    expect((await buildLibraryFile('dnd-2024')).entries).toEqual(file.entries);
  });

  it('turns references into copies when the library entry is deleted', async () => {
    const { campaign, inn } = await sampleCampaign();
    const libraryEntry = await copyToLibrary(inn.id, 'dnd-2024');
    const ref = await takeFromLibrary(campaign.id, libraryEntry.id, 'reference');
    await deleteEntry(libraryEntry.id);
    const stored = (await db.entries.get(ref.id))!;
    expect(stored.source?.mode).toBe('copy');
    expect(stored.body.text).toBe('Geführt von Merla Dorn.');
  });

  it('carries referenced library entries in the campaign file', async () => {
    const { campaign, inn } = await sampleCampaign();
    const libraryEntry = await copyToLibrary(inn.id, 'dnd-2024');
    const ref = await takeFromLibrary(campaign.id, libraryEntry.id, 'reference');
    await updateEntry(ref.id, { gmNote: 'Nur in dieser Kampagne' });
    await updateEntry(ref.id, { name: 'Treibholz (Bibliothek)' });
    expect((await db.entries.get(libraryEntry.id))?.name).toBe('Treibholz (Bibliothek)');
    expect((await db.entries.get(ref.id))?.name).toBe('Treibholz (Bibliothek)');
    expect((await db.entries.get(libraryEntry.id))?.gmNote).toBe('');

    const file = await buildCampaignFile(campaign.id);
    expect(file.libraryEntries.map((e) => e.id)).toEqual([libraryEntry.id]);
    await resetDatabase();
    await importCampaignFile(file);
    expect((await db.entries.get(libraryEntry.id))?.campaignId).toBe(libraryIdFor('dnd-2024'));
  });
});
