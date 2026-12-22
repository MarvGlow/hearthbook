import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audible, FakeAudio, FakeAudioContext, fakeSound, installFakeAudio } from '../../test/audio';
import type { MixedSound, MusicScene, MusicTrack } from '../model/types';
import { Mixer, SCENE_FADE, TRACK_FADE } from './mixer';

const track = (path: string): MusicTrack => ({ id: path, name: path, file: { path, kind: 'audio' } });
const mixed = (path: string, volume = 1): MixedSound => ({ ...track(path), volume });
const scene = (id: string, tracks: string[], layers: MixedSound[] = []): MusicScene => ({
  id,
  name: id,
  tracks: tracks.map(track),
  volume: 1,
  layers,
  effects: [],
  createdAt: '',
  updatedAt: '',
});

let tracks: (string | null)[];
let problems: string[];
let missing: Set<string>;
let mixer: Mixer;
const element = (path: string) => FakeAudio.all.filter((a) => a.src === `blob:${path}`).at(-1)!;

/** Moves both clocks; also lets pending file reads finish. */
async function pass(seconds: number) {
  FakeAudioContext.now += seconds;
  await vi.advanceTimersByTimeAsync(seconds * 1000);
}

beforeEach(() => {
  vi.useFakeTimers();
  installFakeAudio();
  tracks = [];
  problems = [];
  missing = new Set();
  mixer = new Mixer({
    load: (path) => Promise.resolve(missing.has(path) ? undefined : fakeSound(path)),
    onTrack: (id) => tracks.push(id),
    onProblem: (path) => problems.push(path),
  });
});

afterEach(() => {
  mixer.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Mixer', () => {
  it('plays music and layers together', async () => {
    mixer.play(scene('a', ['hafen'], [mixed('regen'), mixed('möwen')]));
    await pass(0);
    expect(audible().sort()).toEqual(['hafen', 'möwen', 'regen']);
    expect(tracks.at(-1)).toBe('hafen');
  });

  it('crossfades to another scene: both sound at first, then only the new one', async () => {
    mixer.play(scene('a', ['hafen']));
    await pass(5);
    mixer.play(scene('b', ['kampf']));
    await pass(SCENE_FADE / 2);
    expect(audible()).toEqual(['hafen', 'kampf']);
    await pass(SCENE_FADE / 2);
    expect(audible()).toEqual(['kampf']);
    expect(tracks.at(-1)).toBe('kampf');
  });

  it('survives quick switching', async () => {
    mixer.play(scene('a', ['a1']));
    mixer.play(scene('b', ['b1']));
    mixer.play(scene('a', ['a1']));
    mixer.play(scene('c', ['c1']));
    await pass(SCENE_FADE);
    expect(audible()).toEqual(['c1']);
    expect(tracks.at(-1)).toBe('c1');
  });

  it('fades a track into the next one before it ends, and starts over at the end of the list', async () => {
    mixer.play(scene('a', ['eins', 'zwei']));
    await pass(1);
    const end = async (path: string) => {
      const el = element(path);
      el.currentTime = el.duration - TRACK_FADE;
      el.dispatchEvent(new Event('timeupdate'));
      el.dispatchEvent(new Event('timeupdate'));
      await pass(0);
    };
    await end('eins');
    expect(audible()).toEqual(['eins', 'zwei']);
    await pass(TRACK_FADE);
    expect(audible()).toEqual(['zwei']);
    await end('zwei');
    await pass(TRACK_FADE);
    expect(audible()).toEqual(['eins']);
  });

  it('changes the volume of one layer without touching or restarting the others', async () => {
    mixer.play(scene('a', ['hafen'], [mixed('regen'), mixed('möwen')]));
    await pass(1);
    const count = FakeAudio.all.length;
    mixer.update(scene('a', ['hafen'], [mixed('regen', 0.5), mixed('möwen')]));
    const gainOf = (path: string) => (element(path).gain!.out as { target: number }).target;
    expect(gainOf('regen')).toBeCloseTo(0.25);
    expect(gainOf('möwen')).toBe(1);
    expect(FakeAudio.all).toHaveLength(count);
  });

  it('adds and removes sounds while playing', async () => {
    mixer.play(scene('a', ['eins', 'zwei'], [mixed('regen')]));
    await pass(1);
    mixer.update(scene('a', ['zwei'], [mixed('wind')]));
    await pass(2);
    expect(audible().sort()).toEqual(['wind', 'zwei']);
    mixer.update(scene('a', []));
    await pass(2);
    expect(audible()).toEqual([]);
    expect(tracks.at(-1)).toBeNull();
  });

  it('pauses and goes on with the same track', async () => {
    mixer.play(scene('a', ['hafen'], [mixed('regen')]));
    await pass(1);
    mixer.pause();
    await pass(1);
    expect(audible()).toEqual([]);
    mixer.play(scene('a', ['hafen'], [mixed('regen')]));
    await pass(1);
    expect(audible().sort()).toEqual(['hafen', 'regen']);
    expect(FakeAudio.all).toHaveLength(2);
  });

  it('skips missing files, stops when all are missing and tries again after a pause', async () => {
    missing.add('weg');
    mixer.play(scene('a', ['weg', 'da']));
    await pass(1);
    expect(audible()).toEqual(['da']);
    expect(problems).toEqual(['weg']);
    mixer.play(scene('b', ['weg']));
    await pass(SCENE_FADE);
    expect(audible()).toEqual([]);
    expect(problems).toEqual(['weg', 'weg']);
    missing.clear();
    mixer.pause();
    mixer.play(scene('b', ['weg']));
    await pass(1);
    expect(audible()).toEqual(['weg']);
  });

  it('goes on when a file cannot be decoded', async () => {
    mixer.play(scene('a', ['kaputt', 'da']));
    await pass(0);
    element('kaputt').dispatchEvent(new Event('error'));
    await pass(1);
    expect(audible()).toEqual(['da']);
    expect(problems).toEqual(['kaputt']);
  });

  it('plays an effect over the music and starts it again on a second click', async () => {
    mixer.play(scene('a', ['hafen']));
    await pass(1);
    await mixer.playEffect(mixed('donner'));
    await mixer.playEffect(mixed('donner'));
    expect(audible()).toEqual(['hafen', 'donner']);
    // Its volume can be changed while it sounds.
    mixer.update({ ...scene('a', ['hafen']), effects: [mixed('donner', 0.5)] });
    expect((element('donner').gain!.out as { target: number }).target).toBeCloseTo(0.25);
    element('donner').dispatchEvent(new Event('ended'));
    expect(audible()).toEqual(['hafen']);
  });
});
