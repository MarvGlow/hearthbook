import type { SessionRecord } from '../../core/db/types';
import type { Scene, Session } from '../../core/model/types';
import { useUi } from '../../core/ui/store';
import { useCampaign } from '../campaign/CampaignContext';

/** The chosen session, or the newest one. */
export function useCurrentSession(): SessionRecord | undefined {
  const { sessions } = useCampaign();
  const sessionId = useUi((s) => s.sessionId);
  return sessions.find((s) => s.id === sessionId) ?? sessions.at(-1);
}

/** The scene shown at the table: the chosen one, or the first. */
export function currentSceneOf(session: SessionRecord): Scene | undefined {
  return session.scenes.find((s) => s.id === session.currentSceneId) ?? session.scenes[0];
}

/** The session before `session` (its recap opens the next session, N1). */
export function usePreviousSession(session: SessionRecord | undefined): SessionRecord | undefined {
  const { sessions } = useCampaign();
  if (!session) return undefined;
  return [...sessions].reverse().find((s) => s.number < session.number);
}

export function sessionLabel(t: (key: 'sessions.sessionN', options: { number: number }) => string, session: Pick<Session, 'number' | 'title'>): string {
  const base = t('sessions.sessionN', { number: session.number });
  return session.title?.trim() ? `${base} · ${session.title.trim()}` : base;
}
