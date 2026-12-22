import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import { db } from '../../core/db/database';
import i18n from '../../core/i18n';
import type { CampaignRole } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, deleteEntry, renameEntry, updateEntry } from '../entries/entryRepo';
import { createCharacter } from '../player/playerRepo';
import { addScene, createSession } from '../sessions/sessionRepo';
import { buildCampaignFile, importCampaignFile, parseCampaignFile, serialize } from '../transfer/campaignFile';
import { buildPackage, readPackage } from '../transfer/package';
import { buildPlayerPackageFile, importPlayerPackageAsNew, mergePlayerPackage } from '../transfer/playerPackage';
import { addRelation, addView, moveNode, placeEntry, updateRelation } from './boardRepo';

const dnd = getProfile('dnd-2024');

async function seed(role: CampaignRole = 'gm') {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role });
  const brom = await createEntry(campaign.id, dnd, { type: 'person', name: 'Brom' });
  const ilva = await createEntry(campaign.id, dnd, { type: 'person', name: 'Ilva' });
  const inn = await createEntry(campaign.id, dnd, { type: 'place', name: 'Zum Treibholz', summary: `Wirt: {{link:${brom.id}}}` });
  await placeEntry(campaign.id, brom.id, { x: 0, y: 0 });
  await placeEntry(campaign.id, ilva.id, { x: 400, y: 0 });
  await placeEntry(campaign.id, inn.id, { x: 0, y: 300 });
  return { campaign, brom, ilva, inn };
}

const boardOf = async (campaignId: string) => (await db.campaigns.get(campaignId))!.board!;
const frame = () => screen.findByRole('group', { name: /^Beziehungsnetz\./ });

