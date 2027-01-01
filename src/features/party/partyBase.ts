import { db } from '../../core/db/database';
import { remapLinks } from '../../core/links/richText';
import { newId } from '../../core/model/ids';
import type { Id, PartyBase, PartyProject } from '../../core/model/types';
import { updateCampaign } from '../campaigns/campaignRepo';

/** Home and projects of the party (player mode, Wilderfeast: Bau). Stored in the campaign. */

export const emptyPartyBase = (): PartyBase => ({ name: '', text: '', extensions: '', projects: [] });

const text = (value: unknown) => (typeof value === 'string' ? value : '');
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0);

/** Tolerates hand-edited campaign files. */
export function normalizePartyBase(raw: unknown): PartyBase {
  const base = (raw ?? {}) as Partial<Record<keyof PartyBase, unknown>>;
  const projects = (Array.isArray(base.projects) ? base.projects : []) as Partial<Record<keyof PartyProject, unknown>>[];
  return {
    name: text(base.name),
    text: text(base.text),
    extensions: text(base.extensions),
    projects: projects
      .filter((p) => typeof p === 'object' && p !== null)
      .map((p) => ({
        id: text(p.id) || newId(),
        name: text(p.name),
        progress: count(p.progress),
        target: count(p.target),
        note: text(p.note),
        done: p.done === true,
      })),
  };
}

export function remapPartyBase(base: PartyBase, map: ReadonlyMap<Id, Id>): PartyBase {
  return {
    ...base,
    text: remapLinks(base.text, map),
    extensions: remapLinks(base.extensions, map),
    projects: base.projects.map((p) => ({ ...p, note: remapLinks(p.note, map) })),
  };
}

async function change(campaignId: Id, fn: (base: PartyBase) => PartyBase): Promise<void> {
  const record = await db.campaigns.get(campaignId);
  if (!record) return;
  await updateCampaign(campaignId, { partyBase: fn(normalizePartyBase(record.partyBase)) });
}

export function updatePartyBase(campaignId: Id, patch: Partial<Omit<PartyBase, 'projects'>>): Promise<void> {
  return change(campaignId, (base) => ({ ...base, ...patch }));
}

export function addProject(campaignId: Id, name: string, target: number): Promise<void> {
  const project: PartyProject = { id: newId(), name: name.trim(), progress: 0, target: count(target), note: '', done: false };
  return change(campaignId, (base) => ({ ...base, projects: [...base.projects, project] }));
}

/** `null` removes the project. */
export function updateProject(campaignId: Id, id: Id, patch: Partial<Omit<PartyProject, 'id'>> | null): Promise<void> {
  return change(campaignId, (base) => ({
    ...base,
    projects: patch
      ? base.projects.map((p) => (p.id === id ? { ...p, ...patch, progress: count(patch.progress ?? p.progress), target: count(patch.target ?? p.target) } : p))
      : base.projects.filter((p) => p.id !== id),
  }));
}
