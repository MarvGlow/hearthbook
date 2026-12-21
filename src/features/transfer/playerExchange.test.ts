import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../core/db/database';
import { FILE_FORMAT_VERSION } from '../../core/db/format';
import { extractLinks, linkMarker, toRichText } from '../../core/links/richText';
import { getProfile } from '../../core/profiles/registry';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, fromRecord, updateEntry } from '../entries/entryRepo';
import { copyToLibrary, takeFromLibrary } from '../library/libraryRepo';
import { storeMediaInternally } from '../media/mediaRepo';
import { createSession } from '../sessions/sessionRepo';
import { serialize } from './campaignFile';
import {
  applyCharacterCard,
  buildCharacterCard,
  cardChanges,
  createFromCharacterCard,
  parseCharacterCard,
  suggestCharacter,
} from './characterCard';
import { buildPackage, readPackage } from './package';
import { buildPlayerPackageFile, importPlayerPackageAsNew, mergePlayerPackage, playerCampaignsFor } from './playerPackage';

const dnd = getProfile('dnd-2024');
const labels = { classLevel: 'Klasse & Stufe', image: 'Bild' };

async function gmCampaign() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const ilva = await createEntry(campaign.id, dnd, { type: 'player-character', name: 'Ilva' });
  await updateEntry(ilva.id, {
    pc: { playerName: 'Anna', classLevel: 'Waldläuferin 3' },
    blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 28, max: 28 }] } },
    gmNote: 'Ihr Bruder lebt.',
    image: { path: 'medien/sc/ilva.jpg', kind: 'image' },
  });
  const merla = await createEntry(campaign.id, dnd, { type: 'person', name: 'Merla Dorn' });
  const secret = await createEntry(campaign.id, dnd, { type: 'person', name: 'Der Schmuggler' });
  const map = await createEntry(campaign.id, dnd, { type: 'clue', name: 'Seekarte' });
  await updateEntry(merla.id, {
    summary: `Wirtin, kennt ${linkMarker(secret.id)}.`,
    body: toRichText(`Gibt ${linkMarker(map.id)} weiter.`),
    gmNote: `Arbeitet für ${linkMarker(secret.id)}.`,
    status: 'bei Brom',
    tags: ['hafen'],
    history: [{ sessionId: 'x', text: 'Hat gelogen.', at: '2026-01-01T00:00:00.000Z' }],
  });
  await createSession(campaign.id);
  await storeMediaInternally(campaign.id, 'medien/sc/ilva.jpg', 'image', new Blob(['ilva'], { type: 'image/jpeg' }));
  return { campaign, ilva, merla, secret, map };
}

