import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import '../../core/i18n';
import { getProfile } from '../../core/profiles/registry';
import type { ActiveCondition } from '../../core/model/types';
import { ConditionPicker } from './ConditionPicker';

function Sheet({ start = [] }: { start?: ActiveCondition[] }) {
  const [active, setActive] = useState(start);
  return (
    <ConditionPicker
      active={active}
      conditions={getProfile('dnd-2024')?.lists.conditions ?? []}
      onAdd={(own) => setActive((a) => [...a, own])}
      onSet={(key, level) => setActive((a) => [...a.filter((x) => x.key !== key), ...(level > 0 ? [{ key, level }] : [])])}
    />
  );
}

describe('condition tiles', () => {
  it('switch conditions on and off and show their effects by area', async () => {
    render(<Sheet />);
    expect(screen.queryByText('Auswirkungen')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Zustände wählen' }));
    const tile = screen.getByRole('button', { name: 'Vergiftet' });
    await userEvent.click(tile);
    expect(tile).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('region', { name: 'Würfe' })).toHaveTextContent('Ungünstig: Eigene Angriffe: Nachteil');

    // The tiles stay open for the next one; shared effects name both conditions.
    await userEvent.click(screen.getByRole('button', { name: 'Blind' }));
    expect(within(screen.getByRole('region', { name: 'Würfe' })).getByText(/Vergiftet, Blind/)).toBeInTheDocument();

    await userEvent.click(tile);
    expect(tile).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Blind beenden' }));
    expect(screen.queryByText('Auswirkungen')).not.toBeInTheDocument();
  });

  it('has helpful ones in a group of their own and takes own conditions', async () => {
    render(<Sheet />);
    await userEvent.click(screen.getByRole('button', { name: 'Zustände wählen' }));
    expect(within(screen.getByRole('group', { name: 'Hilfreich' })).getByRole('button', { name: 'Gesegnet' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Belastend' })).getByRole('button', { name: 'Vergiftet' })).toBeInTheDocument();
    await userEvent.click(screen.getByText('Eigener Zustand …'));
    await userEvent.type(screen.getByLabelText('Name des Zustands'), 'Mondlicht');
    await userEvent.type(screen.getByLabelText(/Was bewirkt er/), 'Du leuchtest.');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Hilfreich' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(screen.getByRole('button', { name: 'Mondlicht beenden' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Sonstiges' })).toHaveTextContent('Günstig: Du leuchtest.');
  });

  it('counts levels up to the maximum', async () => {
    render(<Sheet start={[{ key: 'exhaustion', level: 5 }]} />);
    const up = screen.getByRole('button', { name: 'Erschöpfung eine Stufe höher' });
    await userEvent.click(up);
    expect(up).toBeDisabled();
    expect(screen.getByText('Erschöpfung 6')).toBeInTheDocument();
  });
});
