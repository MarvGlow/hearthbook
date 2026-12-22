import { db } from '../../core/db/database';
import type { EntryRecord, SessionRecord } from '../../core/db/types';
import { toRichText } from '../../core/links/richText';
import { newId, nowIso } from '../../core/model/ids';
import type { HistoryItem, Id, LiveNote, Recap, Scene, Session, Todo } from '../../core/model/types';
import { saving } from '../../core/ui/saveStatus';

export const emptyRecap = (): Recap => ({ previously: '', rewards: '', timeText: '', nextTodos: [] });

export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function buildScene(title: string): Scene {
  return { id: newId(), title: title.trim(), plan: toRichText(''), pinnedEntryIds: [] };
}

/** P1: a new session gets the next number and today's date. */
export async function createSession(campaignId: Id): Promise<SessionRecord> {
  return saving(() =>
    db.transaction('rw', db.sessions, async () => {
      const existing = await db.sessions.where('campaignId').equals(campaignId).toArray();
      const number = existing.reduce((max, s) => Math.max(max, s.number), 0) + 1;
      const now = nowIso();
      const record: SessionRecord = {
        id: newId(),
        campaignId,
        number,
        date: today(),
        scenes: [],
        liveNotes: [],
        combats: [],
        recap: emptyRecap(),
        createdAt: now,
        updatedAt: now,
      };
      await db.sessions.add(record);
      return record;
    }),
  );
}

/** Reads a session, lets `change` edit a copy and writes it back in one transaction. */
export async function mutateSession(id: Id, change: (session: SessionRecord) => void): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.sessions, async () => {
      const record = await db.sessions.get(id);
      if (!record) throw new Error(`Session ${id} not found`);
      const copy = structuredClone(record);
      change(copy);
      copy.updatedAt = nowIso();
      await db.sessions.put(copy);
    }),
  );
}

export function updateSession(id: Id, patch: Partial<Pick<Session, 'date' | 'title' | 'situationNote'>>): Promise<void> {
  return mutateSession(id, (s) => Object.assign(s, patch));
}

export function deleteSession(id: Id): Promise<void> {
  return saving(async () => {
    await db.sessions.delete(id);
  });
}

function sceneOf(session: SessionRecord, sceneId: Id): Scene {
  const scene = session.scenes.find((s) => s.id === sceneId);
  if (!scene) throw new Error(`Scene ${sceneId} not found`);
  return scene;
}

// --- Scenes (P2–P4) ---

export async function addScene(sessionId: Id, title: string): Promise<Scene> {
  const scene = buildScene(title);
  await mutateSession(sessionId, (s) => {
    s.scenes.push(scene);
  });
  return scene;
}

export function renameScene(sessionId: Id, sceneId: Id, title: string): Promise<void> {
  const trimmed = title.trim();
  if (!trimmed) return Promise.resolve();
  return mutateSession(sessionId, (s) => {
    sceneOf(s, sceneId).title = trimmed;
  });
}

/** Moves a scene one place up (-1) or down (+1). */
export function moveScene(sessionId: Id, sceneId: Id, by: -1 | 1): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const from = s.scenes.findIndex((x) => x.id === sceneId);
    const to = from + by;
    if (from < 0 || to < 0 || to >= s.scenes.length) return;
    const [scene] = s.scenes.splice(from, 1);
    if (scene) s.scenes.splice(to, 0, scene);
  });
}

/** Deletes a scene; its live notes stay in the session (they may already be taken over). */
export function deleteScene(sessionId: Id, sceneId: Id): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.scenes = s.scenes.filter((x) => x.id !== sceneId);
    if (s.currentSceneId === sceneId) s.currentSceneId = s.scenes[0]?.id;
  });
}

export function setScenePlan(sessionId: Id, sceneId: Id, text: string): Promise<void> {
  return mutateSession(sessionId, (s) => {
    sceneOf(s, sceneId).plan = toRichText(text);
  });
}

export function pinEntry(sessionId: Id, sceneId: Id, entryId: Id): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const scene = sceneOf(s, sceneId);
    if (!scene.pinnedEntryIds.includes(entryId)) scene.pinnedEntryIds.push(entryId);
  });
}

export function unpinEntry(sessionId: Id, sceneId: Id, entryId: Id): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const scene = sceneOf(s, sceneId);
    scene.pinnedEntryIds = scene.pinnedEntryIds.filter((id) => id !== entryId);
  });
}

