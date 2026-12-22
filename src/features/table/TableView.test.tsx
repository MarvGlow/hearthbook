import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import { db } from '../../core/db/database';
import i18n from '../../core/i18n';
import { linkMarker } from '../../core/links/richText';
import { getProfile } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, updateEntry } from '../entries/entryRepo';
import { addLiveNote, addScene, createSession, pinEntry, setScenePlan, updateRecap } from '../sessions/sessionRepo';

const dnd = getProfile('dnd-2024');

async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const merla = await createEntry(campaign.id, dnd, { type: 'person', name: 'Merla Dorn', summary: 'Wirtin, nervös.' });
  const ilva = await createEntry(campaign.id, dnd, { type: 'player-character', name: 'Ilva' });
  await updateEntry(ilva.id, {
    pc: { playerName: 'Anna', classLevel: 'Waldläuferin 3' },
    blocks: { defense: { kind: 'values', items: [{ key: 'ac', value: 15 }] } },
  });
  const first = await createSession(campaign.id);
  await updateRecap(first.id, { previously: 'Die Gruppe erreicht den Hafen.' });
  const session = await createSession(campaign.id);
  const scene = await addScene(session.id, 'Gasthaus Zum Treibholz');
  await setScenePlan(session.id, scene.id, `${linkMarker(merla.id)} bedient`);
  await pinEntry(session.id, scene.id, merla.id);
  await addScene(session.id, 'Im Schilf');
  return { campaign, merla, session, scene };
}

