import { describe, expect, it } from 'vitest';
import { buildMusicScene, buildTrack, musicMedia, normalizeMusic, soundName, withLiveVolumes } from './music';

describe('music scenes', () => {
  it('names a sound after its file', () => {
    expect(soundName('medien/musik/hafen_am-morgen.mp3')).toBe('hafen am-morgen');
    expect(soundName('regen.v2.ogg')).toBe('regen.v2');
  });

  it('lists all files as audio', () => {
    const scene = { ...buildMusicScene('Hafen'), tracks: [buildTrack('a.mp3')], layers: [{ ...buildTrack('b.ogg'), volume: 0.5 }] };
    expect(musicMedia([scene])).toEqual([
      { path: 'a.mp3', kind: 'audio' },
      { path: 'b.ogg', kind: 'audio' },
    ]);
  });

  it('changed volumes win over the saved ones and leave the scene as it is', () => {
    const layer = { ...buildTrack('b.ogg'), volume: 0.5 };
    const scene = { ...buildMusicScene('Hafen'), layers: [layer] };
    const live = withLiveVolumes(scene, { [layer.id]: 0, [scene.id]: 0.2 });
    expect(live.layers[0]!.volume).toBe(0);
    expect(live.volume).toBe(0.2);
    expect(scene.layers[0]!.volume).toBe(0.5);
  });

  it('repairs hand-edited files', () => {
    const [scene, ...rest] = normalizeMusic([
      { id: 'm1', name: '', volume: 7, tracks: [{ file: { path: 'x/lied.mp3' } }, { name: 'ohne Datei' }], layers: [{ id: 'l', file: { path: 'r.ogg' }, volume: 'laut' }] },
      'nonsense',
    ]);
    expect(rest).toEqual([]);
    expect(scene).toMatchObject({ name: '?', volume: 1, tracks: [{ name: 'lied', file: { kind: 'audio' } }], layers: [{ volume: 0.5 }], effects: [] });
    expect(normalizeMusic(null)).toEqual([]);
  });
});