/** How many of a pinned creature the encounter of a scene has (encounter helper, stage 3). */
export function setFoeCount(sessionId: Id, sceneId: Id, entryId: Id, count: number): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const scene = sceneOf(s, sceneId);
    const n = Math.max(0, Math.min(99, Math.floor(count)));
    // 1 is the default and is not stored.
    const counts = Object.fromEntries(Object.entries(scene.foeCounts ?? {}).filter(([id]) => id !== entryId));
    if (n !== 1) counts[entryId] = n;
    if (Object.keys(counts).length) scene.foeCounts = counts;
    else delete scene.foeCounts;
  });
}

/** Encounter helper PF2e: a pinned creature counts as elite (+1), weak (−1) or normal (0). */
export function setFoeAdjustment(sessionId: Id, sceneId: Id, entryId: Id, adjustment: -1 | 0 | 1): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const scene = sceneOf(s, sceneId);
    const rest = Object.fromEntries(Object.entries(scene.foeAdjustments ?? {}).filter(([id]) => id !== entryId));
    const next: Record<Id, -1 | 1> = rest as Record<Id, -1 | 1>;
    if (adjustment !== 0) next[entryId] = adjustment;
    if (Object.keys(next).length) scene.foeAdjustments = next;
    else delete scene.foeAdjustments;
  });
}

// --- At the table (T1, T2) ---

/** Switches the scene at the table; the first visit marks the scene as played (N4). */
export function setCurrentScene(sessionId: Id, sceneId: Id): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const scene = sceneOf(s, sceneId);
    s.currentSceneId = sceneId;
    scene.playedAt ??= nowIso();
  });
}

export async function addLiveNote(sessionId: Id, sceneId: Id, text: string): Promise<LiveNote | null> {
  if (!text.trim()) return null;
  const note: LiveNote = { id: newId(), sceneId, at: nowIso(), text: toRichText(text.trim()), state: 'open' };
  await mutateSession(sessionId, (s) => {
    s.liveNotes.push(note);
    const scene = s.scenes.find((x) => x.id === sceneId);
    if (scene) scene.playedAt ??= note.at;
  });
  return note;
}

/** Deletes a live note and returns a function that puts it back in its place. */
export async function deleteLiveNote(sessionId: Id, noteId: Id): Promise<() => Promise<void>> {
  let removed: LiveNote | undefined;
  let index = -1;
  await mutateSession(sessionId, (s) => {
    index = s.liveNotes.findIndex((n) => n.id === noteId);
    removed = s.liveNotes[index];
    s.liveNotes = s.liveNotes.filter((n) => n.id !== noteId);
  });
  return () =>
    mutateSession(sessionId, (s) => {
      if (removed && !s.liveNotes.some((n) => n.id === noteId)) s.liveNotes.splice(index, 0, removed);
    });
}

// --- Recap (N1–N7) ---

export function updateRecap(sessionId: Id, patch: Partial<Omit<Recap, 'nextTodos'>>): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.recap = { ...s.recap, ...patch };
  });
}

export function setTodos(sessionId: Id, change: (todos: Todo[]) => Todo[]): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.recap = { ...s.recap, nextTodos: change(s.recap.nextTodos) };
  });
}

export interface NoteGroup {
  /** Linked entry the notes are about; undefined for "Setting & Sonstiges". */
  entryId?: Id;
  notes: LiveNote[];
}

/**
 * N2: live notes grouped by the entry they are about (their first link), in order of first note.
 * Notes without a link come first, under "Setting & Sonstiges".
 */
export function groupNotes(notes: LiveNote[], exists: (id: Id) => boolean = () => true): NoteGroup[] {
  const loose: LiveNote[] = [];
  const groups = new Map<Id, LiveNote[]>();
  for (const note of [...notes].sort((a, b) => a.at.localeCompare(b.at))) {
    const subject = note.text.links.find(exists);
    if (!subject) loose.push(note);
    else groups.set(subject, [...(groups.get(subject) ?? []), note]);
  }
  const out: NoteGroup[] = [...groups.entries()].map(([entryId, list]) => ({ entryId, notes: list }));
  return loose.length ? [{ notes: loose }, ...out] : out;
}

/**
 * N3: takes a live note over into the history of `entryId` (optionally with a status).
 * Without an entry ("Setting & Sonstiges") the note is only marked as taken over.
 */
