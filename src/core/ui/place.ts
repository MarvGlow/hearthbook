import { db } from '../db/database';
import { PHASES, PLAYER_TABS, useUi, type PrepareView } from './store';

export const PLACE_KEY = 'place';

const PREPARE_VIEWS: readonly PrepareView[] = ['world', 'session', 'maps', 'board', 'music', 'timeline'];

type Ui = ReturnType<typeof useUi.getState>;

/** Where the user is in the app; the running combat and all contents are in the database anyway. */
function placeOf(ui: Ui) {
  const { campaignId, phase, prepareView, sessionId, planSceneId, entryId, playerTab } = ui;
  return { campaignId, phase, prepareView, sessionId, planSceneId, entryId, playerTab };
}

const oneOf = <T extends string>(list: readonly T[], value: unknown): T | undefined => list.find((x) => x === value);
const idOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** Opens the app where it was left, e.g. at the table after a reload. The start screen stays when that campaign is gone. */
export async function restorePlace(): Promise<void> {
  if (useUi.getState().campaignId) return;
  try {
    const record = await db.settings.get(PLACE_KEY);
    const place = (record?.value ?? {}) as Partial<Record<keyof ReturnType<typeof placeOf>, unknown>>;
    const campaignId = idOrNull(place.campaignId);
    if (!campaignId) return;
    const campaign = await db.campaigns.get(campaignId);
    if (!campaign || campaign.archived || useUi.getState().campaignId) return;
    useUi.getState().openCampaign(campaignId);
    // A deleted session would leave the view empty; the newest one is shown then.
    const sessionId = idOrNull(place.sessionId);
    const session = sessionId ? await db.sessions.get(sessionId) : undefined;
    useUi.setState({
      phase: oneOf(PHASES, place.phase) ?? 'prepare',
      prepareView: oneOf(PREPARE_VIEWS, place.prepareView) ?? 'world',
      playerTab: oneOf(PLAYER_TABS, place.playerTab) ?? 'character',
      sessionId: session ? session.id : null,
      planSceneId: session ? idOrNull(place.planSceneId) : null,
      entryId: idOrNull(place.entryId),
    });
  } catch (error) {
    console.error('Could not restore the last place', error);
  }
}

/** Keeps the place up to date; returns the function that stops it. */
export function rememberPlace(): () => void {
  let last = JSON.stringify(placeOf(useUi.getState()));
  return useUi.subscribe((ui) => {
    const place = placeOf(ui);
    const next = JSON.stringify(place);
    if (next === last) return;
    last = next;
    db.settings.put({ key: PLACE_KEY, value: place }).catch((error: unknown) => console.error('Could not save the place', error));
  });
}
