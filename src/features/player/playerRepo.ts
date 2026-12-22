import { db } from '../../core/db/database';
import { blockValueFor } from '../../core/model/blocks';
import type { BlockValue, Id } from '../../core/model/types';
import { getTemplate } from '../../core/profiles/registry';
import type { BlockDef, SystemProfile } from '../../core/profiles/types';
import { updateCampaign } from '../campaigns/campaignRepo';
import { createEntry, updateEntry } from '../entries/entryRepo';
import { mutateSession } from '../sessions/sessionRepo';
import type { KnownEntry } from '../campaign/CampaignContext';

/** SP1: the character a player campaign is about. */
export function setCharacter(campaignId: Id, characterId: Id): Promise<void> {
  return updateCampaign(campaignId, { characterId });
}

/** SP1: a new character with the sheet from the profile template, made the campaign's own character. */
export async function createCharacter(campaignId: Id, profile: SystemProfile | undefined, name: string): Promise<Id> {
  const entry = await createEntry(campaignId, profile, { type: 'player-character', name });
  await setCharacter(campaignId, entry.id);
  return entry.id;
}

/** The player's own character, if it is set and still there. */
export function ownCharacter(characterId: Id | undefined, entries: KnownEntry[]): KnownEntry | undefined {
  if (!characterId) return undefined;
  const entry = entries.find((e) => e.id === characterId);
  return entry && !entry.archived ? entry : undefined;
}

/** Resource blocks of the character sheet, in template order (SP2). */
export function resourceBlocks(profile: SystemProfile | undefined, type: string): BlockDef[] {
  return (getTemplate(profile, type)?.blocks ?? []).filter((b) => b.kind === 'resources');
}

/**
 * SP2: changes one resource by `amount` (negative for damage). The value stays between 0 and the
 * maximum; without a maximum only 0 is the limit.
 */
export function adjustResource(value: BlockValue, itemKey: string, amount: number): BlockValue {
  if (value.kind !== 'resources') return value;
  return {
    ...value,
    items: value.items.map((item) => {
      if (item.key !== itemKey) return item;
      const next = item.current + amount;
      const capped = item.max > 0 ? Math.min(item.max, next) : next;
      return { ...item, current: Math.max(0, capped) };
    }),
  };
}

/** SP2: sets the maximum; a resource that was still 0 of 0 starts full. */
export function setResourceMaximum(value: BlockValue, itemKey: string, max: number): BlockValue {
  if (value.kind !== 'resources') return value;
  return {
    ...value,
    items: value.items.map((item) => {
      if (item.key !== itemKey) return item;
      return { ...item, max, current: item.max === 0 && item.current === 0 ? max : Math.min(item.current, max) };
    }),
  };
}

export function setCharacterMaximum(entry: KnownEntry, def: BlockDef, itemKey: string, max: number): Promise<void> {
  return updateEntry(entry.id, { blocks: { [def.key]: setResourceMaximum(blockValueFor(entry.blocks, def), itemKey, max) } });
}

export function changeCharacterResource(entry: KnownEntry, def: BlockDef, itemKey: string, amount: number): Promise<void> {
  const value = adjustResource(blockValueFor(entry.blocks, def), itemKey, amount);
  return updateEntry(entry.id, { blocks: { [def.key]: value } });
}

/** SP5: the diary text of one evening (a session of the player campaign). */
export function setJournal(sessionId: Id, journal: string): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.journal = journal;
  });
}

export function setSessionDate(sessionId: Id, date: string): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.date = date || undefined;
  });
}

// --- Action tracker state (SP3) ---
// Kept on this device only, so a reload (or the iPad closing the app) does not lose the current turn.

const turnKey = (campaignId: Id) => `turn:${campaignId}`;

export async function loadTurn(campaignId: Id): Promise<string[]> {
  const record = await db.settings.get(turnKey(campaignId));
  return Array.isArray(record?.value) ? (record.value as string[]) : [];
}

export async function saveTurn(campaignId: Id, used: string[]): Promise<void> {
  await db.settings.put({ key: turnKey(campaignId), value: used });
}
