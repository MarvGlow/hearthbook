import { db } from '../../core/db/database';
import { FILE_FORMAT_VERSION, FILE_FORMATS } from '../../core/db/format';
import { blockValueFor } from '../../core/model/blocks';
import { nowIso } from '../../core/model/ids';
import type { BlockValues, Entry, Id, MediaRef } from '../../core/model/types';
import { getProfile, getTemplate } from '../../core/profiles/registry';
import type { EntryTypeTemplate, LocalizedText, SystemProfile } from '../../core/profiles/types';
import { buildEntry, fromRecord, toRecord, updateEntry, type EntryPatch } from '../entries/entryRepo';
import { saving } from '../../core/ui/saveStatus';
import { APP_LABEL, checkFile } from './campaignFile';

export const PLAYER_CHARACTER = 'player-character';

/** X6: a small file of a player with the fields of their character the game master keeps. */
export interface CharacterCardFile {
  format: typeof FILE_FORMATS.character;
  formatVersion: number;
  app: string;
  profile: { id: string; version?: string };
  character: {
    /** Id of the character in the game master's campaign, if it came in a player package. */
    originId?: Id;
    name: string;
    playerName: string;
    classLevel: string;
    blocks: BlockValues;
    image: MediaRef | null;
    exportedAt: string;
  };
}

/** Block keys a character card carries (profile `characterCard`, otherwise every block of the template). */
export function cardBlockKeys(template: EntryTypeTemplate | undefined): string[] {
  return template?.characterCard ?? (template?.blocks ?? []).map((b) => b.key);
}

export function buildCharacterCard(entry: Entry, profile: SystemProfile): CharacterCardFile {
  const template = getTemplate(profile, PLAYER_CHARACTER);
  const blocks: BlockValues = {};
  for (const key of cardBlockKeys(template)) {
    const def = template?.blocks.find((b) => b.key === key);
    if (def) blocks[key] = blockValueFor(entry.blocks, def);
  }
  return {
    format: FILE_FORMATS.character,
    formatVersion: FILE_FORMAT_VERSION,
    app: APP_LABEL,
    profile: { id: profile.id, version: profile.version },
    character: {
      ...(entry.originId ? { originId: entry.originId } : {}),
      name: entry.name,
      playerName: entry.pc?.playerName ?? '',
      classLevel: entry.pc?.classLevel ?? '',
      blocks,
      image: entry.image ?? null,
      exportedAt: nowIso(),
    },
  };
}

export function parseCharacterCard(text: string) {
  const parsed = checkFile<CharacterCardFile>(text, FILE_FORMATS.character);
  if (!parsed.ok) return parsed;
  const c = parsed.file.character as Partial<CharacterCardFile['character']> | undefined;
  if (!c || typeof c.name !== 'string')
    return { ok: false as const, problem: { code: 'wrongFormat' as const, expected: FILE_FORMATS.character } };
  // Tolerate hand-edited files: missing parts become empty.
  parsed.file.character = {
    ...c,
    name: c.name,
    playerName: c.playerName ?? '',
    classLevel: c.classLevel ?? '',
    blocks: c.blocks ?? {},
    image: c.image ?? null,
    exportedAt: c.exportedAt ?? '',
  };
  return parsed;
}

/** One field a character card can update: class & level, the image or one block. */
export interface CardChange {
  key: 'classLevel' | 'image' | `block:${string}`;
  label: LocalizedText;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * What importing the card into `entry` would change. Only the game master's fields are compared
 * (blocks of the card, class & level, image); GM note, history, texts and tags are never touched.
 */
export function cardChanges(
  card: CharacterCardFile,
  entry: Pick<Entry, 'blocks' | 'pc' | 'image'>,
  profile: SystemProfile | undefined,
  labels: { classLevel: string; image: string },
): CardChange[] {
  const template = getTemplate(profile, PLAYER_CHARACTER);
  const changes: CardChange[] = [];
  if ((card.character.classLevel ?? '') !== (entry.pc?.classLevel ?? ''))
    changes.push({ key: 'classLevel', label: labels.classLevel });
  for (const key of cardBlockKeys(template)) {
    const def = template?.blocks.find((b) => b.key === key);
    const incoming = card.character.blocks[key];
    if (!def || !incoming || incoming.kind !== def.kind) continue;
    if (!same(blockValueFor({ [key]: incoming }, def), blockValueFor(entry.blocks, def))) {
      changes.push({ key: `block:${key}`, label: def.label });
    }
  }
  if (card.character.image && card.character.image.path !== entry.image?.path)
    changes.push({ key: 'image', label: labels.image });
  return changes;
}

/** The player character that most likely belongs to the card: same origin, then the same name. */
export function suggestCharacter<T extends Pick<Entry, 'id' | 'name'>>(card: CharacterCardFile, characters: T[]): T | undefined {
  const { originId, name } = card.character;
  if (originId) {
    const byOrigin = characters.find((c) => c.id === originId);
    if (byOrigin) return byOrigin;
  }
  const wanted = name.trim().toLocaleLowerCase();
  return characters.find((c) => c.name.trim().toLocaleLowerCase() === wanted);
}

/**
 * X6, game master side: takes the chosen fields of the card into a player character.
 * GM note, history, status, texts and tags stay untouched.
 */
export async function applyCharacterCard(entryId: Id, card: CharacterCardFile, keys: readonly string[]): Promise<void> {
  const record = await db.entries.get(entryId);
  if (!record) throw new Error(`Entry ${entryId} not found`);
  const patch: EntryPatch = {};
  const blocks: BlockValues = {};
  for (const key of keys) {
    if (key === 'classLevel') patch.pc = { classLevel: card.character.classLevel };
    else if (key === 'image' && card.character.image) patch.image = card.character.image;
    else if (key.startsWith('block:')) {
      const blockKey = key.slice('block:'.length);
      const value = card.character.blocks[blockKey];
      if (value) blocks[blockKey] = value;
    }
  }
  if (Object.keys(blocks).length > 0) patch.blocks = blocks;
  if (Object.keys(patch).length > 0) await updateEntry(entryId, patch);
}

/** X6: a card for a character the game master does not have yet becomes a new player character. */
export async function createFromCharacterCard(campaignId: Id, card: CharacterCardFile, withImage: boolean): Promise<Entry> {
  const profile = getProfile(card.profile.id);
  const entry = buildEntry(profile, { type: PLAYER_CHARACTER, name: card.character.name || '?' });
  entry.blocks = { ...entry.blocks, ...card.character.blocks };
  entry.pc = {
    quickStats: [],
    goals: '',
    ...entry.pc,
    playerName: card.character.playerName,
    classLevel: card.character.classLevel,
  };
  if (withImage && card.character.image) entry.image = card.character.image;
  await saving(() => db.entries.add(toRecord(entry, campaignId)));
  return fromRecord(toRecord(entry, campaignId));
}