async function open(role?: CampaignRole) {
  const seeded = await seed(role);
  useUi.getState().openCampaign(seeded.campaign.id);
  render(<App notice={false} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Netz' }));
  await frame();
  return seeded;
}

beforeAll(async () => {
  await i18n.changeLanguage('de');
});
beforeEach(async () => {
  await resetDatabase();
  useUi.getState().closeCampaign();
});

describe('storing the board', () => {
  it('keeps every change when several arrive at once', async () => {
    const { campaign, brom, ilva, inn } = await seed();
    await Promise.all([
      moveNode(campaign.id, brom.id, { x: 10.4, y: 20 }),
      moveNode(campaign.id, ilva.id, { x: 30, y: 40 }),
      addRelation(campaign.id, brom.id, inn.id),
      placeEntry(campaign.id, brom.id, { x: 999, y: 999 }),
    ]);
    const board = await boardOf(campaign.id);
    expect(board.nodes).toMatchObject([{ x: 10, y: 20 }, { x: 30, y: 40 }, { x: 0, y: 300 }]);
    expect(board.relations).toHaveLength(1);
  });

  it('loses the node and its relations with a deleted entry', async () => {
    const { campaign, brom, ilva } = await seed();
    await addRelation(campaign.id, brom.id, ilva.id);
    await deleteEntry(brom.id);
    const board = await boardOf(campaign.id);
    expect(board.nodes).toHaveLength(2);
    expect(board.relations).toEqual([]);
  });
});

describe('the board in files', () => {
  it('survives a round trip; a copy points to the copied entries', async () => {
    const { campaign, brom, ilva } = await seed();
    await addRelation(campaign.id, brom.id, ilva.id);
    await addView(campaign.id, 'Brom', { types: [], tags: [], linkedTo: brom.id });
    const parsed = parseCampaignFile(serialize(await buildCampaignFile(campaign.id)));
    if (!parsed.ok) throw new Error('not parsed');
    expect(parsed.file.campaign.board).toEqual(await boardOf(campaign.id));
    const copyId = await importCampaignFile(parsed.file, 'copy');
    const copy = await boardOf(copyId);
    expect(copy.relations[0]!.from).not.toBe(brom.id);
    expect(copy.views[0]!.filter.linkedTo).toBe(copy.relations[0]!.from);
    expect(await db.entries.get(copy.relations[0]!.from)).toMatchObject({ campaignId: copyId, name: 'Brom' });
  });

  it('hands players only chosen entries and only on request; a later package keeps their own relations', async () => {
    const { campaign, brom, ilva, inn } = await seed();
    const father = await addRelation(campaign.id, brom.id, ilva.id);
    await updateRelation(campaign.id, father, { label: 'Vater von' });
    const secret = await addRelation(campaign.id, brom.id, inn.id);
    await updateRelation(campaign.id, secret, { label: 'brennt nieder' });
    const pack = async (ids: string[]) => {
      const file = await buildPlayerPackageFile(campaign.id, ids, [], true);
      const parsed = readPackage((await buildPackage(file, campaign.id, async (b) => b, 'player')).zip);
      if (!parsed.ok) throw new Error('package');
      return { parsed, text: serialize(file) };
    };
    expect((await buildPlayerPackageFile(campaign.id, [brom.id])).campaign.board).toBeUndefined();
    const first = await pack([brom.id, ilva.id]);
    expect(first.text).not.toMatch(/brennt nieder|Treibholz/);
    const playerId = await importPlayerPackageAsNew(first.parsed);
    const before = await boardOf(playerId);
    expect(before.relations).toMatchObject([{ label: 'Vater von' }]);

    const [pBrom, pIlva] = before.nodes.map((n) => n.entryId) as [string, string];
    await updateRelation(playerId, await addRelation(playerId, pIlva, pBrom), { label: 'misstraut' });
    await moveNode(playerId, pBrom, { x: 5, y: 5 });
    await mergePlayerPackage((await pack([brom.id, ilva.id, inn.id])).parsed, playerId);
    const after = await boardOf(playerId);
    expect(after.nodes).toHaveLength(3);
    expect(after.nodes[0]).toEqual({ entryId: pBrom, x: 5, y: 5 });
    expect(after.relations.map((r) => r.label)).toEqual(['Vater von', 'misstraut', 'brennt nieder']);
    for (const r of after.relations) expect(await db.entries.get(r.to)).toMatchObject({ campaignId: playerId });
  });
});

describe('board view', () => {
  it('connects two entries, shows the relation in both and follows a new name', async () => {
    const { campaign, brom, ilva } = await open();
    await userEvent.click(screen.getByRole('button', { name: 'Verbinden' }));
    await userEvent.click(screen.getByRole('button', { name: /^Brom/ }));
    await userEvent.click(screen.getByRole('button', { name: /^Ilva/ }));
    await userEvent.type(await screen.findByLabelText('Beschriftung'), 'Vater von{Enter}');
    await waitFor(async () => expect((await boardOf(campaign.id)).relations).toMatchObject([{ from: brom.id, to: ilva.id, label: 'Vater von', directed: true }]));
    await renameEntry(brom.id, 'Brom Eisenhand');
    expect(await screen.findByRole('button', { name: 'Brom Eisenhand → Vater von → Ilva' })).toBeInTheDocument();

    for (const id of [brom.id, ilva.id]) {
      useUi.getState().setPrepareView('world');
      useUi.getState().openEntry(id);
      const relations = await screen.findByRole('list', { name: 'Beziehungsnetz' });
      expect(relations).toHaveTextContent('Brom Eisenhand → Vater von → Ilva');
    }
    // "Erwähnt in" leads back to the entry on the board.
    await userEvent.click(screen.getByRole('button', { name: 'Beziehungsnetz' }));
    expect(await screen.findByRole('region', { name: 'Eintrag im Netz' })).toHaveTextContent('@Ilva');
  });

  it('selects a relation without a label instead of drawing it twice', async () => {
    const { campaign } = await open();
    await userEvent.click(screen.getByRole('button', { name: 'Verbinden' }));
    for (let i = 0; i < 2; i++) {
      await userEvent.click(screen.getByRole('button', { name: /^Brom(?! →)/ }));
      await userEvent.click(screen.getByRole('button', { name: /^Ilva/ }));
      await screen.findByLabelText('Beschriftung');
    }
    expect((await boardOf(campaign.id)).relations).toHaveLength(1);
  });

  it('moves a node by dragging and by keyboard; the drag selects nothing', async () => {
    const { campaign, brom } = await open();
    const node = screen.getByRole('button', { name: /^Brom/ });
    fireEvent.pointerDown(node, { pointerId: 1, pointerType: 'pen', button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(node, { pointerId: 1, pointerType: 'pen', clientX: 110, clientY: 60 });
    fireEvent.pointerUp(node, { pointerId: 1, pointerType: 'pen', clientX: 110, clientY: 60 });
    fireEvent.click(node, { detail: 1 });
    await waitFor(async () => expect((await boardOf(campaign.id)).nodes[0]).toEqual({ entryId: brom.id, x: 100, y: 50 }));
    expect(screen.queryByRole('region', { name: 'Eintrag im Netz' })).not.toBeInTheDocument();
    fireEvent.keyDown(node, { key: 'ArrowLeft' });
    await waitFor(async () => expect((await boardOf(campaign.id)).nodes[0]).toMatchObject({ x: 80, y: 50 }));
  });

  it('is a zoom, not a move, when a second finger comes down', async () => {
    const { campaign } = await open();
    const node = screen.getByRole('button', { name: /^Brom/ });
    fireEvent.pointerDown(node, { pointerId: 1, pointerType: 'touch', button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(node, { pointerId: 1, pointerType: 'touch', clientX: 60, clientY: 60 });
    fireEvent.pointerDown(await frame(), { pointerId: 2, pointerType: 'touch', button: 0, clientX: 200, clientY: 200 });
    fireEvent.pointerUp(node, { pointerId: 2, pointerType: 'touch' });
    fireEvent.pointerUp(node, { pointerId: 1, pointerType: 'touch' });
    expect((await boardOf(campaign.id)).nodes[0]).toMatchObject({ x: 0, y: 0 });
  });

  it('adds entries from the list, also with a new name', async () => {
    const { campaign } = await open();
    await userEvent.type(screen.getByRole('searchbox', { name: /Eintrag suchen oder/ }), 'Der Sturm');
    await userEvent.click(screen.getByRole('button', { name: 'Neu anlegen: „Der Sturm“' }));
    expect(await screen.findByRole('button', { name: /^Der Sturm/ })).toBeInTheDocument();
    const { nodes } = await boardOf(campaign.id);
    expect(await db.entries.get(nodes.at(-1)!.entryId)).toMatchObject({ type: 'note', name: 'Der Sturm' });
  });

  it('filters, saves the filter as a view and switches with one click', async () => {
    const { campaign } = await open();
    await userEvent.click(screen.getByRole('button', { name: /^Filter/ }));
    await userEvent.click(within(screen.getByRole('group', { name: 'Typ' })).getByRole('button', { name: 'Ort' }));
    expect(screen.queryByRole('button', { name: /^Brom/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Als Ansicht speichern …' }));
    await userEvent.type(screen.getByLabelText('Name der Ansicht'), 'Orte{Enter}');
    await waitFor(async () => expect((await boardOf(campaign.id)).views).toMatchObject([{ name: 'Orte', filter: { types: ['place'] } }]));
    await userEvent.click(screen.getByRole('button', { name: 'Alles' }));
    expect(screen.getByRole('button', { name: /^Brom/ })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Orte' }));
    expect(screen.queryByRole('button', { name: /^Brom/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Zum Treibholz/ })).toBeInTheDocument();
  });

  it('shows and hides "@" links', async () => {
    await open();
    expect(document.querySelectorAll('.board-lines__link')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: '@-Verknüpfungen' }));
    expect(document.querySelectorAll('.board-lines__link')).toHaveLength(1);
  });

  it('can only be looked at at the table', async () => {
    const { campaign, brom, ilva } = await seed();
    await updateRelation(campaign.id, await addRelation(campaign.id, brom.id, ilva.id), { label: 'Vater von' });
    await addScene((await createSession(campaign.id)).id, 'Ankunft');
    const before = await boardOf(campaign.id);
    useUi.getState().openCampaign(campaign.id);
    useUi.getState().setPhase('table');
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Beziehungsnetz' }));
    await frame();
    expect(screen.queryByRole('button', { name: 'Verbinden' })).not.toBeInTheDocument();
    expect(screen.getByText('Vater von').tagName).toBe('SPAN');
    const node = screen.getByRole('button', { name: /^Brom/ });
    fireEvent.pointerDown(node, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(node, { pointerId: 1, clientX: 110, clientY: 60 });
    fireEvent.pointerUp(node, { pointerId: 1, clientX: 110, clientY: 60 });
    fireEvent.keyDown(node, { key: 'ArrowLeft' });
    await userEvent.click(node);
    expect(await screen.findByRole('region', { name: 'Brom' })).toBeInTheDocument();
    expect(await boardOf(campaign.id)).toEqual(before);
  });

  it('is part of the player mode, and the relation shows in the entry', async () => {
    const { campaign, brom, ilva } = await seed('player');
    await createCharacter(campaign.id, dnd, 'Runa');
    await updateRelation(campaign.id, await addRelation(campaign.id, brom.id, ilva.id), { label: 'versteckt etwas vor' });
    await updateEntry(brom.id, { gmNote: 'Verdächtig' });
    useUi.getState().openCampaign(campaign.id);
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Netz' }));
    await userEvent.click(await screen.findByRole('button', { name: /^Brom · |^Brom(?! →)/ }));
    await userEvent.click(await screen.findByRole('button', { name: '„Brom“ öffnen' }));
    expect(await screen.findByRole('list', { name: 'Beziehungsnetz' })).toHaveTextContent('Brom → versteckt etwas vor → Ilva');
    await userEvent.click(screen.getByRole('button', { name: '← Zurück' }));
    expect(await screen.findByRole('region', { name: 'Eintrag im Netz' })).toHaveTextContent('@Brom');
  });

  it('offers the entries next to an empty board in player mode', async () => {
    const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'player' });
    const runa = await createCharacter(campaign.id, dnd, 'Runa');
    useUi.getState().openCampaign(campaign.id);
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Netz' }));
    const workspace = (await frame()).closest<HTMLElement>('.board')!;
    await userEvent.click(within(workspace).getByRole('button', { name: '„Runa“ aufs Netz setzen' }));
    await userEvent.type(within(workspace).getByRole('searchbox', { name: /Eintrag suchen oder/ }), 'Der Fremde{Enter}');
    await waitFor(async () => expect((await boardOf(campaign.id)).nodes).toHaveLength(2));
    expect((await boardOf(campaign.id)).nodes[0]!.entryId).toBe(runa);

    await userEvent.click(within(workspace).getByRole('button', { name: 'Liste schließen' }));
    expect(screen.queryByRole('searchbox', { name: /Eintrag suchen oder/ })).not.toBeInTheDocument();
    await userEvent.click(within(workspace).getByRole('button', { name: '+ Eintrag' }));
    expect(within(workspace).getByRole('searchbox', { name: /Eintrag suchen oder/ })).toBeInTheDocument();
    // Connecting needs the room.
    await userEvent.click(within(workspace).getByRole('button', { name: 'Verbinden' }));
    expect(screen.queryByRole('searchbox', { name: /Eintrag suchen oder/ })).not.toBeInTheDocument();
  });
});