describe('at the table', () => {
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
    await screen.findByRole('heading', { level: 2, name: 'Gasthaus Zum Treibholz' });
    return data;
  }

  it('shows plan, pins, party, situation, the recap of the last session and the dice', async () => {
    await openTable();
    expect(screen.getByText('Was bisher geschah · aus Sitzung 1')).toBeInTheDocument();
    expect(screen.getByText('Die Gruppe erreicht den Hafen.')).toBeInTheDocument();
    const party = screen.getByRole('region', { name: 'Gruppe · aus den Spielercharakteren' });
    expect(within(party).getByText('Ilva')).toBeInTheDocument();
    expect(within(party).getByText('RK 15')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Situation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'W20' })).toBeInTheDocument();

    // A pin opens the entry in detail level "compact".
    await userEvent.click(within(screen.getByRole('group', { name: 'Angepinnt' })).getByRole('button', { name: 'Merla Dorn' }));
    const peek = await screen.findByRole('region', { name: 'Merla Dorn' });
    expect(within(peek).getByText('Wirtin, nervös.')).toBeInTheDocument();
  });

  it('notes a live note with Enter, with a link, without changing the entry', async () => {
    const { session, merla } = await openTable();
    const before = await db.entries.get(merla.id);
    const input = screen.getByRole('combobox', { name: 'Live-Notiz' });
    // The shortcuts for pinned entries appear while writing.
    expect(screen.queryByRole('group', { name: 'Einfügen:' })).not.toBeInTheDocument();
    await userEvent.click(input);
    await userEvent.click(within(screen.getByRole('group', { name: 'Einfügen:' })).getByRole('button', { name: '@Merla Dorn' }));
    await userEvent.type(input, 'flieht durch die Hintertür.{Enter}');
    await waitFor(async () => expect((await db.sessions.get(session.id))?.liveNotes).toHaveLength(1));
    const note = (await db.sessions.get(session.id))!.liveNotes[0]!;
    expect(note.text.text).toBe(`${linkMarker(merla.id)} flieht durch die Hintertür.`);
    expect(input).toHaveValue('');
    const notes = screen.getByRole('region', { name: 'Live-Notizen · was tatsächlich passiert' });
    expect(await within(notes).findByRole('button', { name: 'Merla Dorn öffnen' })).toBeInTheDocument();
    expect(await db.entries.get(merla.id)).toEqual(before);
  });

  it('brings a deleted live note back', async () => {
    const { session, scene } = await openTable();
    await addLiveNote(session.id, scene.id, 'Erste');
    await addLiveNote(session.id, scene.id, 'Zweite');
    await screen.findByText('Zweite');
    await userEvent.click(screen.getAllByRole('button', { name: 'Notiz löschen' })[0]!);
    await waitFor(() => expect(screen.queryByText('Erste')).not.toBeInTheDocument());
    await userEvent.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    await waitFor(async () =>
      expect((await db.sessions.get(session.id))?.liveNotes.map((n) => n.text.text)).toEqual(['Erste', 'Zweite']),
    );
  });

  it('"Voll öffnen" always shows detail level "full"; back and forward only exist while preparing', async () => {
    const { merla } = await openTable();
    expect(screen.queryByRole('button', { name: /^Zurück/ })).not.toBeInTheDocument();
    act(() => {
      useUi.getState().setDetailLevel('compact');
      useUi.getState().openEntry(merla.id);
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Voll öffnen' }));
    expect(useUi.getState().detailLevel).toBe('full');
    expect(await screen.findByRole('button', { name: /^Zurück/ })).toBeInTheDocument();
  });

  it('opens at the table again after a reload', async () => {
    const { campaign } = await seed();
    const { unmount } = render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Öffnen: Die Nebelküste' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Am Tisch' }));
    await waitFor(async () => expect((await db.settings.get('place'))?.value).toMatchObject({ campaignId: campaign.id, phase: 'table' }));
    unmount();
    act(() => useUi.getState().closeCampaign());
    render(<App notice={false} />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Gasthaus Zum Treibholz' })).toBeInTheDocument();
  });

  it('Esc and a tap next to it close the campaign menu; Esc closes a filled search at once', async () => {
    await openTable();
    const summary = screen.getByText('Kampagne', { selector: 'summary' });
    const menu = summary.closest('details')!;
    for (const leave of [() => userEvent.keyboard('{Escape}'), () => userEvent.click(document.body)]) {
      await userEvent.click(summary);
      await waitFor(() => expect(menu.open).toBe(true));
      await new Promise((resolve) => setTimeout(resolve, 20));
      await leave();
      expect(menu.open).toBe(false);
    }
    await userEvent.keyboard('{Control>}k{/Control}');
    await userEvent.type(await screen.findByRole('combobox', { name: 'Name, Text oder Tag …' }), 'Ilva{Escape}');
    expect(useUi.getState().searchOpen).toBe(false);
  });

  it('switches scenes with one click', async () => {
    await openTable();
    await userEvent.click(screen.getByRole('button', { name: '2. Im Schilf' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Im Schilf' })).toBeInTheDocument();
  });

  it('Ctrl+K opens a found entry in detail level "compact" at the table', async () => {
    await openTable();
    await userEvent.keyboard('{Control>}k{/Control}');
    const search = await screen.findByRole('combobox', { name: 'Name, Text oder Tag …' });
    await userEvent.type(search, 'Ilva{Enter}');
    const peek = await screen.findByRole('region', { name: 'Ilva' });
    expect(within(peek).getByText('Anna · Waldläuferin 3')).toBeInTheDocument();
    // Still at the table.
    expect(screen.getByRole('heading', { level: 2, name: 'Gasthaus Zum Treibholz' })).toBeInTheDocument();
  });

  it('rolls a formula', async () => {
    await openTable();
    await userEvent.type(screen.getByLabelText('Würfelformel'), '2W6+3{Enter}');
    const result = await screen.findByText('2W6+3', { selector: '.dice-bar__formula-text' }, { timeout: 2000 });
    const total = Number(result.closest('.dice-bar__result')?.querySelector('.dice-bar__total')?.textContent);
    expect(total).toBeGreaterThanOrEqual(5);
    expect(total).toBeLessThanOrEqual(15);
  });

  it('recap: accept writes into the history of the entry', async () => {
    const { campaign, session, scene, merla } = await seed();
    await addLiveNote(session.id, scene.id, `${linkMarker(merla.id)} flieht.`);
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().setPhase('recap');
    });
    render(<App notice={false} />);
    const group = await screen.findByRole('region', { name: 'Merla Dorn' });
    await userEvent.type(within(group).getByRole('textbox', { name: 'Neuer Status (optional)' }), 'geflohen');
    await userEvent.click(within(group).getByRole('button', { name: 'Übernehmen' }));
    expect(await within(group).findByText('Übernommen ✓')).toBeInTheDocument();
    const entry = await db.entries.get(merla.id);
    expect(entry?.history.map((h) => h.status)).toEqual(['geflohen']);
  });

  it('planning: a link opens a preview beside the plan, without switching to the world', async () => {
    const { campaign } = await seed();
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().setPrepareView('session');
      useUi.getState().setPlanSceneId(null);
    });
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: '1. Gasthaus Zum Treibholz' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Merla Dorn öffnen' }));
    const preview = await screen.findByRole('complementary', { name: 'Vorschau' });
    expect(within(preview).getByText('Wirtin, nervös.')).toBeInTheDocument();
    expect(useUi.getState().prepareView).toBe('session');
    await userEvent.click(within(preview).getByRole('button', { name: 'Schließen' }));
    expect(screen.queryByRole('complementary', { name: 'Vorschau' })).not.toBeInTheDocument();
  });
});
