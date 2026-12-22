import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import { db } from '../../core/db/database';
import i18n from '../../core/i18n';
import { getProfile } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, updateEntry } from '../entries/entryRepo';
import { addScene, createSession, pinEntry, setScenePlan } from '../sessions/sessionRepo';

const dnd = getProfile('dnd-2024');

async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const ilva = await createEntry(campaign.id, dnd, { type: 'player-character', name: 'Ilva' });
  await updateEntry(ilva.id, {
    pc: { playerName: 'Anna', classLevel: 'Waldläuferin 3' },
    blocks: { hp: { kind: 'resources', items: [{ key: 'hp', current: 24, max: 24 }] } },
  });
  const brom = await createEntry(campaign.id, dnd, { type: 'player-character', name: 'Brom' });
  await updateEntry(brom.id, { pc: { classLevel: 'Kämpfer 3' } });
  const kobold = await createEntry(campaign.id, dnd, { type: 'creature', name: 'Schilfkobold', summary: 'Klein, flink, vergiftet gern.' });
  await updateEntry(kobold.id, {
    blocks: {
      defense: { kind: 'values', items: [{ key: 'cr', value: '1/4' }] },
      hp: { kind: 'resources', items: [{ key: 'hp', current: 7, max: 7 }] },
    },
  });
  const schlinger = await createEntry(campaign.id, dnd, { type: 'creature', name: 'Moorschlinger' });
  await updateEntry(schlinger.id, { blocks: { defense: { kind: 'values', items: [{ key: 'cr', value: '3' }] } } });
  const session = await createSession(campaign.id);
  const scene = await addScene(session.id, 'Im Schilf');
  await setScenePlan(session.id, scene.id, 'Das Wasser ist schwieriges Gelände.');
  await pinEntry(session.id, scene.id, kobold.id);
  await pinEntry(session.id, scene.id, schlinger.id);
  return { campaign, session, scene, kobold, schlinger, ilva };
}

