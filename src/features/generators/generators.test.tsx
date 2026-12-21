import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import { db } from '../../core/db/database';
import i18n from '../../core/i18n';
import { BUNDLED_PROFILES, getProfile } from '../../core/profiles/registry';
import { rollNpc } from '../../core/tables/generators';
import { profileTables, tableRef } from '../../core/tables/tables';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { libraryIdFor } from '../library/libraryRepo';
import { addScene, createSession, setCurrentScene, updateRecap } from '../sessions/sessionRepo';
import { buildCampaignFile, importCampaignFile, parseCampaignFile, serialize } from '../transfer/campaignFile';
import { buildLibraryFile, importLibraryFile } from '../transfer/libraryFile';
import { addReward, createItem, createPerson } from './generatorRepo';
import { copyTable, createTable, deleteTable, updateTable } from './tableRepo';

const row = (id: string, text: string) => ({ id, text });

async function lookupFor(campaignId: string, profileId = 'dnd-2024') {
  const own = (await db.campaigns.get(campaignId))?.tables ?? [];
  const shared = (await db.libraries.get(libraryIdFor(profileId)))?.tables ?? [];
  const all = [...own, ...shared, ...profileTables(getProfile(profileId), 'de')];
  return (id: string) => all.find((t) => t.id === id);
}

beforeAll(async () => {
  await i18n.changeLanguage('de');
});
beforeEach(async () => {
  await resetDatabase();
  useUi.getState().closeCampaign();
});

describe('own tables', () => {
  it('copies a table with the campaign tables it rolls on into the library', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'dnd-2024', role: 'gm' });
    const home = { kind: 'campaign', campaignId: campaign.id } as const;
    const gems = await createTable(home, 'Steine [alt]');
    expect(gems.name).toBe('Steine (alt)');
    const chest = await createTable(home, 'Truhe');
    await updateTable(home, chest.id, (t) => ({ ...t, rows: [row('1', `${tableRef(gems.id)} ${tableRef('profile:trinkets')}`)] }));

    const library = { kind: 'library', profileId: 'dnd-2024' } as const;
    const copy = await copyTable(library, chest.id, await lookupFor(campaign.id));
    const shared = (await db.libraries.get(libraryIdFor('dnd-2024')))!.tables!;
    const copiedGems = shared.find((t) => t.sourceId === gems.id)!;
    expect(shared).toHaveLength(2);
    expect(copy.rows[0]!.text).toBe(`${tableRef(copiedGems.id)} ${tableRef('profile:trinkets')}`);

    // A second copy uses the gems that are already there.
    await copyTable(library, chest.id, await lookupFor(campaign.id));
    expect((await db.libraries.get(libraryIdFor('dnd-2024')))!.tables).toHaveLength(3);
  });

  it('keeps the name as text when a table is deleted', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'dnd-2024', role: 'gm' });
    const home = { kind: 'campaign', campaignId: campaign.id } as const;
    const gems = await createTable(home, 'Steine');
    const chest = await createTable(home, 'Truhe');
    await updateTable(home, chest.id, (t) => ({ ...t, rows: [row('1', `Drei ${tableRef(gems.id)}`)] }));
    await deleteTable(campaign.id, 'dnd-2024', gems);
    const tables = (await db.campaigns.get(campaign.id))!.tables!;
    expect(tables.map((t) => t.rows[0]?.text)).toEqual(['Drei Steine']);
  });

  it('travels in the campaign file together with the library tables it needs', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'dnd-2024', role: 'gm' });
    const library = { kind: 'library', profileId: 'dnd-2024' } as const;
    const gems = await createTable(library, 'Steine');
    await createTable(library, 'Unbenutzt');
    const home = { kind: 'campaign', campaignId: campaign.id } as const;
    const chest = await createTable(home, 'Truhe');
    await updateTable(home, chest.id, (t) => ({ ...t, dice: 'W6', rows: [{ ...row('1', tableRef(gems.id)), from: 1, to: 6 }] }));
    const before = await buildCampaignFile(campaign.id);
    expect(before.libraryTables?.map((t) => t.name)).toEqual(['Steine']);

    await resetDatabase();
    const parsed = parseCampaignFile(serialize(before));
    if (!parsed.ok) throw new Error('not readable');
    await importCampaignFile(parsed.file);
    expect((await buildCampaignFile(campaign.id)).campaign.tables).toEqual(before.campaign.tables);
    expect((await db.libraries.get(libraryIdFor('dnd-2024')))!.tables).toEqual([gems]);
  });

  it('travels in the library file; the newer version wins', async () => {
    const library = { kind: 'library', profileId: 'pf2e' } as const;
    const table = await createTable(library, 'Alt');
    const file = await buildLibraryFile('pf2e');
    file.tables = [{ ...file.tables![0]!, name: 'Neu', updatedAt: '2999-01-01T00:00:00.000Z' }];
    expect(await importLibraryFile(file)).toMatchObject({ added: 0, updated: 1 });
    expect((await db.libraries.get(libraryIdFor('pf2e')))!.tables).toMatchObject([{ id: table.id, name: 'Neu' }]);
    expect(await importLibraryFile(file)).toMatchObject({ added: 0, updated: 0 });
  });
});

