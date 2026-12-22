import { db } from '../../core/db/database';
import type { EntryRecord } from '../../core/db/types';
import { FILE_FORMAT_VERSION, FILE_FORMATS } from '../../core/db/format';
import { extractLinks, remapLinks, toRichText, unlink } from '../../core/links/richText';
import { emptyBoard, mergeBoards, normalizeBoard, remapBoard, toPlayerBoard } from '../../core/board/board';
import { normalizeMaps, remapMaps, toPlayerMap } from '../../core/maps/maps';
import { newId, nowIso } from '../../core/model/ids';
import type { Campaign, Entry, Id } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { playerAccent } from '../../core/theme/tokens';
import { saving } from '../../core/ui/saveStatus';
import { effectiveEntry, fromRecord, toRecord } from '../entries/entryRepo';
import { playerMapPath } from '../maps/mapImages';
import { storeMediaInternally } from '../media/mediaRepo';
import { APP_LABEL, campaignExists, importCampaignFile, usedMedia, type CampaignFile } from './campaignFile';
import { mimeOf, type PackageParse } from './package';

/** Fields of an entry that a later player package may update (never the player's own notes). */
const PACKAGE_FIELDS = ['name', 'type', 'tags', 'summary', 'body', 'image', 'gallery', 'blocks', 'pc'] as const;

/** Entries of a campaign as they are shown: library references merged with their library entry. */
async function effectiveEntries(campaignId: Id): Promise<Entry[]> {
  const records = await db.entries.where('campaignId').equals(campaignId).toArray();
  const referenced = records.flatMap((r) => (r.source?.mode === 'reference' ? [r.source.entryId] : []));
  const library = new Map(
    (await db.entries.bulkGet(referenced)).filter((r): r is EntryRecord => r !== undefined).map((r) => [r.id, r]),
  );
  return records.map((r) => effectiveEntry(r, r.source ? library.get(r.source.entryId) : undefined));
}

/** Rewrites links: chosen entries get their new id, links to entries left out become their name as text. */
function rewrite(text: string, map: ReadonlyMap<Id, Id>, nameOf: (id: Id) => string | undefined): string {
  let out = text;
  for (const id of extractLinks(text)) {
    if (!map.has(id)) out = unlink(out, id, nameOf(id) ?? '');
  }
  return remapLinks(out, map);
}

/**
 * X5: the campaign file inside a player package. Holds only the chosen entries, with new ids;
 * no GM notes, no history, no status, no sessions, no live notes, no open threads (DATENMODELL.md, "Paket").
 * Each entry remembers the id it has in the game master's campaign (`originId`), so a character card can
 * find its way back and a later package can update the player's copy.
 * Maps (stage 7) come as flat pictures under `playerMapPath`; the caller renders them.
 * The relation board (stage 8) comes only on request, with the chosen entries and the relations between them.
 */
export async function buildPlayerPackageFile(
  campaignId: Id,
  chosenIds: readonly Id[],
  mapIds: readonly Id[] = [],
  withBoard = false,
): Promise<CampaignFile> {
  const record = await db.campaigns.get(campaignId);
  if (!record) throw new Error(`Campaign ${campaignId} not found`);
  const all = await effectiveEntries(campaignId);
  const names = new Map(all.map((e) => [e.id, e.name]));
  const chosenSet = new Set(chosenIds);
  const chosen = all
    .filter((e) => chosenSet.has(e.id) && !e.archived)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name));
  const map = new Map(chosen.map((e) => [e.id, newId()]));
  const nameOf = (id: Id) => names.get(id);
  const now = nowIso();
  const entries: Entry[] = chosen.map((e) => {
    const { source: _source, status: _status, ...rest } = e;
    return {
      ...rest,
      id: map.get(e.id) ?? newId(),
      originId: e.id,
      summary: rewrite(e.summary, map, nameOf),
      body: toRichText(rewrite(e.body.text, map, nameOf)),
      gmNote: '',
      history: [],
      archived: false,
      blocks: structuredClone(e.blocks),
      createdAt: now,
      updatedAt: now,
    };
  });
  const maps = (record.maps ?? [])
    .filter((m) => mapIds.includes(m.id))
    .map((m) =>
      toPlayerMap(m, { path: playerMapPath(m.id), kind: 'map', width: m.width, height: m.height }, map, nameOf),
    );
  const board = withBoard && record.board ? toPlayerBoard(record.board, map) : undefined;
  const profile = getProfile(record.profileId);
  const campaign: Campaign = {
    id: newId(),
    name: record.name,
    profileId: record.profileId,
    role: 'player',
    accent: playerAccent.accent,
    createdAt: now,
    updatedAt: now,
    archived: false,
    entryIds: entries.map((e) => e.id),
    sessionIds: [],
    openThreads: [],
    settings: { libraryIds: [] },
    originId: record.id,
    ...(maps.length ? { maps } : {}),
    ...(board?.nodes.length ? { board } : {}),
  };
  return {
    format: FILE_FORMATS.campaign,
    formatVersion: FILE_FORMAT_VERSION,
    app: APP_LABEL,
    profile: { id: record.profileId, version: profile?.version ?? '0' },
    campaign,
    entries,
    sessions: [],
    libraryEntries: [],
    media: usedMedia(entries, maps),
  };
}

