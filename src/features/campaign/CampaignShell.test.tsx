import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { db } from '../../core/db/database';
import i18n from '../../core/i18n';
import { linkMarker, toRichText } from '../../core/links/richText';
import { getProfile } from '../../core/profiles/registry';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';
import { createEntry, updateEntry } from '../entries/entryRepo';

const dnd = getProfile('dnd-2024');

async function seed() {
  const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'gm' });
  const merla = await createEntry(campaign.id, dnd, { type: 'person', name: 'Merla Dorn' });
  const inn = await createEntry(campaign.id, dnd, { type: 'place', name: 'Gasthaus Zum Treibholz' });
  await updateEntry(inn.id, { summary: `Geführt von ${linkMarker(merla.id)}.`, body: toRichText('') });
  return { campaign, merla, inn };
}

describe('campaign', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });
  beforeEach(async () => {
    await resetDatabase();
    useUi.getState().closeCampaign();
  });

  it('shows an empty start screen with a hint', async () => {
    render(<App notice={false} />);
    expect(await screen.findByText('Noch keine Kampagne')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Neue Kampagne' })).toBeInTheDocument();
  });

  it('shows the backup state on each campaign and backs up all of them (S5)', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await createCampaign({ name: 'Eins', profileId: 'custom', role: 'gm' });
    await createCampaign({ name: 'Zwei', profileId: 'custom', role: 'gm' });
    render(<App notice={false} />);
    expect(await screen.findAllByText('Noch nie gesichert')).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Alle sichern' }));
    expect(await screen.findByText('2 Kampagnen gesichert.')).toBeInTheDocument();
    expect(click).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByText('Noch nie gesichert')).not.toBeInTheDocument());
    click.mockRestore();
  });

  it('lists entries grouped by type and shows links by current name', async () => {
    const { campaign, inn, merla } = await seed();
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Die Nebelküste' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Person' })).toBeInTheDocument();

    act(() => useUi.getState().openEntry(inn.id));
    expect(await screen.findByRole('button', { name: 'Merla Dorn öffnen' })).toBeInTheDocument();

    await updateEntry(merla.id, { name: 'Merla Treibholz' });
    expect(await screen.findByRole('button', { name: 'Merla Treibholz öffnen' })).toBeInTheDocument();
    // "Erwähnt in" of Merla lists the inn.
    await userEvent.click(screen.getByRole('button', { name: 'Merla Treibholz öffnen' }));
    const mentioned = await screen.findByRole('region', { name: 'Erwähnt in' });
    expect(within(mentioned).getByText('Eintrag: Gasthaus Zum Treibholz')).toBeInTheDocument();
  });

  it('keeps type, order and tags behind the filter button (E12)', async () => {
    const { campaign, merla } = await seed();
    await updateEntry(merla.id, { tags: ['hafen'] });
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    const toggle = await screen.findByRole('button', { name: 'Filter' });
    expect(screen.queryByLabelText('Typ')).not.toBeInTheDocument();
    await userEvent.click(toggle);
    await userEvent.click(await screen.findByRole('button', { name: 'hafen' }));
    expect(screen.queryByRole('region', { name: 'Ort' })).not.toBeInTheDocument();
    // Closed, the button still tells that something is filtered, and one tap clears it.
    await userEvent.click(screen.getByRole('button', { name: 'Filter · 1' }));
    expect(screen.queryByRole('button', { name: 'hafen' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Ort' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Filter aufheben' }));
    expect(screen.getByRole('region', { name: 'Ort' })).toBeInTheDocument();
  });

  it('links with @ and creates an unknown name as a note', async () => {
    const { campaign, inn } = await seed();
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().openEntry(inn.id);
    });
    render(<App notice={false} />);
    await screen.findByRole('heading', { level: 1, name: 'Die Nebelküste' });
    await userEvent.click(await screen.findByText('Ausführlicher Text. Tippe @, um einen Eintrag zu verknüpfen.'));
    const field = await screen.findByRole('combobox', { name: 'Text' });
    await userEvent.type(field, 'Treffpunkt vom @Kult');
    await userEvent.click(await screen.findByRole('option', { name: /^Neu anlegen: „Kult“/ }));
    await userEvent.tab();

    await waitFor(async () => {
      const cult = await db.entries.where('name').equals('Kult').first();
      expect(cult?.type).toBe('note');
      expect((await db.entries.get(inn.id))?.body.links).toEqual([cult?.id]);
    });
    expect(await screen.findByRole('button', { name: 'Kult öffnen' })).toBeInTheDocument();
  });

  it('keeps typing after an unknown @name instead of creating it on Enter', async () => {
    const { campaign, inn } = await seed();
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().openEntry(inn.id);
    });
    render(<App notice={false} />);
    await userEvent.click(await screen.findByText('Ausführlicher Text. Tippe @, um einen Eintrag zu verknüpfen.'));
    const field = await screen.findByRole('combobox', { name: 'Text' });
    await userEvent.type(field, '@Merla Dorn und weiter{Enter}Zeile 2');
    expect(field).toHaveValue('@Merla Dorn und weiter\nZeile 2');
    await userEvent.tab();
    await waitFor(async () => expect((await db.entries.where('name').equals('Merla Dorn und weiter').count())).toBe(0));
  });

  it('collapses a type group', async () => {
    const { campaign } = await seed();
    localStorage.clear();
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    const toggle = await screen.findByRole('button', { name: /Person · 1/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /^Merla Dorn/ })).not.toBeInTheDocument();
  });

  it('finds entries with Ctrl+K', async () => {
    const { campaign } = await seed();
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    await screen.findByRole('heading', { level: 1, name: 'Die Nebelküste' });
    await userEvent.keyboard('{Control>}k{/Control}');
    const input = await screen.findByRole('combobox', { name: 'Name, Text oder Tag …' });
    await userEvent.type(input, 'treib');
    expect(await screen.findByRole('option', { name: /Gasthaus Zum Treibholz/ })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByLabelText('Name bearbeiten – Verknüpfungen bleiben erhalten')).toHaveValue('Gasthaus Zum Treibholz');
  });

  it('archives with a usage hint and restores', async () => {
    const { campaign, merla } = await seed();
    act(() => {
      useUi.getState().openCampaign(campaign.id);
      useUi.getState().openEntry(merla.id);
    });
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Archivieren' }));
    expect(await screen.findByText(/wird noch verwendet in: Gasthaus Zum Treibholz/)).toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: 'Eintrag archivieren?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archivieren' }));
    expect(await screen.findByText('Dieser Eintrag ist archiviert.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Wiederherstellen' }));
    await waitFor(async () => expect((await db.entries.get(merla.id))?.archived).toBe(0));
  });
});
