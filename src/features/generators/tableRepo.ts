import { db } from '../../core/db/database';
import { newId, nowIso } from '../../core/model/ids';
import type { Id, RandomTable } from '../../core/model/types';
import {
  isProfileTable,
  remapTableRefs,
  unlinkTable,
  withReferenced,
  type TableLookup,
} from '../../core/tables/tables';
import { saving } from '../../core/ui/saveStatus';
import { ensureLibrary } from '../library/libraryRepo';

/** Where own tables live (ZG1). */
export type TableHome = { kind: 'campaign'; campaignId: Id } | { kind: 'library'; profileId: string };

/** Reads the tables of a campaign or library, lets `change` make a new list and writes it back in one transaction. */
async function mutateTables(home: TableHome, change: (tables: RandomTable[]) => RandomTable[]): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, db.libraries, async () => {
      const now = nowIso();
      if (home.kind === 'campaign') {
        const campaign = await db.campaigns.get(home.campaignId);
        if (!campaign) throw new Error(`Campaign ${home.campaignId} not found`);
        await db.campaigns.update(campaign.id, { tables: change(campaign.tables ?? []), updatedAt: now });
      } else {
        const library = await ensureLibrary(home.profileId);
        await db.libraries.update(library.id, { tables: change(library.tables ?? []), updatedAt: now });
      }
    }),
  );
}

/** Square brackets mark references while editing, so a name cannot contain them. */
function cleanName(name: string): string {
  return name.replace(/\[/g, '(').replace(/\]/g, ')').trim();
}

export async function createTable(home: TableHome, name: string): Promise<RandomTable> {
  const now = nowIso();
  const table: RandomTable = { id: newId(), name: cleanName(name), rows: [], createdAt: now, updatedAt: now };
  await mutateTables(home, (tables) => [...tables, table]);
  return table;
}

export function updateTable(home: TableHome, id: Id, change: (table: RandomTable) => RandomTable): Promise<void> {
  return mutateTables(home, (tables) =>
    tables.map((table) => {
      if (table.id !== id) return table;
      const next = change(table);
      return { ...next, name: cleanName(next.name) || table.name, updatedAt: nowIso() };
    }),
  );
}

/** Deletes a table; tables that pointed to it keep its name as plain text. */
export async function deleteTable(campaignId: Id, profileId: string, table: RandomTable): Promise<void> {
  const without = (tables: RandomTable[]) =>
    tables
      .filter((t) => t.id !== table.id)
      .map((t) => ({ ...t, rows: t.rows.map((r) => ({ ...r, text: unlinkTable(r.text, table.id, table.name) })) }));
  await mutateTables({ kind: 'campaign', campaignId }, without);
  if (await db.libraries.where('profileId').equals(profileId).count()) await mutateTables({ kind: 'library', profileId }, without);
}

/**
 * Copies a table into a campaign or library and returns the copy. A library cannot point into a campaign,
 * so the campaign tables it rolls on come along; one that was copied before is used again.
 */
export async function copyTable(home: TableHome, id: Id, lookup: TableLookup): Promise<RandomTable> {
  const now = nowIso();
  let copy: RandomTable | undefined;
  await mutateTables(home, (tables) => {
    const present = new Set(tables.map((t) => t.id));
    const needed = withReferenced([id], lookup).filter(
      (t) => t.id === id || (home.kind === 'library' && !isProfileTable(t.id) && !present.has(t.id)),
    );
    const map = new Map<Id, Id>();
    const added = needed.filter((t) => {
      const earlier = t.id === id ? undefined : tables.find((x) => x.sourceId === t.id);
      map.set(t.id, earlier?.id ?? newId());
      return !earlier;
    });
    const copies = added.map(
      (t): RandomTable => ({
        ...t,
        id: map.get(t.id) as Id,
        rows: t.rows.map((r) => ({ ...r, id: newId(), text: remapTableRefs(r.text, map) })),
        sourceId: t.id,
        createdAt: now,
        updatedAt: now,
      }),
    );
    copy = copies.find((t) => t.sourceId === id);
    return [...tables, ...copies];
  });
  if (!copy) throw new Error(`Table ${id} not found`);
  return copy;
}

/** Tables from a file: hand-edited ones only lose what is not usable. */
export function normalizeTables(value: unknown): RandomTable[] {
  if (!Array.isArray(value)) return [];
  const now = nowIso();
  return value
    .filter((t): t is Partial<RandomTable> & { id: Id } => typeof t === 'object' && t !== null && typeof t.id === 'string')
    .map((t) => ({
      ...t,
      name: cleanName(String(t.name ?? '')) || '?',
      rows: (Array.isArray(t.rows) ? t.rows : [])
        .filter((r) => typeof r?.text === 'string')
        .map((r) => ({ ...r, id: r.id ?? newId() })),
      createdAt: t.createdAt ?? now,
      updatedAt: t.updatedAt ?? now,
    }));
}

/** Adds tables from a file to a library; the newer version of a table wins. */
export async function mergeLibraryTables(profileId: string, incoming: unknown): Promise<{ added: number; updated: number }> {
  const result = { added: 0, updated: 0 };
  const tables = normalizeTables(incoming);
  if (tables.length === 0) return result;
  await mutateTables({ kind: 'library', profileId }, (existing) => {
    const byId = new Map(existing.map((t) => [t.id, t]));
    for (const table of tables) {
      const mine = byId.get(table.id);
      if (mine && mine.updatedAt >= table.updatedAt) continue;
      byId.set(table.id, table);
      if (mine) result.updated++;
      else result.added++;
    }
    return [...byId.values()];
  });
  return result;
}
