import type { Id } from './types';

/** Stable ids (UUID v4) for every object (docs/DATENMODELL.md, rule 1). */
export function newId(): Id {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
