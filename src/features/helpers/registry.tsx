import type { ComponentType } from 'react';
import type { SessionRecord } from '../../core/db/types';
import type { Scene } from '../../core/model/types';
import { useCampaign } from '../campaign/CampaignContext';
import { EncounterDnd2014 } from './EncounterDnd2014';
import { EncounterDnd2024 } from './EncounterDnd2024';
import { EncounterPf2e } from './EncounterPf2e';
import { FeastWilderfeast } from './Feast';

export interface SceneHelperProps {
  session: SessionRecord;
  scene: Scene;
}

/**
 * Small system helpers are code modules switched on by a key in the profile (`helpers`),
 * never by asking for the system in a component (docs/PROFILE.md, "Helfer").
 */
export const SCENE_HELPERS: Readonly<Record<string, ComponentType<SceneHelperProps>>> = {
  'encounter-dnd2024': EncounterDnd2024,
  'encounter-dnd2014': EncounterDnd2014,
  'encounter-pf2e': EncounterPf2e,
  'feast-wilderfeast': FeastWilderfeast,
};

/** Every helper of the campaign's profile for a scene, e.g. the encounter calculator. */
export function SceneHelpers({ session, scene }: SceneHelperProps) {
  const { profile } = useCampaign();
  const helpers = (profile?.helpers ?? []).flatMap((key) => {
    const Helper = SCENE_HELPERS[key];
    return Helper ? [{ key, Helper }] : [];
  });
  return (
    <>
      {helpers.map(({ key, Helper }) => (
        <Helper key={key} session={session} scene={scene} />
      ))}
    </>
  );
}

/** Helpers that also help during a fight; they appear below "Kampf beenden". */
const COMBAT_HELPER_KEYS: ReadonlySet<string> = new Set(['feast-wilderfeast']);

/** The profile's helpers for a running combat, e.g. the feast comparison. */
export function CombatHelpers({ session, scene }: SceneHelperProps) {
  const { profile } = useCampaign();
  const helpers = (profile?.helpers ?? []).flatMap((key) => {
    const Helper = COMBAT_HELPER_KEYS.has(key) ? SCENE_HELPERS[key] : undefined;
    return Helper ? [{ key, Helper }] : [];
  });
  return (
    <>
      {helpers.map(({ key, Helper }) => (
        <Helper key={key} session={session} scene={scene} />
      ))}
    </>
  );
}
