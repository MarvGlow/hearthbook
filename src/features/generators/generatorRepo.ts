import { db } from '../../core/db/database';
import type { Entry, Id, TableItemHint } from '../../core/model/types';
import { getTemplate } from '../../core/profiles/registry';
import type { SystemProfile } from '../../core/profiles/types';
import { itemFromResult, type NpcResult } from '../../core/tables/generators';
import { toRichText } from '../../core/links/richText';
import { saving } from '../../core/ui/saveStatus';
import { buildEntry, toRecord } from '../entries/entryRepo';
import { mutateSession } from '../sessions/sessionRepo';

/** Results only ever become new entries; existing ones are never changed (A10). */
async function addEntry(campaignId: Id, entry: Entry): Promise<Entry> {
  await saving(() => db.entries.add(toRecord(entry, campaignId)));
  return entry;
}

/** ZG2: a result becomes a new item; values such as the rarity go where the item template has them. */
export function createItem(campaignId: Id, profile: SystemProfile | undefined, text: string, hint?: TableItemHint): Promise<Entry> {
  const entry = buildEntry(profile, { type: 'item', ...itemFromResult(text, hint) });
  const values = hint?.values ?? {};
  for (const block of Object.values(entry.blocks)) {
    if (block.kind !== 'values') continue;
    for (const item of block.items) item.value = values[item.key] ?? item.value;
  }
  return addEntry(campaignId, entry);
}

/** ZG3: a rolled NPC becomes a new person. Fields the template has no place for go into the text. */
export function createPerson(
  campaignId: Id,
  profile: SystemProfile | undefined,
  npc: NpcResult,
  labelOf: (fieldKey: string) => string,
  fallbackName: string,
): Promise<Entry> {
  const template = getTemplate(profile, 'person');
  const entry = buildEntry(profile, { type: 'person', name: fallbackName });
  const rest: string[] = [];
  for (const field of profile?.generators?.npc?.fields ?? []) {
    const text = npc.values[field.key]?.trim();
    if (!text) continue;
    if (field.target === 'name') entry.name = text;
    else if (field.target === 'summary') entry.summary = text;
    else if (template?.blocks.some((b) => b.key === field.target && b.kind === 'text')) {
      entry.blocks[field.target] = { kind: 'text', value: text };
    } else rest.push(`${labelOf(field.key)}: ${text}`);
  }
  entry.body = toRichText(rest.join('\n'));
  return addEntry(campaignId, entry);
}

/** ZG2: adds a line to "Belohnung" in the recap of a session; what is already there stays. */
export function addReward(sessionId: Id, line: string): Promise<void> {
  return mutateSession(sessionId, (session) => {
    session.recap = { ...session.recap, rewards: [session.recap.rewards.trimEnd(), line].filter(Boolean).join('\n') };
  });
}