describe('combat at the table (stage 3)', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });
  beforeEach(async () => {
    await resetDatabase();
    useUi.getState().closeCampaign();
  });

  async function openTable() {
    const data = await seed();
    act(() => {
      useUi.getState().openCampaign(data.campaign.id);
      useUi.getState().setPhase('table');
    });
    render(<App notice={false} />);
    await screen.findByRole('heading', { level: 2, name: 'Im Schilf' });
    return data;
  }

  it('runs a whole combat: party, A/B, initiative, turns, damage, conditions, summary', async () => {
    const { session, kobold } = await openTable();
    const entryBefore = await db.entries.get(kobold.id);

    // T6, K1: start takes in every player character.
    await userEvent.click(screen.getByRole('button', { name: 'Kampf starten' }));
    const tracker = await screen.findByRole('region', { name: 'Kampf · Runde 1' });
    expect(within(tracker).getByRole('button', { name: 'Ilva auswählen' })).toBeInTheDocument();
    expect(within(tracker).getByRole('button', { name: 'Brom auswählen' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Gruppe · aus den Spielercharakteren' })).not.toBeInTheDocument();

    // Two of the same creature become A and B.
    const add = within(tracker).getByRole('region', { name: 'Gegner hinzufügen' });
    await userEvent.click(within(add).getByRole('button', { name: 'Schilfkobold hinzufügen' }));
    await within(tracker).findByRole('button', { name: 'Schilfkobold auswählen' });
    await userEvent.click(within(add).getByRole('button', { name: 'Schilfkobold hinzufügen' }));
    await within(tracker).findByRole('button', { name: 'Schilfkobold B auswählen' });
    expect(within(tracker).getByRole('button', { name: 'Schilfkobold A auswählen' })).toBeInTheDocument();

    // K2: enter initiative once and sort.
    const initiative = async (name: string, value: string) => {
      const field = within(tracker).getByRole('spinbutton', { name: `Initiative von ${name}` });
      await userEvent.clear(field);
      await userEvent.type(field, `${value}{Enter}`);
    };
    await initiative('Ilva', '12');
    await initiative('Brom', '8');
    await initiative('Schilfkobold A', '15');
    await initiative('Schilfkobold B', '3');
    await userEvent.click(within(tracker).getByRole('button', { name: 'Nach Initiative sortieren' }));
    await waitFor(async () =>
      expect((await db.sessions.get(session.id))?.combat?.combatants.map((c) => c.name)).toEqual([
        'Schilfkobold A',
        'Ilva',
        'Brom',
        'Schilfkobold B',
      ]),
    );

    // K5: next turn, rounds.
    await userEvent.click(within(tracker).getByRole('button', { name: 'Nächster Zug' }));
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat?.activeIndex).toBe(1));
    // The view follows the database a moment later.
    await waitFor(() =>
      expect(within(tracker).getByRole('button', { name: 'Ilva auswählen' }).closest('li')).toHaveAttribute('aria-current', 'step'),
    );

    // K4: damage in two clicks: tap the row (focuses the amount), type, tap "Schaden".
    await userEvent.click(within(tracker).getByRole('button', { name: 'Schilfkobold A auswählen' }));
    const amount = screen.getByRole('spinbutton', { name: 'Betrag für Schilfkobold A' });
    expect(amount).toHaveFocus();
    await userEvent.keyboard('7');
    await userEvent.click(screen.getByRole('button', { name: '− Schaden' }));
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat?.combatants[0]?.resources[0]?.current).toBe(0));
    expect(await within(tracker).findByText(/besiegt/, { selector: '.combatant__tags' })).toBeInTheDocument();

    // K3: the selection shows the entry in detail level "compact" in the middle.
    expect(screen.getByRole('region', { name: 'Schilfkobold A' })).toBeInTheDocument();

    // K4: condition with levels in two clicks (open the tiles, choose).
    await userEvent.click(within(tracker).getByRole('button', { name: 'Ilva auswählen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Zustände für Ilva wählen' }));
    await userEvent.click(screen.getByRole('button', { name: 'Erschöpfung' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Erschöpfung eine Stufe höher' }));
    await waitFor(async () =>
      expect((await db.sessions.get(session.id))?.combat?.combatants[1]?.conditions).toEqual([{ key: 'exhaustion', level: 2 }]),
    );

    // Defeated creatures are skipped; after the last one a new round begins.
    await userEvent.click(within(tracker).getByRole('button', { name: 'Nächster Zug' }));
    await userEvent.click(within(tracker).getByRole('button', { name: 'Nächster Zug' }));
    await userEvent.click(within(tracker).getByRole('button', { name: 'Nächster Zug' }));
    expect(await screen.findByRole('region', { name: 'Kampf · Runde 2' })).toBeInTheDocument();
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat?.activeIndex).toBe(1));

    // K7: end puts the summary with the log into the session.
    await userEvent.click(screen.getByRole('button', { name: 'Kampf beenden' }));
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combats).toHaveLength(1));
    const stored = (await db.sessions.get(session.id))!;
    expect(stored.combat).toBeUndefined();
    expect(stored.combats[0]?.summary).toBe('Kampf in „Im Schilf“ · 2 Runden · 1 von 2 Gegnern besiegt');
    expect(stored.combats[0]?.log.map((l) => l.text)).toContain('7 Schaden (TP 7 → 0)');
    expect(await screen.findByRole('button', { name: 'Kampf starten' })).toBeInTheDocument();

    // K8: running values never went back into the entry.
    expect(await db.entries.get(kobold.id)).toEqual(entryBefore);
  });

  it('a second tap on the selected combatant hides its details', async () => {
    await openTable();
    await userEvent.click(screen.getByRole('button', { name: 'Kampf starten' }));
    const tracker = await screen.findByRole('region', { name: 'Kampf · Runde 1' });
    await userEvent.click(within(tracker).getByRole('button', { name: 'Ilva auswählen' }));
    expect(screen.getByRole('spinbutton', { name: 'Betrag für Ilva' })).toBeInTheDocument();
    await userEvent.click(within(tracker).getByRole('button', { name: 'Ilva auswählen' }));
    expect(screen.queryByRole('spinbutton', { name: 'Betrag für Ilva' })).not.toBeInTheDocument();
    await userEvent.click(within(tracker).getByRole('button', { name: 'Ilva auswählen' }));
    expect(screen.getByRole('spinbutton', { name: 'Betrag für Ilva' })).toBeInTheDocument();
  });

  it('takes back ending a combat and removing a combatant', async () => {
    const { session } = await openTable();
    await userEvent.click(screen.getByRole('button', { name: 'Kampf starten' }));
    const tracker = await screen.findByRole('region', { name: 'Kampf · Runde 1' });
    await userEvent.click(within(tracker).getByRole('button', { name: 'Ilva auswählen' }));
    await userEvent.keyboard('5{Enter}');
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat?.combatants[1]?.resources[0]?.current).toBe(19));
    const before = (await db.sessions.get(session.id))?.combat;

    await userEvent.click(screen.getByRole('button', { name: 'Aus dem Kampf nehmen' }));
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat?.combatants).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat).toEqual(before));

    await userEvent.click(screen.getByRole('button', { name: 'Kampf beenden' }));
    await screen.findByText(/^Kampf beendet/);
    await userEvent.click(screen.getByRole('button', { name: 'Rückgängig' }));
    await waitFor(async () => expect((await db.sessions.get(session.id))?.combat).toEqual(before));
    expect((await db.sessions.get(session.id))?.combats).toEqual([]);
  });

  it('shows the armor class in the row and offers a player character only once', async () => {
    const { ilva } = await openTable();
    await updateEntry(ilva.id, { blocks: { defense: { kind: 'values', items: [{ key: 'ac', value: 15 }] } } });
    await userEvent.click(screen.getByRole('button', { name: 'Kampf starten' }));
    const tracker = await screen.findByRole('region', { name: 'Kampf · Runde 1' });
    expect(await within(tracker).findByText('RK 15')).toBeInTheDocument();
    const search = within(tracker).getByRole('combobox', { name: 'Kämpfer suchen' });
    await userEvent.type(search, 'l');
    const options = within(tracker).getAllByRole('option').map((o) => o.textContent);
    expect(options.some((o) => o?.includes('Schilfkobold'))).toBe(true);
    expect(options.some((o) => o?.includes('Ilva'))).toBe(false);
  });

  it('shows the combat summary with a log that opens in the recap', async () => {
    await openTable();
    await userEvent.click(screen.getByRole('button', { name: 'Kampf starten' }));
    const tracker = await screen.findByRole('region', { name: 'Kampf · Runde 1' });
    await userEvent.click(within(tracker).getByRole('button', { name: 'Nächster Zug' }));
    await userEvent.click(screen.getByRole('button', { name: 'Kampf beenden' }));
    await screen.findByRole('button', { name: 'Kampf starten' });
    act(() => useUi.getState().setPhase('recap'));
    const summary = await screen.findByText('Kampf in „Im Schilf“ · 1 Runde · 0 von 0 Gegnern besiegt');
    expect(summary.closest('details')).toBeInTheDocument();
  });

  it('highlights glossary terms with a quick info and a search link', async () => {
    await openTable();
    await userEvent.click(screen.getByRole('button', { name: 'Kurzinfo zu schwieriges Gelände' }));
    const pop = await screen.findByRole('dialog', { name: 'Schwieriges Gelände' });
    expect(within(pop).getByText('Jeder Meter Bewegung kostet einen Meter zusätzlich.')).toBeInTheDocument();
    expect(within(pop).getByRole('link', { name: /Im Regelwerk suchen/ })).toHaveAttribute(
      'href',
      'https://www.dndbeyond.com/search?q=Difficult%20Terrain',
    );
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Schwieriges Gelände' })).not.toBeInTheDocument();
  });

  it('rolls with advantage from the profile', async () => {
    await openTable();
    await userEvent.click(screen.getByRole('button', { name: 'Vorteil' }));
    expect(screen.getByRole('button', { name: 'Vorteil' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'W20' }));
    expect(await screen.findByText(/mit Vorteil/, {}, { timeout: 2000 })).toBeInTheDocument();
    // Advantage counts for one roll only.
    expect(screen.getByRole('button', { name: 'Vorteil' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('rates the encounter of the scene while planning (R4)', async () => {
    const { campaign } = await seed();
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().setPrepareView('session');
    });
    render(<App notice={false} />);
    const panel = await screen.findByRole('region', { name: 'Begegnung · Im Schilf' });
    // 2 characters of level 3: 300 / 450 / 800; 1 × CR 1/4 + 1 × CR 3 = 750.
    expect(within(panel).getByText('750 EP')).toBeInTheDocument();
    expect(within(panel).getByText('Hoch: liegt zwischen Mittel und Hoch.')).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: 'Anzahl Schilfkobold erhöhen' }));
    expect(await within(panel).findByText('800 EP')).toBeInTheDocument();
    expect(within(panel).getByText('Budget in EP: Niedrig 300 · Mittel 450 · Hoch 800')).toBeInTheDocument();
  });

  it('offers only entries with a stat block as foes', async () => {
    const { campaign, session, scene } = await seed();
    const place = await createEntry(campaign.id, dnd, { type: 'place', name: 'Schilfinsel' });
    await pinEntry(session.id, scene.id, place.id);
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().setPhase('table');
    });
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kampf starten' }));
    const add = await screen.findByRole('region', { name: 'Gegner hinzufügen' });
    expect(within(add).getByRole('button', { name: /Schilfkobold/ })).toBeInTheDocument();
    expect(within(add).queryByRole('button', { name: /Schilfinsel/ })).not.toBeInTheDocument();

    const search = within(add).getByRole('combobox', { name: 'Kämpfer suchen' });
    await userEvent.type(search, 'Schilf');
    expect(within(add).getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringContaining('Schilfkobold')]);
    await userEvent.type(search, 'insel');
    expect(within(add).getByRole('status')).toHaveTextContent('Nichts gefunden');
  });
});
