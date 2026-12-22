import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ENTRY_BASE_TYPES } from '../model/types';
import { BUNDLED_PROFILES } from '../profiles/registry';
import { Icon, ProfileIcon } from './Icon';
import { isIconName, typeIcon } from './icons';

describe('icons', () => {
  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s only uses icons that exist, for every condition and action', (_id, profile) => {
    const named = [
      { key: 'profile', icon: profile.icon },
      ...profile.lists.conditions,
      ...(profile.lists.actions ?? []),
    ];
    expect(named.filter((x) => !isIconName(x.icon)).map((x) => x.key)).toEqual([]);
  });

  it.each(BUNDLED_PROFILES.map((p) => [p.id, p] as const))('%s has a different icon for each condition', (_id, profile) => {
    const icons = profile.lists.conditions.map((c) => c.icon);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('has an icon for every base type and a neutral one for own types', () => {
    const icons = ENTRY_BASE_TYPES.map(typeIcon);
    expect(new Set(icons).size).toBe(ENTRY_BASE_TYPES.length);
    expect(icons).not.toContain('type-other');
    expect(typeIcon('Raumschiff')).toBe('type-other');
    expect(typeIcon('constructor')).toBe('type-other');
  });

  it('is not part of the accessible name', () => {
    render(
      <button type="button">
        <Icon name="search" /> Suche
      </button>,
    );
    expect(screen.getByRole('button', { name: 'Suche' })).toBeInTheDocument();
  });

  it('shows nothing for an unknown name in a profile', () => {
    const { container } = render(<ProfileIcon name="gibt-es-nicht" />);
    expect(container).toBeEmptyDOMElement();
  });
});
