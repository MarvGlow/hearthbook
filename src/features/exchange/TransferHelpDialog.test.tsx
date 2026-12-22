import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';
import i18n from '../../core/i18n';
import { useUi } from '../../core/ui/store';
import { resetDatabase } from '../../test/db';
import { createCampaign } from '../campaigns/campaignRepo';

const TITLE = 'Export und Import erklärt';

describe('export and import help (X9)', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });
  beforeEach(async () => {
    await resetDatabase();
    useUi.getState().closeCampaign();
  });

  it('explains all kinds of files on the start screen, folded at first', async () => {
    render(<App notice={false} />);
    await userEvent.click(await screen.findByRole('button', { name: TITLE }));
    const dialog = await screen.findByRole('dialog', { name: TITLE, hidden: true });
    expect(dialog.querySelectorAll('details')).toHaveLength(5);
    expect(dialog.querySelectorAll('details[open]')).toHaveLength(0);
    await userEvent.click(within(dialog).getByText('Paket (.hearthpack)'));
    expect(dialog.querySelectorAll('details[open]')).toHaveLength(1);
  });

  it('leaves out the library in a player campaign', async () => {
    const campaign = await createCampaign({ name: 'Die Nebelküste', profileId: 'dnd-2024', role: 'player' });
    act(() => useUi.getState().openCampaign(campaign.id));
    render(<App notice={false} />);
    await userEvent.click(await screen.findByText(TITLE));
    const dialog = await screen.findByRole('dialog', { name: TITLE, hidden: true });
    expect(within(dialog).getByText('Charakter-Karte (.hearthchar)')).toBeInTheDocument();
    expect(within(dialog).queryByText('Bibliothek (.hearthlib)')).not.toBeInTheDocument();
  });
});
