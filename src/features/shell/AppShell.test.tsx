import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import i18n from '../../core/i18n';
import { useUi } from '../../core/ui/store';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('de');
  });
  beforeEach(() => useUi.setState({ phase: 'prepare' }));

  it('shows the header with the three phases, "Vorbereiten" active', () => {
    render(<AppShell />);
    expect(screen.getByRole('heading', { level: 1, name: 'Hearthbook' })).toBeInTheDocument();
    const group = screen.getByRole('group', { name: 'Phase' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Vorbereiten' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Am Tisch' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('heading', { name: 'Was plane ich?' })).toBeInTheDocument();
  });

  it('switches the phase', async () => {
    render(<AppShell />);
    await userEvent.click(screen.getByRole('button', { name: 'Am Tisch' }));
    expect(screen.getByRole('button', { name: 'Am Tisch' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'Was passiert gerade?' })).toBeInTheDocument();
  });

  it('has a settings button', () => {
    render(<AppShell />);
    expect(screen.getByRole('button', { name: 'Einstellungen' })).toBeInTheDocument();
  });
});
