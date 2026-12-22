import { create } from 'zustand';
import { db } from '../../core/db/database';
import { requestAccess } from '../../core/fs/folderAccess';
import type { Id, MixedSound, MusicScene } from '../../core/model/types';
import { Mixer } from '../../core/music/mixer';
import { clampVolume, withLiveVolumes, type LiveVolumes } from '../../core/music/music';
import { getCampaignFolder, loadMedia } from '../media/mediaRepo';

export const MASTER_VOLUME_KEY = 'musicVolume';

interface MusicState {
  campaignId: Id | null;
  scenes: MusicScene[];
  /** Music scene in the bar; it plays or would play with a click on "play". */
  selectedId: Id | null;
  playing: boolean;
  /** Track of the playlist that is playing now. */
  trackId: Id | null;
  /** Volumes changed at the table. They are not saved and last until the campaign is closed. */
  live: LiveVolumes;
  /** Volume of everything, kept on this device. */
  master: number;
  /** Paths of files that are missing or cannot be played. */
  problems: string[];
  /** Scene of the session whose music was taken over last, see `follow`. */
  followed: string | null;

  /** Tells the player about the music scenes of the open campaign whenever they change. */
  sync: (campaignId: Id, scenes: MusicScene[]) => void;
  /** Ends the music and forgets the campaign. */
  close: () => void;
  /** Plays the selected or the given music scene; call it in a click. */
  play: (id?: Id) => Promise<void>;
  pause: () => void;
  skip: () => void;
  /**
   * P5/MU2: a scene was opened at the table. Its music fades in if music is playing, else it is only
   * selected: silence stays silence. Opening the same scene again changes nothing.
   */
  follow: (key: string, musicSceneId: Id | undefined) => void;
  setLive: (id: Id, volume: number) => void;
  /** Back to the saved volumes of a music scene. */
  resetLive: (scene: MusicScene) => void;
  setMaster: (volume: number) => void;
  loadMaster: () => Promise<void>;
  saveMaster: () => Promise<void>;
  playEffect: (effect: MixedSound) => Promise<void>;
}

let mixer: Mixer | null = null;

function getMixer(): Mixer {
  if (!mixer) {
    mixer = new Mixer({
      load: async (path) => {
        const { campaignId } = useMusic.getState();
        if (!campaignId) return undefined;
        const result = await loadMedia(campaignId, path);
        return result.status === 'ok' ? result.blob : undefined;
      },
      onTrack: (trackId) => useMusic.setState({ trackId }),
      onProblem: (path) => useMusic.setState((s) => (s.problems.includes(path) ? s : { problems: [...s.problems, path] })),
    });
    mixer.setMaster(useMusic.getState().master);
  }
  return mixer;
}

/** The browser may have taken back the access to the folder; asking again needs the click. */
async function ensureAccess(campaignId: Id): Promise<void> {
  const folder = await getCampaignFolder(campaignId);
  if (folder) await requestAccess(folder).catch(() => false);
}

const empty = { campaignId: null, scenes: [], selectedId: null, playing: false, trackId: null, live: {}, problems: [], followed: null };

export const useMusic = create<MusicState>()((set, get) => {
  /** The selected music scene with the volumes of the table. */
  const selected = (): MusicScene | undefined => {
    const { scenes, selectedId, live } = get();
    const scene = scenes.find((s) => s.id === selectedId);
    return scene && withLiveVolumes(scene, live);
  };

  return {
    ...empty,
    master: 1,

    sync: (campaignId, scenes) => {
      if (get().campaignId !== null && get().campaignId !== campaignId) get().close();
      set({ campaignId, scenes });
      const scene = selected();
      if (scene) {
        mixer?.update(scene);
      } else if (get().selectedId) {
        mixer?.stop();
        set({ selectedId: null, playing: false });
      }
    },

    close: () => {
      mixer?.stop();
      set({ ...empty });
    },

    play: async (id) => {
      const { campaignId } = get();
      const wanted = id ?? get().selectedId;
      if (!campaignId || !wanted) return;
      getMixer().unlock();
      set({ selectedId: wanted, playing: true, problems: [] });
      await ensureAccess(campaignId);
      // Paused, closed or changed while the browser was asking.
      if (!get().playing || get().campaignId !== campaignId) return;
      const scene = selected();
      if (scene) getMixer().play(scene);
    },

    pause: () => {
      mixer?.pause();
      set({ playing: false });
    },

    skip: () => mixer?.skip(),

    follow: (key, musicSceneId) => {
      if (get().followed === key) return;
      set({ followed: key });
      if (!musicSceneId || musicSceneId === get().selectedId) return;
      if (!get().scenes.some((s) => s.id === musicSceneId)) return;
      set({ selectedId: musicSceneId });
      const scene = selected();
      if (get().playing && scene) getMixer().play(scene);
    },

    setLive: (id, volume) => {
      set((s) => ({ live: { ...s.live, [id]: clampVolume(volume) } }));
      const scene = selected();
      if (scene) mixer?.update(scene);
    },

    resetLive: (scene) => {
      const own = new Set([scene.id, ...scene.layers.map((l) => l.id), ...scene.effects.map((e) => e.id)]);
      set((s) => ({ live: Object.fromEntries(Object.entries(s.live).filter(([id]) => !own.has(id))) }));
    },

    setMaster: (volume) => {
      set({ master: clampVolume(volume) });
      mixer?.setMaster(get().master);
    },

    loadMaster: async () => {
      const value = (await db.settings.get(MASTER_VOLUME_KEY))?.value;
      if (typeof value === 'number') get().setMaster(value);
    },

    saveMaster: async () => {
      await db.settings.put({ key: MASTER_VOLUME_KEY, value: get().master });
    },

    playEffect: async (effect) => {
      const { campaignId } = get();
      if (!campaignId) return;
      getMixer().unlock();
      await ensureAccess(campaignId);
      if (get().campaignId === campaignId) await getMixer().playEffect({ ...effect, volume: get().live[effect.id] ?? effect.volume });
    },
  };
});
