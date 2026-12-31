import { useState } from 'react';
import type { Id } from '../../core/model/types';
import type { Fold } from '../entries/blocks/FoldHeading';

const storageKey = (characterId: Id) => `hearthbook:sheet:${characterId}`;

function read(characterId: Id): Record<string, boolean> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey(characterId)) ?? '{}');
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((pair): pair is [string, boolean] => typeof pair[1] === 'boolean'));
  } catch {
    return {};
  }
}

/**
 * Which sections of a character sheet are open; remembered on this device. Sections nobody has touched
 * are open (except `closedKeys`) if they had content when the sheet came up, so nothing closes while someone empties a field.
 */
export function useFolds(characterId: Id, emptyKeys: readonly string[], closedKeys: readonly string[] = []) {
  const [startedEmpty] = useState(() => new Set([...emptyKeys, ...closedKeys]));
  const [chosen, setChosen] = useState(() => read(characterId));
  const save = (next: Record<string, boolean>) => {
    setChosen(next);
    try {
      localStorage.setItem(storageKey(characterId), JSON.stringify(next));
    } catch {
      // Private mode or full storage: the sections just won't stay as they are after a restart.
    }
  };
  const isOpen = (key: string) => chosen[key] ?? !startedEmpty.has(key);
  return {
    isOpen,
    fold: (key: string): Fold => ({
      open: isOpen(key),
      empty: emptyKeys.includes(key),
      onToggle: () => save({ ...chosen, [key]: !isOpen(key) }),
    }),
    setAll: (keys: readonly string[], open: boolean) => save({ ...chosen, ...Object.fromEntries(keys.map((key) => [key, open])) }),
  };
}
