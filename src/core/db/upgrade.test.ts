import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../../test/db';
import { importCampaignFile, parseCampaignFile, type CampaignFile } from '../../features/transfer/campaignFile';
import { parseCharacterCard } from '../../features/transfer/characterCard';
import { parseLibraryFile } from '../../features/transfer/libraryFile';
import { db } from './database';
import { FILE_FORMAT_VERSION } from './format';
import { upgradeFile } from './upgrade';

/** A campaign file as stage 4 wrote it (format 1). Invented data. */
function stage4File() {
  const at = '2026-12-20T10:00:00.000Z';
  const entry = {
    id: 'e-ilva',
    type: 'player-character',
    name: 'Ilva',
    tags: [],
    summary: '',
    body: { text: '', links: [] },
    gmNote: 'Weiß mehr, als sie sagt.',
    gallery: [],
    blocks: {
      hp: { kind: 'resources', items: [{ key: 'hp', current: 18, max: 24 }] },
      inventory: {
        kind: 'counters',
        items: [
          { key: 'c1', label: 'Pfeile', value: 12, max: 20, segments: 20 },
          { key: 'c2', label: 'Seil', value: 1 },
        ],
      },
    },
    history: [],
    archived: false,
    pc: { playerName: 'Anna', classLevel: 'Waldläuferin 3', quickStats: [], goals: '' },
    createdAt: at,
    updatedAt: at,
  };
  return {
    format: 'hearthbook.campaign',
    formatVersion: 1,
    app: 'Hearthbook 0.1',
    profile: { id: 'dnd-2024', version: '1.0.0' },
    campaign: {
      id: 'c-alt',
      name: 'Alte Runde',
      profileId: 'dnd-2024',
      role: 'gm',
      accent: '#e3a94f',
      createdAt: at,
      updatedAt: at,
      archived: false,
      entryIds: ['e-ilva'],
      sessionIds: [],
      openThreads: [],
      settings: { libraryIds: [] },
    },
    entries: [entry],
    sessions: [],
    libraryEntries: [],
    media: [],
  };
}

describe('upgrading older formats (X8)', () => {
  beforeEach(resetDatabase);

  it('upgrades a stage 4 campaign file to the current format', () => {
    const parsed = parseCampaignFile(JSON.stringify(stage4File()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.upgradedFrom).toBe(1);
    expect(parsed.file.formatVersion).toBe(FILE_FORMAT_VERSION);
    const inventory = parsed.file.entries[0]?.blocks.inventory;
    expect(inventory).toEqual({
      kind: 'counters',
      items: [
        { key: 'c1', label: 'Pfeile', value: 12, max: 20 },
        { key: 'c2', label: 'Seil', value: 1 },
      ],
    });
    // Everything else stays as it was.
    expect(parsed.file.entries[0]?.gmNote).toBe('Weiß mehr, als sie sagt.');
    expect(parsed.file.entries[0]?.blocks.hp).toEqual(stage4File().entries[0]?.blocks.hp);
  });

  it('imports the upgraded file like a current one', async () => {
    const parsed = parseCampaignFile(JSON.stringify(stage4File()));
    if (!parsed.ok) throw new Error('not parsed');
    const id = await importCampaignFile(parsed.file as CampaignFile);
    const entry = await db.entries.get('e-ilva');
    expect(id).toBe('c-alt');
    expect(entry?.pc?.classLevel).toBe('Waldläuferin 3');
    const inventory = entry?.blocks.inventory;
    expect(inventory?.kind === 'counters' && inventory.items[0]?.segments).toBeUndefined();
  });

  it('leaves current files alone and refuses versions without a path', () => {
    const current = { ...stage4File(), formatVersion: FILE_FORMAT_VERSION };
    const result = upgradeFile(current, 'hearthbook.campaign');
    expect(result).toEqual({ ok: true, file: current, from: FILE_FORMAT_VERSION });
    expect(parseCampaignFile(JSON.stringify({ ...stage4File(), formatVersion: 0 }))).toEqual({
      ok: false,
      problem: { code: 'olderVersion', version: 0 },
    });
  });

  it('upgrades libraries and character cards as well', () => {
    const entry = stage4File().entries[0];
    const library = parseLibraryFile(
      JSON.stringify({ format: 'hearthbook.library', formatVersion: 1, app: 'x', profile: { id: 'dnd-2024' }, entries: [entry] }),
    );
    expect(library.ok && library.file.entries[0]?.blocks.inventory).toMatchObject({ items: [{ max: 20 }, { value: 1 }] });
    expect(library.ok && JSON.stringify(library.file)).not.toContain('segments');
    const card = parseCharacterCard(
      JSON.stringify({
        format: 'hearthbook.character',
        formatVersion: 1,
        app: 'x',
        profile: { id: 'dnd-2024' },
        character: { name: 'Ilva', playerName: 'Anna', classLevel: 'Waldläuferin 3', blocks: entry?.blocks, image: null },
      }),
    );
    expect(card.ok).toBe(true);
    expect(card.ok && JSON.stringify(card.file.character.blocks)).not.toContain('segments');
  });
});
