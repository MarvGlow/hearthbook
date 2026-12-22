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
  kind: 'plan' | 'pin' | 'note';
  /** Text of the live note. */
  text?: string;
}

/** V4 "Erwähnt in": scene plans, pins and live notes that name `id`, newest session first. */
export function useSessionMentions(id: Id): SessionMention[] {
  const { sessions } = useCampaign();
  return useMemo(
    () =>
      [...sessions].reverse().flatMap((session) =>
        sessionMentions(session, id).map((m) => ({
          session,
          scene: session.scenes.find((s) => s.id === m.sceneId),
          kind: m.kind,
          text: m.text,
        })),
      ),
    [sessions, id],
  );
}
