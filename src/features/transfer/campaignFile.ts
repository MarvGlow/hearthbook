import { db } from '../../core/db/database';
import type { EntryRecord, SessionRecord } from '../../core/db/types';
import { FILE_FORMAT_VERSION, FILE_FORMATS, type FileFormat } from '../../core/db/format';
import { upgradeFile } from '../../core/db/upgrade';
import { remapLinks, toRichText } from '../../core/links/richText';
import { newId, nowIso } from '../../core/model/ids';
import type { Campaign, CampaignMap, Entry, Id, MediaRef, MusicScene, RandomTable, Session } from '../../core/model/types';
import { getProfile } from '../../core/profiles/registry';
import { saving } from '../../core/ui/saveStatus';
import { fromCampaignRecord, toCampaignRecord } from '../campaigns/campaignRepo';
import { fromRecord, toRecord } from '../entries/entryRepo';
import { emptyRecap } from '../sessions/sessionRepo';
import { ensureLibrary, libraryIdFor } from '../library/libraryRepo';
import { normalizePartyBase, remapPartyBase } from '../party/partyBase';
import { normalizeBoard, remapBoard } from '../../core/board/board';
import { mapMedia, normalizeMaps, remapMaps } from '../../core/maps/maps';
import { isGameDate, normalizeCalendar } from '../../core/calendar/calendar';
import { normalizeEvents, remapEvents } from '../../core/timeline/timeline';
import { musicMedia, normalizeMusic } from '../../core/music/music';
import { referencedTables, withReferenced } from '../../core/tables/tables';
import { mergeLibraryTables, normalizeTables } from '../generators/tableRepo';

export const APP_LABEL = 'Hearthbook 0.1';

/** Library entries that a campaign references, carried along so the campaign is complete on another device. */
export interface CarriedLibraryEntry extends Entry {
  libraryId: Id;
}

export interface CampaignFile {
  format: typeof FILE_FORMATS.campaign;
  formatVersion: number;
  app: string;
  profile: { id: string; version: string };
  campaign: Campaign;
  entries: Entry[];
  sessions: Session[];
  libraryEntries: CarriedLibraryEntry[];
  /** Stage 6: library tables the campaign's own tables roll on. */
  libraryTables?: RandomTable[];
  media: MediaRef[];
}

export function usedMedia(entries: Entry[], maps: CampaignMap[] = [], music: MusicScene[] = []): MediaRef[] {
  const byPath = new Map<string, MediaRef>();
  for (const entry of entries) {
    for (const ref of [entry.image, ...entry.gallery]) if (ref && !byPath.has(ref.path)) byPath.set(ref.path, ref);
  }
  for (const ref of [...mapMedia(maps), ...musicMedia(music)]) if (!byPath.has(ref.path)) byPath.set(ref.path, ref);
  return [...byPath.values()];
}

/** X1: the campaign as one JSON file (data only, no media). */
export async function buildCampaignFile(campaignId: Id): Promise<CampaignFile> {
  const record = await db.campaigns.get(campaignId);
  if (!record) throw new Error(`Campaign ${campaignId} not found`);
  const entryRecords = await db.entries.where('campaignId').equals(campaignId).toArray();
  entryRecords.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name));
  const entries = entryRecords.map(fromRecord);
  const referenced = entries.flatMap((e) => (e.source?.mode === 'reference' ? [e.source.entryId] : []));
  const libraryRecords = (await db.entries.bulkGet(referenced)).filter((r): r is EntryRecord => r !== undefined);
  const libraryEntries = libraryRecords.map((r) => ({ ...fromRecord(r), libraryId: r.campaignId }));
  const sessionRecords = await db.sessions.where('campaignId').equals(campaignId).toArray();
  const sessions = sessionsForFile(sessionRecords);
  const profile = getProfile(record.profileId);
  const libraryTables = (await db.libraries.get(libraryIdFor(record.profileId)))?.tables ?? [];
  const carriedTables = withReferenced((record.tables ?? []).flatMap(referencedTables), (id) =>
    libraryTables.find((t) => t.id === id),
  );
  return {
    format: FILE_FORMATS.campaign,
    formatVersion: FILE_FORMAT_VERSION,
    app: APP_LABEL,
    profile: { id: record.profileId, version: profile?.version ?? '0' },
    campaign: fromCampaignRecord(record, entries.map((e) => e.id), sessions.map((x) => x.id)),
    entries,
    sessions,
    libraryEntries,
    ...(carriedTables.length ? { libraryTables: carriedTables } : {}),
    media: usedMedia([...entries, ...libraryEntries], record.maps, record.music),
  };
}

/**
 * Sessions as they go into a file, by number. Situation, current scene and a running combat are
 * session state at the table: they are only kept for the newest session (DATENMODELL.md, "Sitzungen").
 */
