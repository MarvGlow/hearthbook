import { newId, nowIso } from '../model/ids';
import type { Id, MediaRef, MixedSound, MusicScene, MusicTrack } from '../model/types';

/** Ambience and effects start a little quieter than the music. */
export const DEFAULT_MUSIC_VOLUME = 0.8;
export const DEFAULT_LAYER_VOLUME = 0.5;
export const DEFAULT_EFFECT_VOLUME = 0.8;

export function buildMusicScene(name: string): MusicScene {
  const now = nowIso();
  return { id: newId(), name: name.trim(), tracks: [], volume: DEFAULT_MUSIC_VOLUME, layers: [], effects: [], createdAt: now, updatedAt: now };
}

/** "medien/musik/hafen_am-morgen.mp3" → "hafen am-morgen" */
export function soundName(path: string): string {
  const file = path.split('/').pop() ?? path;
  return file.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim() || file;
}

export const buildTrack = (path: string): MusicTrack => ({ id: newId(), name: soundName(path), file: { path, kind: 'audio' } });

export const clampVolume = (value: number): number => Math.min(1, Math.max(0, value));

/** Every sound file the music scenes use. */
export function musicMedia(scenes: readonly MusicScene[]): MediaRef[] {
  return scenes.flatMap((s) => [...s.tracks, ...s.layers, ...s.effects].map((sound) => sound.file));
}

/** Volumes changed at the table, by id of the layer or effect; the playlist uses the id of its music scene. */
export type LiveVolumes = Readonly<Record<Id, number>>;

/** The music scene as it sounds right now. */
export function withLiveVolumes(scene: MusicScene, live: LiveVolumes): MusicScene {
  const mix = (sound: MixedSound): MixedSound => ({ ...sound, volume: live[sound.id] ?? sound.volume });
  return { ...scene, volume: live[scene.id] ?? scene.volume, layers: scene.layers.map(mix), effects: scene.effects.map(mix) };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function normalizeSounds(value: unknown): MusicTrack[] {
  if (!Array.isArray(value)) return [];
  return (value as Partial<MusicTrack>[])
    .filter((s) => isObject(s) && isObject(s.file) && typeof s.file.path === 'string')
    .map((s) => {
      const path = s.file?.path as string;
      return { ...s, id: s.id ?? newId(), name: s.name || soundName(path), file: { path, kind: 'audio' } };
    });
}

const volumeOr = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? clampVolume(value) : fallback;

function normalizeMixed(value: unknown, fallback: number): MixedSound[] {
  return normalizeSounds(value).map((s) => ({ ...s, volume: volumeOr((s as Partial<MixedSound>).volume, fallback) }));
}

/** Tolerates hand-edited files: what cannot be used is left out. */
export function normalizeMusic(value: unknown): MusicScene[] {
  if (!Array.isArray(value)) return [];
  const now = nowIso();
  return (value as Partial<MusicScene>[])
    .filter((s) => isObject(s) && typeof s.id === 'string')
    .map((s) => ({
      ...s,
      id: s.id as Id,
      name: s.name || '?',
      tracks: normalizeSounds(s.tracks),
      volume: volumeOr(s.volume, DEFAULT_MUSIC_VOLUME),
      layers: normalizeMixed(s.layers, DEFAULT_LAYER_VOLUME),
      effects: normalizeMixed(s.effects, DEFAULT_EFFECT_VOLUME),
      createdAt: s.createdAt ?? now,
      updatedAt: s.updatedAt ?? now,
    }));
}
