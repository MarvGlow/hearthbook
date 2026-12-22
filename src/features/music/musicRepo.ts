import { db } from '../../core/db/database';
import { nowIso } from '../../core/model/ids';
import type { Id, MixedSound, MusicScene } from '../../core/model/types';
import { saving } from '../../core/ui/saveStatus';
import { mutateSession } from '../sessions/sessionRepo';

async function mutateMusic(campaignId: Id, change: (scenes: MusicScene[]) => MusicScene[]): Promise<void> {
  await saving(() =>
    db.transaction('rw', db.campaigns, async () => {
      const campaign = await db.campaigns.get(campaignId);
      if (!campaign) throw new Error(`Campaign ${campaignId} not found`);
      await db.campaigns.update(campaignId, { music: change(campaign.music ?? []), updatedAt: nowIso() });
    }),
  );
}

export const addMusicScene = (campaignId: Id, scene: MusicScene): Promise<void> => mutateMusic(campaignId, (scenes) => [...scenes, scene]);

/** `change` gets the stored scene, so quick changes after each other never overwrite one another. */
export function updateMusicScene(campaignId: Id, id: Id, change: (scene: MusicScene) => MusicScene): Promise<void> {
  return mutateMusic(campaignId, (scenes) => scenes.map((s) => (s.id === id ? { ...change(s), updatedAt: nowIso() } : s)));
}

export type SoundList = 'tracks' | 'layers' | 'effects';

/** Changes one sound; `null` removes it. The file itself stays in the campaign folder. */
export function updateSound(campaignId: Id, sceneId: Id, list: SoundList, soundId: Id, patch: Partial<MixedSound> | null): Promise<void> {
  const change = <T extends { id: Id }>(sounds: T[]): T[] =>
    patch ? sounds.map((s) => (s.id === soundId ? { ...s, ...patch } : s)) : sounds.filter((s) => s.id !== soundId);
  return updateMusicScene(campaignId, sceneId, (scene) =>
    list === 'tracks' ? { ...scene, tracks: change(scene.tracks) } : { ...scene, [list]: change(scene[list]) },
  );
}

export function moveTrack(campaignId: Id, sceneId: Id, trackId: Id, by: 1 | -1): Promise<void> {
  return updateMusicScene(campaignId, sceneId, (scene) => {
    const from = scene.tracks.findIndex((t) => t.id === trackId);
    const track = scene.tracks[from];
    if (!track || !scene.tracks[from + by]) return scene;
    const tracks = scene.tracks.filter((t) => t.id !== trackId);
    tracks.splice(from + by, 0, track);
    return { ...scene, tracks };
  });
}

/** Deletes a music scene and takes it off every scene. Its sound files stay in the campaign folder. */
export async function deleteMusicScene(campaignId: Id, id: Id): Promise<void> {
  await db.transaction('rw', db.campaigns, db.sessions, async () => {
    await mutateMusic(campaignId, (scenes) => scenes.filter((s) => s.id !== id));
    await db.sessions
      .where('campaignId')
      .equals(campaignId)
      .modify((session) => {
        for (const scene of session.scenes) if (scene.musicSceneId === id) delete scene.musicSceneId;
      });
  });
}

/** P5: which music starts with a scene; undefined leaves the music as it is. */
export function setSceneMusic(sessionId: Id, sceneId: Id, musicSceneId: Id | undefined): Promise<void> {
  return mutateSession(sessionId, (session) => {
    const scene = session.scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    if (musicSceneId) scene.musicSceneId = musicSceneId;
    else delete scene.musicSceneId;
  });
}