export function sessionsForFile(records: SessionRecord[]): Session[] {
  const sorted = [...records].sort((a, b) => a.number - b.number);
  return sorted.map((record, index) => {
    const { campaignId: _campaign, ...session } = record;
    if (index === sorted.length - 1) return session;
    const { situationNote: _situation, currentSceneId: _scene, combat: _combat, ...closed } = session;
    return closed;
  });
}

export function serialize(file: unknown): string {
  return JSON.stringify(file, null, 2);
}

export type FileProblem =
  | { code: 'invalidJson' }
  | { code: 'wrongFormat'; expected: string; found?: string }
  | { code: 'newerVersion'; version: number }
  | { code: 'olderVersion'; version: number }
  | { code: 'missingProfile'; profileId: string };

/** `upgradedFrom`: the file had an older format version and was upgraded on reading (X8). */
export type ParseResult<T> = { ok: true; file: T; upgradedFrom?: number } | { ok: false; problem: FileProblem };

/**
 * X7: checks format, format version and profile before anything is imported.
 * X8: an older format version is upgraded step by step to the current one.
 */
export function checkFile<T>(text: string, expected: FileFormat): ParseResult<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, problem: { code: 'invalidJson' } };
  }
  const value = raw as { format?: unknown; formatVersion?: unknown; profile?: { id?: unknown } };
  if (!value || typeof value !== 'object' || value.format !== expected) {
    return {
      ok: false,
      problem: { code: 'wrongFormat', expected, found: typeof value?.format === 'string' ? value.format : undefined },
    };
  }
  const version = typeof value.formatVersion === 'number' ? value.formatVersion : NaN;
  if (!(version <= FILE_FORMAT_VERSION)) return { ok: false, problem: { code: 'newerVersion', version } };
  const upgraded = upgradeFile(raw as Record<string, unknown>, expected);
  if (!upgraded.ok) return { ok: false, problem: { code: 'olderVersion', version } };
  const profileId = typeof value.profile?.id === 'string' ? value.profile.id : '';
  if (!getProfile(profileId)) return { ok: false, problem: { code: 'missingProfile', profileId } };
  const file = upgraded.file as T;
  return version < FILE_FORMAT_VERSION ? { ok: true, file, upgradedFrom: version } : { ok: true, file };
}

export const parseCampaignFile = (text: string) => checkFile<CampaignFile>(text, FILE_FORMATS.campaign);

function normalizeEntry(entry: Entry): Entry {
  // Tolerate hand-edited files: missing lists and texts become empty.
  const body = entry.body?.text !== undefined ? toRichText(entry.body.text) : toRichText('');
  return {
    ...entry,
    tags: entry.tags ?? [],
    summary: entry.summary ?? '',
    body,
    gmNote: entry.gmNote ?? '',
    gallery: entry.gallery ?? [],
    blocks: entry.blocks ?? {},
    history: entry.history ?? [],
    archived: entry.archived === true,
  };
}

function normalizeSession(session: Session): Session {
  const now = nowIso();
  const { gameDate, gameDateEnd, ...rest } = session;
  return {
    ...rest,
    ...(isGameDate(gameDate) ? { gameDate } : {}),
    ...(isGameDate(gameDateEnd) ? { gameDateEnd } : {}),
    scenes: (session.scenes ?? []).map((scene) => ({
      ...scene,
      title: scene.title ?? '',
      plan: toRichText(scene.plan?.text ?? ''),
      pinnedEntryIds: scene.pinnedEntryIds ?? [],
    })),
    liveNotes: (session.liveNotes ?? []).map((note) => ({
      ...note,
      text: toRichText(note.text?.text ?? ''),
      state: note.state ?? 'open',
    })),
    combats: session.combats ?? [],
    recap: { ...emptyRecap(), ...session.recap, nextTodos: session.recap?.nextTodos ?? [] },
    createdAt: session.createdAt ?? now,
    updatedAt: session.updatedAt ?? now,
  };
}

function remapKeys<T>(record: Record<Id, T>, map: (id: Id) => Id): Record<Id, T> {
  return Object.fromEntries(Object.entries(record).map(([id, value]) => [map(id), value]));
}

/** Rewrites entry and session ids inside sessions (for "import as copy"). */
export function remapSessions(sessions: Session[], entryMap: ReadonlyMap<Id, Id>): { sessions: Session[]; map: Map<Id, Id> } {
  const map = new Map<Id, Id>();
  for (const s of sessions) map.set(s.id, newId());
  const entryId = (id: Id) => entryMap.get(id) ?? id;
  return {
    map,
    sessions: sessions.map((s) => ({
      ...s,
      id: map.get(s.id) ?? s.id,
      scenes: s.scenes.map((scene) => ({
        ...scene,
        plan: toRichText(remapLinks(scene.plan.text, entryMap)),
        pinnedEntryIds: scene.pinnedEntryIds.map(entryId),
        ...(scene.foeCounts ? { foeCounts: remapKeys(scene.foeCounts, entryId) } : {}),
        ...(scene.foeAdjustments ? { foeAdjustments: remapKeys(scene.foeAdjustments, entryId) } : {}),
      })),
      liveNotes: s.liveNotes.map((note) => ({ ...note, text: toRichText(remapLinks(note.text.text, entryMap)) })),
      recap: { ...s.recap, nextTodos: s.recap.nextTodos.map((todo) => ({ ...todo, text: remapLinks(todo.text, entryMap) })) },
    })),
  };
}