type ParsedPackage = Extract<PackageParse, { ok: true }>;

async function storePackageMedia(campaignId: Id, parsed: ParsedPackage): Promise<void> {
  for (const ref of parsed.file.media) {
    const bytes = parsed.media.get(ref.path);
    if (!bytes) continue;
    await storeMediaInternally(campaignId, ref.path, ref.kind, new Blob([bytes as BlobPart], { type: mimeOf(ref.path) }));
  }
}

/** Player campaigns on this device that came from the same game master's campaign. */
export async function playerCampaignsFor(originId: Id | undefined): Promise<{ id: Id; name: string }[]> {
  if (!originId) return [];
  const campaigns = await db.campaigns.filter((c) => c.role === 'player' && c.originId === originId).toArray();
  return campaigns.map((c) => ({ id: c.id, name: c.name }));
}

/** X5, player side: a player package becomes a new player campaign. */
export async function importPlayerPackageAsNew(parsed: ParsedPackage): Promise<Id> {
  const mode = (await campaignExists(parsed.file.campaign.id)) ? 'copy' : 'replace';
  const file: CampaignFile = { ...parsed.file, campaign: { ...parsed.file.campaign, role: 'player' } };
  const campaignId = await importCampaignFile(file, mode);
  if (mode === 'copy') {
    // A copy got a new name with "(2)"; a second import of the same package is still the same campaign for the player.
    await db.campaigns.update(campaignId, { name: parsed.file.campaign.name });
  }
  await storePackageMedia(campaignId, parsed);
  return campaignId;
}

/**
 * X5, player side: adds a later player package to an existing player campaign. Entries the player already has
 * (same `originId`) get the game master's new texts and values; the player's own notes and suspicions
 * (`gmNote`), diary, quests and own relations stay. The player's own character is never overwritten.
 */
export async function mergePlayerPackage(parsed: ParsedPackage, campaignId: Id): Promise<{ added: number; updated: number }> {
  const campaign = await db.campaigns.get(campaignId);
  if (!campaign) throw new Error(`Campaign ${campaignId} not found`);
  const existing = await db.entries.where('campaignId').equals(campaignId).toArray();
  const byOrigin = new Map(existing.filter((e) => e.originId).map((e) => [e.originId as Id, e]));
  // Package id → id in the player's campaign.
  const map = new Map<Id, Id>();
  for (const entry of parsed.file.entries) {
    const mine = entry.originId ? byOrigin.get(entry.originId) : undefined;
    map.set(entry.id, mine?.id ?? newId());
  }
  let added = 0;
  let updated = 0;
  await saving(() =>
    db.transaction('rw', db.entries, db.campaigns, async () => {
      const now = nowIso();
      for (const incoming of parsed.file.entries) {
        const id = map.get(incoming.id) ?? newId();
        const remapped: Entry = {
          ...incoming,
          id,
          summary: remapLinks(incoming.summary ?? '', map),
          body: toRichText(remapLinks(incoming.body?.text ?? '', map)),
          gmNote: '',
          gallery: incoming.gallery ?? [],
          history: [],
          tags: incoming.tags ?? [],
          blocks: incoming.blocks ?? {},
          archived: false,
          updatedAt: now,
        };
        const mine: EntryRecord | undefined = existing.find((e) => e.id === id);
        if (!mine) {
          await db.entries.put(toRecord({ ...remapped, createdAt: now }, campaignId));
          added++;
          continue;
        }
        if (mine.id === campaign.characterId) continue;
        const next = fromRecord(mine);
        for (const key of PACKAGE_FIELDS) Object.assign(next, { [key]: remapped[key] });
        await db.entries.put(toRecord({ ...next, updatedAt: now }, campaignId));
        updated++;
      }
      const maps = [...(campaign.maps ?? [])];
      for (const incoming of remapMaps(normalizeMaps(parsed.file.campaign.maps), map)) {
        const index = maps.findIndex((m) => m.id === incoming.id);
        if (index < 0) {
          maps.push(incoming);
          added++;
        } else {
          maps[index] = incoming;
          updated++;
        }
      }
      const incomingBoard = normalizeBoard(parsed.file.campaign.board);
      let board = campaign.board;
      if (incomingBoard.nodes.length > 0) {
        if (board) updated++;
        else added++;
        board = mergeBoards(board ?? emptyBoard(), remapBoard(incomingBoard, map));
      }
      await db.campaigns.update(campaignId, { updatedAt: now, ...(maps.length ? { maps } : {}), ...(board ? { board } : {}) });
    }),
  );
  await storePackageMedia(campaignId, parsed);
  return { added, updated };
}
