import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import '../../../core/i18n';
import { getBlockDef, getProfile, getTemplate } from '../../../core/profiles/registry';
import { BlockView } from './BlockView';

const profile = getProfile('wilderfeast');
const traits = (type: string) => getBlockDef(getTemplate(profile, type), 'traits')!;

describe('abilities every entry of a type has', () => {
  it('shows Schneid and Verständnis for a Weiderer without own traits', () => {
    render(<BlockView def={traits('player-character')} value={{ kind: 'abilities', items: [] }} conditions={[]} />);
    expect(screen.getByText('Schneid')).toBeInTheDocument();
    expect(screen.getByText('Verständnis')).toBeInTheDocument();
  });

  it('monsters only have Schneid, and an own trait of the same name replaces it', () => {
    render(<BlockView def={traits('creature')} value={{ kind: 'abilities', items: [{ name: 'schneid', text: 'eigener Text' }] }} conditions={[]} />);
    expect(screen.queryByText('Schneid')).not.toBeInTheDocument();
    expect(screen.getByText('schneid')).toBeInTheDocument();
    expect(screen.queryByText('Verständnis')).not.toBeInTheDocument();
  });
});
