import { useMemo } from 'react';
import type { Id } from '../../core/model/types';
import { useCampaign, type KnownEntry } from '../campaign/CampaignContext';
import type { SessionRecord } from '../../core/db/types';
import type { CampaignMap, Scene, TimelineEvent } from '../../core/model/types';
import { sessionMentions } from '../sessions/sessionRepo';
import { linkIdsOf } from './entryRepo';

/** V4 "Erwähnt in": entries of the campaign that link to `id`. */
export function useBacklinks(id: Id): KnownEntry[] {
  const { entries } = useCampaign();
  return useMemo(
    () => entries.filter((e) => e.id !== id && linkIdsOf(e).includes(id)).sort((a, b) => a.name.localeCompare(b.name)),
    [entries, id],
  );
}

/** V4 "Verknüpft mit": entries this entry links to, in order of appearance. */
export function useOutgoingLinks(entry: KnownEntry | undefined): KnownEntry[] {
  const { byId } = useCampaign();
  return useMemo(() => {
    if (!entry) return [];
    return linkIdsOf(entry)
      .map((id) => byId.get(id))
      .filter((e): e is KnownEntry => e !== undefined);
  }, [entry, byId]);
}

/** V4 "Erwähnt in": maps with a pin for `id`. */
export function useMapMentions(id: Id): CampaignMap[] {
  const { campaign } = useCampaign();
  return (campaign.maps ?? []).filter((map) => map.pins.some((pin) => pin.entryId === id));
}

/** V4 "Erwähnt in": events of the timeline that link to `id`. */
export function useEventMentions(id: Id): TimelineEvent[] {
  const { campaign } = useCampaign();
  return (campaign.events ?? []).filter((event) => event.text.links.includes(id));
}

export interface SessionMention {
  session: SessionRecord;
  scene?: Scene;
  /** 'scene': in the plan of the scene and pinned to it. */
  kind: 'plan' | 'pin' | 'scene' | 'note';
  /** Text of the live note. */
  text?: string;
}

/** V4 "Erwähnt in": scene plans, pins and live notes that name `id`, newest session first; one line per scene for plan and pin. */
export function useSessionMentions(id: Id): SessionMention[] {
  const { sessions } = useCampaign();
  return useMemo(
    () =>
      [...sessions].reverse().flatMap((session) =>
        oneLinePerScene(sessionMentions(session, id)).map((m) => ({
          session,
          scene: session.scenes.find((s) => s.id === m.sceneId),
          kind: m.kind,
          text: m.text,
        })),
      ),
    [sessions, id],
  );
}

type Mention = ReturnType<typeof sessionMentions>[number];
type MentionLine = Omit<Mention, 'kind'> & { kind: SessionMention['kind'] };

/** Joins "plan" and "pin" of the same scene. */
export function oneLinePerScene(mentions: Mention[]): MentionLine[] {
  const has = (sceneId: Id | undefined, kind: Mention['kind']) => mentions.some((m) => m.sceneId === sceneId && m.kind === kind);
  return mentions.flatMap((m): MentionLine[] => {
    if (m.kind === 'pin' && has(m.sceneId, 'plan')) return [];
    if (m.kind === 'plan' && has(m.sceneId, 'pin')) return [{ ...m, kind: 'scene' }];
    return [m];
  });
}
