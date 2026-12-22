import type { Combat, Id } from '../../core/model/types';
import { mutateSession } from '../sessions/sessionRepo';
import { summarize, type Translate } from './combat';

/** Saves the running combat in the session (session state, kept so nothing is lost). */
export function saveCombat(sessionId: Id, combat: Combat): Promise<void> {
  return mutateSession(sessionId, (s) => {
    s.combat = combat;
  });
}

/** Applies a change to the running combat inside one transaction. */
export function changeCombat(sessionId: Id, change: (combat: Combat) => Combat): Promise<void> {
  return mutateSession(sessionId, (s) => {
    if (s.combat) s.combat = change(s.combat);
  });
}

/** K7: ends the combat and puts its summary with the log into the session. Returns the ended combat. */
export async function endCombat(sessionId: Id, sceneTitle: string, t: Translate): Promise<Combat | undefined> {
  let ended: Combat | undefined;
  await mutateSession(sessionId, (s) => {
    if (!s.combat) return;
    ended = s.combat;
    s.combats.push(summarize(s.combat, sceneTitle, t));
    delete s.combat;
  });
  return ended;
}

/** Takes "Kampf beenden" back: the combat runs on and its summary goes. A combat started since then stays. */
export function resumeCombat(sessionId: Id, combat: Combat): Promise<void> {
  return mutateSession(sessionId, (s) => {
    if (s.combat) return;
    s.combat = combat;
    s.combats = s.combats.filter((c) => c.id !== combat.id);
  });
}