export async function acceptNote(sessionId: Id, noteId: Id, entryId?: Id, status?: string): Promise<void> {
  await saving(() =>
    db.transaction('rw', [db.sessions, db.entries], async () => {
      const session = await db.sessions.get(sessionId);
      const note = session?.liveNotes.find((n) => n.id === noteId);
      if (!session || !note) throw new Error(`Live note ${noteId} not found`);
      const now = nowIso();
      if (entryId) {
        const entry = await db.entries.get(entryId);
        if (entry) {
          const trimmed = status?.trim();
          const item: HistoryItem = {
            sessionId,
            sceneId: note.sceneId,
            text: note.text.text,
            at: now,
            liveNoteId: note.id,
            ...(trimmed ? { status: trimmed } : {}),
          };
          const next: EntryRecord = {
            ...entry,
            history: [...entry.history.filter((h) => h.liveNoteId !== note.id), item],
            updatedAt: now,
          };
          if (trimmed) next.status = trimmed;
          await db.entries.put(next);
        }
      }
      await db.sessions.put({
        ...session,
        liveNotes: session.liveNotes.map((n) => (n.id === noteId ? { ...n, state: 'accepted' } : n)),
        updatedAt: now,
      });
    }),
  );
}

/** N2: rejecting changes no entry. */
export function rejectNote(sessionId: Id, noteId: Id): Promise<void> {
  return mutateSession(sessionId, (s) => {
    const note = s.liveNotes.find((n) => n.id === noteId);
    if (note) note.state = 'rejected';
  });
}

/**
 * Puts a note back to "open". A taken-over note is removed from every entry's history again;
 * a status it set falls back to the last status left in the history.
 */
export async function reopenNote(sessionId: Id, noteId: Id): Promise<void> {
  await saving(() =>
    db.transaction('rw', [db.sessions, db.entries], async () => {
      const session = await db.sessions.get(sessionId);
      if (!session) return;
      const now = nowIso();
      const entries = await db.entries.filter((e) => e.history.some((h) => h.liveNoteId === noteId)).toArray();
      for (const entry of entries) {
        const removed = entry.history.find((h) => h.liveNoteId === noteId);
        const history = entry.history.filter((h) => h.liveNoteId !== noteId);
        const next: EntryRecord = { ...entry, history, updatedAt: now };
        if (removed?.status && entry.status === removed.status) {
          const previous = [...history].reverse().find((h) => h.status)?.status;
          if (previous) next.status = previous;
          else delete next.status;
        }
        await db.entries.put(next);
      }
      await db.sessions.put({
        ...session,
        liveNotes: session.liveNotes.map((n) => (n.id === noteId ? { ...n, state: 'open' } : n)),
        updatedAt: now,
      });
    }),
  );
}

// --- Open threads across sessions (N5) ---

export async function addThread(campaignId: Id, text: string, sessionId?: Id): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) return;
      const thread = { id: newId(), text: trimmed, done: false, ...(sessionId ? { createdInSession: sessionId } : {}) };
      await db.campaigns.update(campaignId, { openThreads: [...campaign.openThreads, thread], updatedAt: nowIso() });
    }),
  );
}

export async function updateThread(campaignId: Id, threadId: Id, patch: { done?: boolean; text?: string } | null): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) return;
      const openThreads =
        patch === null
          ? campaign.openThreads.filter((t) => t.id !== threadId)
          : campaign.openThreads.map((t) => (t.id === threadId ? { ...t, ...patch } : t));
      await db.campaigns.update(campaignId, { openThreads, updatedAt: nowIso() });
    }),
  );
}

/** Ids every session part links to: scene plans, pins and live notes (for "Erwähnt in", V4). */
export function sessionMentions(session: Session, id: Id): { sceneId?: Id; kind: 'plan' | 'pin' | 'note'; text?: string }[] {
  const out: { sceneId?: Id; kind: 'plan' | 'pin' | 'note'; text?: string }[] = [];
  for (const scene of session.scenes) {
    if (scene.plan.links.includes(id)) out.push({ sceneId: scene.id, kind: 'plan' });
    if (scene.pinnedEntryIds.includes(id)) out.push({ sceneId: scene.id, kind: 'pin' });
  }
  for (const note of session.liveNotes) {
    if (note.text.links.includes(id)) out.push({ sceneId: note.sceneId, kind: 'note', text: note.text.text });
  }
  return out;
}