describe('results become entries', () => {
  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s: a person keeps every rolled field', async (id, profile) => {
    const campaign = await createCampaign({ name: 'K', profileId: id, role: 'gm' });
    const def = profile.generators!.npc!;
    const lookup = await lookupFor(campaign.id, id);
    const npc = rollNpc(def, undefined, { lookup, language: 'de' });
    const person = await createPerson(campaign.id, profile, npc, (key) => key, 'Ohne Namen');
    expect(person).toMatchObject({ type: 'person', name: npc.values.name, summary: npc.values.look });
    const stored = JSON.stringify(await db.entries.get(person.id));
    for (const text of Object.values(npc.values)) expect(stored).toContain(text);
  });

  it('puts rarity and price where the item template has them', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'dnd-2024', role: 'gm' });
    const item = await createItem(campaign.id, getProfile('dnd-2024'), 'Flammenzunge', { values: { rarity: 'Selten' } });
    expect(item).toMatchObject({ type: 'item', name: 'Flammenzunge', summary: '' });
    expect(item.blocks.details).toMatchObject({ items: expect.arrayContaining([{ key: 'rarity', value: 'Selten' }]) });
  });

  it('adds to the rewards without losing what is there', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'dnd-2024', role: 'gm' });
    const session = await createSession(campaign.id);
    await updateRecap(session.id, { rewards: '300 EP\n' });
    await addReward(session.id, '12 GM');
    expect((await db.sessions.get(session.id))!.recap.rewards).toBe('300 EP\n12 GM');
  });
});

describe('dialog', () => {
  it('rolls loot at the table and writes it into the rewards once', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'dnd-2024', role: 'gm' });
    const session = await createSession(campaign.id);
    await addScene(session.id, 'Höhle');
    const second = await addScene(session.id, 'Schatzkammer');
    await setCurrentScene(session.id, second.id);
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().setPhase('table');
    });
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Generatoren' }));
    const dialog = await screen.findByRole('dialog', { name: 'Generatoren & Tabellen' });
    await userEvent.selectOptions(within(dialog).getByRole('combobox'), 'Hort, Stufe 1–4');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Beute würfeln' }));
    await userEvent.click(within(dialog).getAllByRole('button', { name: /^Als Gegenstand anlegen/ })[0]!);
    expect(await within(dialog).findByRole('button', { name: /^Angelegt – / })).toBeInTheDocument();
    expect(await db.entries.where('type').equals('item').count()).toBe(1);

    await userEvent.click(within(dialog).getByRole('button', { name: 'In die Belohnung von Sitzung 1' }));
    expect(within(dialog).getByRole('button', { name: 'In Sitzung 1 eingetragen ✓' })).toBeDisabled();
    await waitFor(async () => expect((await db.sessions.get(session.id))!.recap.rewards).toMatch(/GM; /));
    expect(useUi.getState().rolls[0]).toMatchObject({ formula: 'Beute' });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Als Notiz in die Szene' }));
    expect(within(dialog).getByRole('button', { name: 'In der Szene notiert ✓' })).toBeDisabled();
    await waitFor(async () => expect((await db.sessions.get(session.id))!.liveNotes).toHaveLength(1));
    const stored = (await db.sessions.get(session.id))!;
    expect(stored.liveNotes[0]).toMatchObject({ sceneId: second.id, state: 'open' });
    expect(stored.liveNotes[0]!.text.text).toBe(`Beute: ${stored.recap.rewards}`);

    // Only at the table there is a current scene to write into.
    act(() => useUi.getState().setPhase('prepare'));
    expect(within(dialog).queryByRole('button', { name: /notiert|Als Notiz/ })).not.toBeInTheDocument();
  });

  it('makes, fills, rolls and copies an own table', async () => {
    const campaign = await createCampaign({ name: 'K', profileId: 'wilderfeast', role: 'gm' });
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().setGeneratorTab('tables');
    });
    render(<App notice={false} />);
    await userEvent.type(await screen.findByLabelText('Neue Tabelle'), 'Gerüchte{Enter}');
    await userEvent.type(await screen.findByLabelText('Neue Ergebnisse, eines pro Zeile'), 'Im Moor brennt Licht');
    await userEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(await screen.findByLabelText('Ergebnis 1')).toHaveValue('Im Moor brennt Licht');
    await userEvent.click(screen.getByRole('button', { name: 'Auf „Gerüchte“ würfeln' }));
    expect(useUi.getState().rolls[0]).toMatchObject({ formula: 'Gerüchte', resultText: 'Im Moor brennt Licht' });

    await userEvent.click(screen.getByRole('radio', { name: 'Nach Würfelbereich' }));
    expect(await screen.findByText('Ohne Ergebnis: 2–20')).toBeInTheDocument();
    const to = screen.getByLabelText('Ergebnis 1: bis');
    await userEvent.clear(to);
    await userEvent.type(to, '20{Enter}');
    await waitFor(() => expect(screen.queryByText(/^Ohne Ergebnis/)).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'In die Bibliothek kopieren' }));
    await waitFor(async () =>
      expect((await db.libraries.get(libraryIdFor('wilderfeast')))?.tables).toMatchObject([
        { name: 'Gerüchte', dice: 'W20', rows: [{ text: 'Im Moor brennt Licht', from: 1, to: 20 }] },
      ]),
    );
  });
});