describe('player package (X5)', () => {
  beforeEach(resetDatabase);

  it('holds only the chosen entries, without GM notes, history, status or sessions', async () => {
    const { campaign, ilva, merla, map } = await gmCampaign();
    const file = await buildPlayerPackageFile(campaign.id, [ilva.id, merla.id, map.id]);
    expect(file.campaign.role).toBe('player');
    expect(file.campaign.originId).toBe(campaign.id);
    expect(file.campaign.id).not.toBe(campaign.id);
    expect(file.sessions).toEqual([]);
    expect(file.campaign.openThreads).toEqual([]);
    expect(file.entries.map((e) => e.name).sort()).toEqual(['Ilva', 'Merla Dorn', 'Seekarte']);
    for (const e of file.entries) {
      expect(e.gmNote).toBe('');
      expect(e.history).toEqual([]);
      expect(e.status).toBeUndefined();
      expect([ilva.id, merla.id, map.id]).toContain(e.originId);
      expect([ilva.id, merla.id, map.id]).not.toContain(e.id);
    }
    const merlaOut = file.entries.find((e) => e.name === 'Merla Dorn');
    // The secret person was left out: its link becomes plain text; the chosen clue keeps a link with its new id.
    expect(merlaOut?.summary).toBe('Wirtin, kennt Der Schmuggler.');
    const mapOut = file.entries.find((e) => e.name === 'Seekarte');
    expect(merlaOut?.body.links).toEqual([mapOut?.id]);
    expect(merlaOut?.tags).toEqual(['hafen']);
    expect(file.media).toEqual([{ path: 'medien/sc/ilva.jpg', kind: 'image' }]);
    // Nothing of the secret leaks into the file.
    expect(serialize(file)).not.toContain('Arbeitet für');
    expect(serialize(file)).not.toContain('Ihr Bruder');
  });

  it('carries library references as plain entries', async () => {
    const { campaign } = await gmCampaign();
    const goblin = await createEntry(campaign.id, dnd, { type: 'creature', name: 'Schilfkobold' });
    const libraryEntry = await copyToLibrary(goblin.id, 'dnd-2024');
    const reference = await takeFromLibrary(campaign.id, libraryEntry.id, 'reference');
    const file = await buildPlayerPackageFile(campaign.id, [reference.id]);
    expect(file.entries).toHaveLength(1);
    expect(file.entries[0]).toMatchObject({ name: 'Schilfkobold', type: 'creature' });
    expect(file.entries[0]?.source).toBeUndefined();
    expect(file.libraryEntries).toEqual([]);
  });

  it('goes into a ZIP of kind "player" and imports as a new player campaign with its images', async () => {
    const { campaign, ilva, merla } = await gmCampaign();
    const file = await buildPlayerPackageFile(campaign.id, [ilva.id, merla.id]);
    const { zip, missing } = await buildPackage(file, campaign.id, async (b) => b, 'player');
    expect(missing).toEqual([]);
    const parsed = readPackage(zip);
    expect(parsed.ok && parsed.kind).toBe('player');
    if (!parsed.ok) return;

    const playerId = await importPlayerPackageAsNew(parsed);
    const player = await db.campaigns.get(playerId);
    expect(player).toMatchObject({ role: 'player', name: 'Die Nebelküste', originId: campaign.id });
    const entries = await db.entries.where('campaignId').equals(playerId).toArray();
    expect(entries.map((e) => e.name).sort()).toEqual(['Ilva', 'Merla Dorn']);
    expect(await db.media.get(`${playerId}:medien/sc/ilva.jpg`)).toBeDefined();
    // The game master's own entries are untouched on the same device.
    expect((await db.entries.get(merla.id))?.gmNote).toBe(
      `Arbeitet für ${linkMarker((await db.entries.where('name').equals('Der Schmuggler').first())!.id)}.`,
    );
    expect(await playerCampaignsFor(campaign.id)).toEqual([{ id: playerId, name: 'Die Nebelküste' }]);

    // Importing the same package again creates another campaign instead of overwriting the first.
    const again = await importPlayerPackageAsNew(parsed);
    expect(again).not.toBe(playerId);
  });

  it('adds a later package to the player campaign and keeps suspicions and the own character', async () => {
    const { campaign, ilva, merla, map } = await gmCampaign();
    const first = readPackage(
      (await buildPackage(await buildPlayerPackageFile(campaign.id, [ilva.id, merla.id]), campaign.id, async (b) => b, 'player'))
        .zip,
    );
    if (!first.ok) throw new Error('package');
    const playerId = await importPlayerPackageAsNew(first);
    const mine = (await db.entries.where('campaignId').equals(playerId).toArray()).map(fromRecord);
    const myIlva = mine.find((e) => e.name === 'Ilva')!;
    const myMerla = mine.find((e) => e.name === 'Merla Dorn')!;
    await db.campaigns.update(playerId, { characterId: myIlva.id });
    await updateEntry(myMerla.id, { gmNote: 'Ich traue ihr nicht.' });
    await updateEntry(myIlva.id, { blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 9, max: 28 }] } } });

    // The game master changes Merla and hands out the clue as well.
    await updateEntry(merla.id, { summary: 'Wirtin, neuerdings nervös.' });
    await updateEntry(ilva.id, { blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 28, max: 30 }] } } });
    const second = readPackage(
      (
        await buildPackage(
          await buildPlayerPackageFile(campaign.id, [ilva.id, merla.id, map.id]),
          campaign.id,
          async (b) => b,
          'player',
        )
      ).zip,
    );
    if (!second.ok) throw new Error('package');
    const result = await mergePlayerPackage(second, playerId);
    expect(result).toEqual({ added: 1, updated: 1 });

    const after = (await db.entries.where('campaignId').equals(playerId).toArray()).map(fromRecord);
    expect(after).toHaveLength(3);
    const merlaAfter = after.find((e) => e.id === myMerla.id)!;
    expect(merlaAfter.summary).toBe('Wirtin, neuerdings nervös.');
    expect(merlaAfter.gmNote).toBe('Ich traue ihr nicht.');
    // Merla's link to the clue now points at the player's new clue entry.
    const clue = after.find((e) => e.name === 'Seekarte')!;
    expect(extractLinks(merlaAfter.body.text)).toEqual([clue.id]);
    expect(after.find((e) => e.id === myIlva.id)?.blocks.hp).toEqual({
      kind: 'resources',
      items: [{ key: 'hp', current: 9, max: 28 }],
    });
  });
});

