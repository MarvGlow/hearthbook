import { describe, expect, it } from 'vitest';
import { HearthbookDatabase } from './database';

describe('database', () => {
  it('opens with all tables from the data model, empty', async () => {
    const db = new HearthbookDatabase('test-empty');
    await db.open();
    expect(db.tables.map((t) => t.name).sort()).toEqual(
      ['campaigns', 'entries', 'handles', 'libraries', 'media', 'profiles', 'sessions', 'settings'].sort(),
    );
    for (const table of db.tables) {
      expect(await table.count(), table.name).toBe(0);
    }
    db.close();
    await db.delete();
  });

  it('indexes entries by campaign, type, name, archived, tags and links', () => {
    const db = new HearthbookDatabase('test-indexes');
    const schema = db.entries.schema;
    expect(schema.indexes.map((i) => i.name).sort()).toEqual(['[campaignId+archived]', 'archived', 'campaignId', 'linkIds', 'name', 'tags', 'type']);
    expect(schema.idxByName.tags?.multi).toBe(true);
    expect(schema.idxByName.linkIds?.multi).toBe(true);
  });
});
