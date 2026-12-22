import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import '../../core/i18n';
import { App } from '../../App';
import { db } from '../../core/db/database';
import { addStroke, buildMap } from '../../core/maps/maps';
import type { CampaignMap } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, deleteEntry } from '../entries/entryRepo';
import { storeMediaInternally } from '../media/mediaRepo';
import { addScene, createSession, mutateSession } from '../sessions/sessionRepo';
import { buildCampaignFile, importCampaignFile, parseCampaignFile, serialize } from '../transfer/campaignFile';
import { buildPackage, importPackage, readPackage } from '../transfer/package';
import { buildPlayerPackageFile, importPlayerPackageAsNew, mergePlayerPackage } from '../transfer/playerPackage';
import { playerMapPath } from './mapImages';
import { addMap, deleteLayer, deleteMap, moveLayer, updateMap } from './mapRepo';

const dnd = getProfile('dnd-2024');
const path = 'medien/karten/hafen.png';

async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const inn = await createEntry(campaign.id, dnd, { type: 'place', name: 'Zum Treibholz' });
  const smuggler = await createEntry(campaign.id, dnd, { type: 'person', name: 'Rauk' });
  await storeMediaInternally(campaign.id, path, 'map', new Blob(['gm picture'], { type: 'image/png' }));
  const map: CampaignMap = buildMap(
    { name: 'Hafen', image: { path, kind: 'map', width: 2000, height: 1000 }, width: 2000, height: 1000 },
    { base: 'Karte', gm: 'Meister' },
  );
  map.pins = [
    { id: 'p1', x: 0.25, y: 0.5, layerId: map.layers[0]!.id, entryId: inn.id },
    { id: 'p2', x: 0.7, y: 0.5, layerId: map.layers[1]!.id, entryId: smuggler.id },
  ];
  await addMap(campaign.id, map);
  return { campaign, inn, smuggler, map };
}

const storedMap = async (campaignId: string) => (await db.campaigns.get(campaignId))!.maps![0]!;

beforeEach(async () => {
  // Vitest cannot make object URLs for the Node blobs used in tests (src/test/setup.ts).
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  await resetDatabase();
  useUi.getState().closeCampaign();
});

describe('storing maps', () => {
  it('keeps every change when several arrive at once', async () => {
    const { campaign, map } = await seed();
    await Promise.all(
      [0.1, 0.2, 0.3].map((x) =>
        updateMap(campaign.id, map.id, (m) => ({ ...m, fog: addStroke(m.fog, { kind: 'rect', cover: true, x, y: 0, w: 0.05, h: 0.05 }) })),
      ),
    );
    expect((await storedMap(campaign.id)).fog?.strokes).toHaveLength(3);
  });

  it('moves and deletes layers, pins go with their layer', async () => {
    const { campaign, map } = await seed();
    await moveLayer(campaign.id, map.id, map.layers[0]!.id, 1);
    expect((await storedMap(campaign.id)).layers.map((l) => l.name)).toEqual(['Meister', 'Karte']);
    await deleteLayer(campaign.id, map.id, map.layers[1]!.id);
    const after = await storedMap(campaign.id);
    expect(after.layers).toHaveLength(1);
    expect(after.pins.map((p) => p.id)).toEqual(['p1']);
  });

  it('takes a deleted map off its scenes and keeps the name of a deleted entry', async () => {
    const { campaign, map, inn } = await seed();
    const session = await createSession(campaign.id);
    await addScene(session.id, 'Ankunft');
    await mutateSession(session.id, (s) => {
      s.scenes[0]!.mapIds = [map.id];
    });
    await deleteEntry(inn.id);
    expect((await storedMap(campaign.id)).pins[0]).toMatchObject({ label: 'Zum Treibholz' });
    await deleteMap(campaign.id, map.id);
    expect((await db.sessions.get(session.id))!.scenes[0]!.mapIds).toEqual([]);
    expect((await db.campaigns.get(campaign.id))!.maps).toEqual([]);
  });
});