describe('character card (X6)', () => {
  beforeEach(resetDatabase);

  async function playerSide() {
    const { campaign, ilva, merla } = await gmCampaign();
    const parsed = readPackage(
      (await buildPackage(await buildPlayerPackageFile(campaign.id, [ilva.id, merla.id]), campaign.id, async (b) => b, 'player'))
        .zip,
    );
    if (!parsed.ok) throw new Error('package');
    const playerId = await importPlayerPackageAsNew(parsed);
    const myIlva = (await db.entries.where('campaignId').equals(playerId).toArray())
      .map(fromRecord)
      .find((e) => e.name === 'Ilva')!;
    return { campaign, ilva, playerId, myIlva };
  }

  it('exports the character with its origin and round-trips as a file', async () => {
    const { ilva, myIlva } = await playerSide();
    await updateEntry(myIlva.id, {
      pc: { classLevel: 'Waldläuferin 4' },
      blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 31, max: 36 }] } },
      gmNote: 'Meine Notiz',
    });
    const card = buildCharacterCard(fromRecord((await db.entries.get(myIlva.id))!), dnd!);
    expect(card.format).toBe('hearthbook.character');
    expect(card.formatVersion).toBe(FILE_FORMAT_VERSION);
    expect(card.profile.id).toBe('dnd-2024');
    expect(card.character).toMatchObject({ originId: ilva.id, name: 'Ilva', playerName: 'Anna', classLevel: 'Waldläuferin 4' });
    // The whole sheet (a playable character), but never the notes.
    expect(Object.keys(card.character.blocks).sort()).toEqual(
      dnd!.types.find((t) => t.type === 'player-character')!.blocks.map((b) => b.key).sort(),
    );
    expect(Object.keys(card.character.blocks)).toEqual(expect.arrayContaining(['inventory', 'goals', 'skills', 'spells']));
    expect(serialize(card)).not.toContain('Meine Notiz');

    const parsed = parseCharacterCard(serialize(card));
    expect(parsed.ok).toBe(true);
    expect(parseCharacterCard(serialize({ ...card, formatVersion: 3 })).ok).toBe(false);
    expect(parseCharacterCard(serialize({ ...card, profile: { id: 'unknown' } })).ok).toBe(false);
  });

  it('updates the GM character without losing GM note, history or texts', async () => {
    const { ilva, myIlva } = await playerSide();
    await updateEntry(ilva.id, {
      history: [{ sessionId: 's1', text: 'Fand die Karte.', at: '2026-01-01T00:00:00.000Z' }],
      summary: 'Fährtenleserin',
    });
    await updateEntry(myIlva.id, {
      pc: { classLevel: 'Waldläuferin 4' },
      blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 31, max: 36 }] } },
      summary: 'Vom Spieler geändert',
    });
    const card = buildCharacterCard(fromRecord((await db.entries.get(myIlva.id))!), dnd!);
    const gmIlva = fromRecord((await db.entries.get(ilva.id))!);
    expect(suggestCharacter(card, [gmIlva])?.id).toBe(ilva.id);
    const changes = cardChanges(card, gmIlva, dnd, labels);
    expect(changes.map((c) => c.key)).toEqual(['classLevel', 'block:hp']);

    await applyCharacterCard(
      ilva.id,
      card,
      changes.map((c) => c.key),
    );
    const after = fromRecord((await db.entries.get(ilva.id))!);
    expect(after.pc?.classLevel).toBe('Waldläuferin 4');
    expect(after.blocks.hp).toMatchObject({ kind: 'resources', items: expect.arrayContaining([{ key: 'hp', current: 31, max: 36 }]) });
    expect(after.gmNote).toBe('Ihr Bruder lebt.');
    expect(after.history).toHaveLength(1);
    expect(after.summary).toBe('Fährtenleserin');
    expect(after.pc?.playerName).toBe('Anna');
  });

  it('takes only the fields the game master keeps checked', async () => {
    const { ilva, myIlva } = await playerSide();
    await updateEntry(myIlva.id, {
      pc: { classLevel: 'Waldläuferin 4' },
      blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 31, max: 36 }] } },
    });
    const card = buildCharacterCard(fromRecord((await db.entries.get(myIlva.id))!), dnd!);
    await applyCharacterCard(ilva.id, card, ['classLevel']);
    const after = fromRecord((await db.entries.get(ilva.id))!);
    expect(after.pc?.classLevel).toBe('Waldläuferin 4');
    expect(after.blocks.hp).toEqual({ kind: 'resources', items: [{ key: 'hp', current: 28, max: 28 }] });
  });

  it('suggests by name when the card has no origin, and can add a new character', async () => {
    const gm = await createCampaign({ name: 'Runde', profileId: 'dnd-2024', role: 'gm' });
    const brom = await createEntry(gm.id, dnd, { type: 'player-character', name: 'Brom' });
    const player = await createCampaign({ name: 'Meine Runde', profileId: 'dnd-2024', role: 'player' });
    const own = await createEntry(player.id, dnd, { type: 'player-character', name: 'brom ' });
    await updateEntry(own.id, { pc: { playerName: 'Ben', classLevel: 'Kämpfer 2' } });
    const card = buildCharacterCard(fromRecord((await db.entries.get(own.id))!), dnd!);
    expect(card.character.originId).toBeUndefined();
    expect(suggestCharacter(card, [fromRecord((await db.entries.get(brom.id))!)])?.id).toBe(brom.id);
    expect(suggestCharacter({ ...card, character: { ...card.character, name: 'Niemand' } }, [brom])).toBeUndefined();

    const created = await createFromCharacterCard(gm.id, card, false);
    expect(created).toMatchObject({ type: 'player-character', pc: { playerName: 'Ben', classLevel: 'Kämpfer 2' } });
    expect((await db.entries.get(created.id))?.campaignId).toBe(gm.id);
  });
});