/** Gives every entry a new id and rewrites all links to match (for "import as copy"). */
export function remapEntries(entries: Entry[]): { entries: Entry[]; map: Map<Id, Id> } {
  const map = new Map<Id, Id>();
  const remapped = entries.map((e) => {
    const id = newId();
    map.set(e.id, id);
    return { ...e, id };
  });
  return {
    map,
    entries: remapped.map((e) => ({
      ...e,
      summary: remapLinks(e.summary, map),
      body: toRichText(remapLinks(e.body.text, map)),
      gmNote: remapLinks(e.gmNote, map),
    })),
  };
}

export type ImportMode = 'replace' | 'copy';

export async function campaignExists(id: Id): Promise<boolean> {
  return (await db.campaigns.get(id)) !== undefined;
}

/**
 * Imports a campaign file. "replace" overwrites a campaign with the same id on this device;
 * "copy" gives the campaign and all entries new ids. Returns the campaign id.
 */
export async function importCampaignFile(file: CampaignFile, mode: ImportMode = 'replace'): Promise<Id> {
  let campaign = { ...file.campaign };
  let entries = file.entries.map(normalizeEntry);
  let sessions = (Array.isArray(file.sessions) ? file.sessions : []).map(normalizeSession);
  if (mode === 'copy') {
    campaign = { ...campaign, id: newId(), name: `${campaign.name} (2)` };
    const remapped = remapEntries(entries);
    const remappedSessions = remapSessions(sessions, remapped.map);
    sessions = remappedSessions.sessions;
    const sessionId = (id: Id) => remappedSessions.map.get(id) ?? id;
    entries = remapped.entries.map((e) => ({
      ...e,
      history: e.history.map((h) => ({ ...h, sessionId: sessionId(h.sessionId), text: remapLinks(h.text, remapped.map) })),
    }));
    campaign = {
      ...campaign,
      ...(campaign.maps ? { maps: remapMaps(normalizeMaps(campaign.maps), remapped.map) } : {}),
      ...(campaign.board ? { board: remapBoard(normalizeBoard(campaign.board), remapped.map) } : {}),
      ...(campaign.events ? { events: remapEvents(normalizeEvents(campaign.events), remapped.map) } : {}),
      ...(campaign.partyBase ? { partyBase: remapPartyBase(normalizePartyBase(campaign.partyBase), remapped.map) } : {}),
      openThreads: (campaign.openThreads ?? []).map((th) =>
        th.createdInSession ? { ...th, createdInSession: sessionId(th.createdInSession) } : th,
      ),
    };
  }
  const now = nowIso();
  await saving(() =>
    db.transaction('rw', [db.campaigns, db.entries, db.sessions, db.libraries, db.media], async () => {
      if (mode === 'replace') {
        await db.entries.where('campaignId').equals(campaign.id).delete();
        await db.sessions.where('campaignId').equals(campaign.id).delete();
      }
      // Carried library entries: add them unless this device has a newer version.
      for (const carried of file.libraryEntries ?? []) {
        const { libraryId: _library, ...entry } = carried;
        const library = await ensureLibrary(file.profile.id);
        const existing = await db.entries.get(entry.id);
        if (!existing || existing.updatedAt < entry.updatedAt) {
          await db.entries.put(toRecord(normalizeEntry(entry), library.id));
        }
      }
      await mergeLibraryTables(file.profile.id, file.libraryTables);
      await db.campaigns.put({
        ...toCampaignRecord({ ...campaign, archived: campaign.archived === true }),
        ...(campaign.maps ? { maps: normalizeMaps(campaign.maps) } : {}),
        ...(campaign.board ? { board: normalizeBoard(campaign.board) } : {}),
        ...(campaign.music ? { music: normalizeMusic(campaign.music) } : {}),
        ...(campaign.calendar ? { calendar: normalizeCalendar(campaign.calendar) } : {}),
        ...(campaign.events ? { events: normalizeEvents(campaign.events) } : {}),
        ...(campaign.tables ? { tables: normalizeTables(campaign.tables) } : {}),
        ...(campaign.partyBase ? { partyBase: normalizePartyBase(campaign.partyBase) } : {}),
        openThreads: campaign.openThreads ?? [],
        settings: campaign.settings ?? { libraryIds: [] },
        lastOpenedAt: campaign.lastOpenedAt,
        updatedAt: campaign.updatedAt ?? now,
      });
      await db.entries.bulkPut(entries.map((e) => toRecord(e, campaign.id)));
      await db.sessions.bulkPut(sessions.map((x) => ({ ...x, campaignId: campaign.id })));
    }),
  );
  return campaign.id;
}
