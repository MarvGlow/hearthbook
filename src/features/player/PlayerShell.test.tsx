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
import { createCharacter } from './playerRepo';

const dnd = getProfile('dnd-2024');

async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'player' });
  const ilva = await createCharacter(campaign.id, dnd, 'Ilva');
  await updateEntry(ilva, {
    pc: { classLevel: 'Waldläuferin 3' },
    blocks: {
      hp: { kind: 'resources', items: [{ key: 'hp', current: 24, max: 28 }] },
      defense: {
        kind: 'values',
        items: [
          { key: 'ac', value: 15 },
          { key: 'init', value: 3 },
          { key: 'speed', value: '9 m' },
        ],
      },
    },
  });
  return { campaign, ilva };
}

describe('player mode', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });
  beforeEach(async () => {
    await resetDatabase();
    useUi.getState().closeCampaign();
  });

  it('shows the character with resources, turn and action cards', async () => {
    const { campaign, ilva } = await seed();
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Ilva · Waldläuferin 3' })).toBeInTheDocument();
    expect(screen.getByText('24 / 28')).toBeInTheDocument();
    expect(screen.getByText('RK 15')).toBeInTheDocument();
    expect(screen.getByText('Ini +3')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Trefferpunkte um 1 senken' }));
    expect(await screen.findByText('23 / 28')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Betrag für Trefferpunkte'), '30');
    await userEvent.click(screen.getAllByRole('button', { name: 'Abziehen' })[0]!);
    expect(await screen.findByText('0 / 28')).toBeInTheDocument();
    await waitFor(async () =>
      expect((await db.entries.get(ilva))?.blocks.hp).toMatchObject({
        kind: 'resources',
        items: expect.arrayContaining([{ key: 'hp', current: 0, max: 28 }]),
      }),
    );

    // SP3: markers from the profile, "Zug beenden" makes them free again.
    const turn = screen.getByRole('group', { name: 'Dein Zug' });
    const action = within(turn).getByRole('button', { name: /Aktion/ });
    await userEvent.click(action);
    expect(action).toHaveAttribute('aria-pressed', 'true');
    expect(within(action).getByText('verbraucht')).toBeInTheDocument();
    await userEvent.click(within(turn).getByRole('button', { name: /Bewegung/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Zug beenden' }));
    expect(action).toHaveAttribute('aria-pressed', 'false');
    expect(within(turn).getAllByText('frei')).toHaveLength(4);

    // SP4: an action card shows its short info and a search link.
    await userEvent.click(screen.getByRole('button', { name: 'Ausweichen' }));
    expect(screen.getByText('Angriffe gegen dich mit Nachteil bis zu deinem nächsten Zug.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Im Regelwerk suchen/ })).toHaveAttribute(
      'href',
      'https://www.dndbeyond.com/search?q=Dodge',
    );
  });

  it('asks which character to play when there is none yet', async () => {
    const campaign = await createCampaign({ name: 'Paket', profileId: 'dnd-2024', role: 'player' });
    await createEntry(campaign.id, dnd, { type: 'player-character', name: 'Brom' });
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    expect(await screen.findByRole('heading', { name: 'Welchen Charakter spielst du?' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Spielermodus' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Brom/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Brom' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Spielermodus' })).toBeInTheDocument();
  });

  it('keeps quests, a diary and people with own suspicions', async () => {
    const { campaign } = await seed();
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    const nav = await screen.findByRole('navigation', { name: 'Spielermodus' });

    await userEvent.click(within(nav).getByRole('button', { name: 'Tagebuch' }));
    await userEvent.type(screen.getByLabelText('Neue Quest'), 'Den Leuchtturm untersuchen{Enter}');
    const quest = await screen.findByRole('checkbox', { name: 'Den Leuchtturm untersuchen' });
    await userEvent.click(quest);
    expect(await screen.findByRole('button', { name: '1 erledigt' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '+ Spielabend' }));
    expect(await screen.findByRole('heading', { name: 'Spielabend 1' })).toBeInTheDocument();

    await userEvent.click(within(nav).getByRole('button', { name: 'Personen' }));
    await userEvent.click(screen.getByRole('button', { name: '+ Person' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'Merla Dorn{Enter}');
    expect(await screen.findByDisplayValue('Merla Dorn')).toBeInTheDocument();
    expect(screen.getAllByText('Meine Vermutungen').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(await screen.findByRole('button', { name: /Merla Dorn/ })).toBeInTheDocument();

    await userEvent.click(within(nav).getByRole('button', { name: 'Würfel' }));
    expect(screen.getByRole('region', { name: 'Würfel' })).toBeInTheDocument();
  });

  it('separates playing from the sheet and folds empty sections', async () => {
    const { campaign } = await seed();
    act(() => useUi.getState().openCampaign(campaign.id));
    const { unmount } = render(<App notice={false} />);
    const views = await screen.findByRole('group', { name: 'Ansicht des Charakters' });
    expect(screen.queryByRole('heading', { name: 'Charakterbogen' })).not.toBeInTheDocument();
    // SP6: the dice are at hand in both views.
    expect(screen.getByRole('region', { name: 'Würfel' })).toBeInTheDocument();

    await userEvent.click(within(views).getByRole('button', { name: 'Bogen' }));
    expect(screen.getByRole('heading', { name: 'Charakterbogen' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Würfel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trefferpunkte' })).toHaveAttribute('aria-expanded', 'true');
    const spells = screen.getByRole('button', { name: /^Zauber\s*leer$/ });
    expect(spells).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(spells);
    await userEvent.click(screen.getByRole('button', { name: '+ Zauber hinzufügen' }));

    // Spell slots: only levels the character has; the others behind a button.
    await userEvent.click(screen.getByRole('button', { name: /^Zauberplätze/ }));
    expect(screen.queryByLabelText('Grad 1: Maximum')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Leere anzeigen (9)' }));
    const level1 = screen.getByLabelText('Grad 1: Maximum');
    await userEvent.type(level1, '{Control>}a{/Control}4{Enter}');
    await userEvent.click(await screen.findByRole('button', { name: 'Leere ausblenden' }));
    expect(await screen.findByLabelText('Grad 1: Maximum')).toHaveValue('4');
    expect(screen.queryByLabelText('Grad 2: Maximum')).not.toBeInTheDocument();

    // Remembered on this device.
    unmount();
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bogen' }));
    expect(await screen.findByRole('button', { name: 'Zauberplätze' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('offers to enter the maximum of a new character on top', async () => {
    const campaign = await createCampaign({ name: 'Neu', profileId: 'dnd-2024', role: 'player' });
    const id = await createCharacter(campaign.id, dnd, 'Brom');
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    await userEvent.type(await screen.findByLabelText('Trefferpunkte: Maximum eintragen'), '12{Enter}');
    expect(await screen.findByText('12 / 12')).toBeInTheDocument();
    expect(screen.queryByText(/Maximum eintragen/)).not.toBeInTheDocument();
    expect((await db.entries.get(id))?.blocks.hp).toMatchObject({ items: expect.arrayContaining([{ key: 'hp', current: 12, max: 12 }]) });
  });
});