describe('maps in files', () => {
  it('survives a round trip in the campaign file; a copy points to the copied entries', async () => {
    const { campaign, map } = await seed();
    const parsed = parseCampaignFile(serialize(await buildCampaignFile(campaign.id)));
    if (!parsed.ok) throw new Error('not parsed');
    expect(parsed.file.campaign.maps).toEqual((await db.campaigns.get(campaign.id))!.maps);
    const copyId = await importCampaignFile(parsed.file, 'copy');
    const copy = await storedMap(copyId);
    const inn = await db.entries.get(copy.pins[0]!.entryId!);
    expect(inn).toMatchObject({ campaignId: copyId, name: 'Zum Treibholz' });
    expect(copy.pins[0]!.entryId).not.toBe(map.pins[0]!.entryId);
  });

  it('comes with its picture in the package', async () => {
    const { campaign } = await seed();
    const sizes: number[] = [];
    const { zip, missing } = await buildPackage(await buildCampaignFile(campaign.id), campaign.id, async (blob, max) => {
      sizes.push(max);
      return blob;
    });
    expect(missing).toEqual([]);
    expect(sizes).toEqual([2048]);
    const parsed = readPackage(zip);
    if (!parsed.ok) throw new Error('package');
    const id = await importPackage(parsed, 'copy');
    expect(await db.media.get(`${id}:${path}`)).toMatchObject({ kind: 'map' });
  });

  it('hands players only the flat picture and what is on their layers', async () => {
    const { campaign, inn, map } = await seed();
    const pictures = new Map([[playerMapPath(map.id), new Blob(['flat'], { type: 'image/jpeg' })]]);
    const pack = async (entries: string[]) => {
      const file = await buildPlayerPackageFile(campaign.id, entries, [map.id]);
      const { zip, missing } = await buildPackage(file, campaign.id, async (b) => b, 'player', pictures);
      expect(missing).toEqual([]);
      const parsed = readPackage(zip);
      if (!parsed.ok) throw new Error('package');
      return { parsed, text: serialize(file) };
    };
    const first = await pack([]);
    expect(first.text).not.toContain('Rauk');
    expect(first.text).not.toContain(path);
    expect(first.text).not.toContain('Meister');
    const playerId = await importPlayerPackageAsNew(first.parsed);
    expect((await storedMap(playerId)).pins).toMatchObject([{ label: 'Zum Treibholz' }]);
    expect(await db.media.get(`${playerId}:${playerMapPath(map.id)}`)).toBeDefined();

    // A later package replaces the map and links the pin to the entry that now came along.
    const second = await pack([inn.id]);
    expect(await mergePlayerPackage(second.parsed, playerId)).toEqual({ added: 1, updated: 1 });
    const player = await db.campaigns.get(playerId);
    expect(player!.maps).toHaveLength(1);
    expect(await db.entries.get(player!.maps![0]!.pins[0]!.entryId!)).toMatchObject({ campaignId: playerId, name: 'Zum Treibholz' });
  });
});

describe('map view', () => {
  async function open() {
    const seeded = await seed();
    useUi.getState().openCampaign(seeded.campaign.id);
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Karten' }));
    await screen.findByRole('group', { name: /^Karte Hafen/ });
    return seeded;
  }

  it('opens the entry of a pin in the preview and hides pins with their layer', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Zum Treibholz' }));
    expect(within(screen.getByRole('complementary', { name: 'Vorschau' })).getByText('Zum Treibholz')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: '„Meister“ anzeigen' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Rauk' })).not.toBeInTheDocument());
  });

  it("shows the players' version without the game master's pins", async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Rauk' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Spielerfassung' }));
    expect(screen.queryByRole('button', { name: 'Rauk' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zum Treibholz' })).toBeInTheDocument();
  });

  it('covers everything, uncovers with a stroke and takes it back', async () => {
    const { campaign } = await open();
    await userEvent.click(screen.getByRole('button', { name: 'Nebel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Alles zudecken' }));
    await waitFor(async () => expect((await storedMap(campaign.id)).fog).toEqual({ covered: true, strokes: [] }));
    const frame = screen.getByRole('group', { name: /^Karte Hafen/ });
    fireEvent.pointerDown(frame, { pointerId: 1, pointerType: 'pen', button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(frame, { pointerId: 1, pointerType: 'pen', clientX: 400, clientY: 300 });
    fireEvent.pointerUp(frame, { pointerId: 1, pointerType: 'pen', clientX: 400, clientY: 300 });
    await waitFor(async () => expect((await storedMap(campaign.id)).fog?.strokes).toMatchObject([{ kind: 'brush', cover: false }]));
    await userEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await waitFor(async () => expect((await storedMap(campaign.id)).fog?.strokes).toEqual([]));
  });

  it('is a zoom, not a stroke, when a second finger comes down', async () => {
    const { campaign } = await open();
    await userEvent.click(screen.getByRole('button', { name: 'Nebel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Zudecken' }));
    const frame = screen.getByRole('group', { name: /^Karte Hafen/ });
    fireEvent.pointerDown(frame, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerDown(frame, { pointerId: 2, pointerType: 'touch', button: 0, clientX: 200, clientY: 200 });
    fireEvent.pointerMove(frame, { pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 300 });
    fireEvent.pointerUp(frame, { pointerId: 2, pointerType: 'touch' });
    fireEvent.pointerUp(frame, { pointerId: 1, pointerType: 'touch' });
    expect((await storedMap(campaign.id)).fog).toBeUndefined();
  });

  it('lists the map under "Erwähnt in"', async () => {
    const { inn } = await open();
    useUi.getState().setPrepareView('world');
    useUi.getState().openEntry(inn.id);
    await userEvent.click(await screen.findByRole('button', { name: 'Karte: Hafen' }));
    expect(await screen.findByRole('group', { name: /^Karte Hafen/ })).toBeInTheDocument();
  });

  it('opens a map of the scene at the table with one click', async () => {
    const { campaign, map } = await seed();
    const session = await createSession(campaign.id);
    await addScene(session.id, 'Ankunft');
    await mutateSession(session.id, (s) => {
      s.scenes[0]!.mapIds = [map.id];
    });
    useUi.getState().openCampaign(campaign.id);
    useUi.getState().setPhase('table');
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hafen' }));
    expect(await screen.findByRole('group', { name: /^Karte Hafen/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pins' })).not.toBeInTheDocument();
  });
});
