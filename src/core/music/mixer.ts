import type { Id, MixedSound, MusicScene, MusicTrack } from '../model/types';

/** Seconds. */
export const SCENE_FADE = 3;
/** Overlap between two tracks and where a loop starts again, so no gap is heard. */
export const TRACK_FADE = 2;
const START_FADE = 0.8;
const SKIP_FADE = 1;
const PAUSE_FADE = 0.4;
const VOLUME_FADE = 0.05;

export interface MixerOptions {
  /** Reads a sound file; undefined if it is missing. */
  load: (path: string) => Promise<Blob | undefined>;
  /** Track of the playlist that is playing now. */
  onTrack: (id: Id | null) => void;
  /** A file is missing or cannot be played. */
  onProblem: (path: string) => void;
}

/** Ears hear loudness roughly squared: half way on the slider sounds half as loud. */
const toGain = (volume: number) => volume * volume;

/** A gain that knows its value in the middle of a fade (not every browser reports it). */
class Fader {
  readonly node: GainNode;
  private from: number;
  private to: number;
  private start = 0;
  private seconds = 0;
  private readonly ctx: AudioContext;

  constructor(ctx: AudioContext, out: AudioNode, value: number) {
    this.ctx = ctx;
    this.node = ctx.createGain();
    this.node.gain.setValueAtTime(value, ctx.currentTime);
    this.node.connect(out);
    this.from = value;
    this.to = value;
  }

  get value(): number {
    const progress = this.seconds > 0 ? Math.min(1, (this.ctx.currentTime - this.start) / this.seconds) : 1;
    return this.from + (this.to - this.from) * progress;
  }

  fade(target: number, seconds: number): void {
    const now = this.ctx.currentTime;
    const { gain } = this.node;
    this.from = this.value;
    this.to = target;
    this.start = now;
    this.seconds = seconds;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(this.from, now);
    gain.linearRampToValueAtTime(target, now + seconds);
  }
}

/** One playing file. */
class Voice {
  readonly sound: MusicTrack;
  readonly el: HTMLAudioElement;
  private readonly fader: Fader;
  private readonly source: MediaElementAudioSourceNode;
  private readonly url: string;
  private readonly listeners = new AbortController();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(ctx: AudioContext, out: AudioNode, sound: MusicTrack, blob: Blob, on: Partial<Record<'timeupdate' | 'ended' | 'error' | 'playing', () => void>>) {
    this.sound = sound;
    this.url = URL.createObjectURL(blob);
    this.el = new Audio();
    for (const [type, listener] of Object.entries(on)) this.el.addEventListener(type, listener, { signal: this.listeners.signal });
    this.el.src = this.url;
    this.fader = new Fader(ctx, out, 0);
    this.source = ctx.createMediaElementSource(this.el);
    this.source.connect(this.fader.node);
  }

  start(fade: number): void {
    this.fader.fade(1, fade);
    this.resume();
  }

  resume(): void {
    // A file that cannot be played reports itself with "error"; a pause in between is no problem.
    this.el.play().catch(() => undefined);
  }

  fadeOut(seconds: number, done: () => void): void {
    this.fader.fade(0, seconds);
    clearTimeout(this.timer);
    this.timer = setTimeout(done, seconds * 1000);
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.listeners.abort();
    this.el.pause();
    this.source.disconnect();
    this.fader.node.disconnect();
    this.el.removeAttribute('src');
    this.el.load();
    URL.revokeObjectURL(this.url);
  }
}

/** Plays a list of sounds in an endless circle; each one fades into the next. One sound is a loop. */
class Channel {
  private readonly ctx: AudioContext;
  private readonly options: MixerOptions;
  private readonly onSound: ((id: Id | null) => void) | undefined;
  private readonly volume: Fader;
  private sounds: MusicTrack[] = [];
  private index = 0;
  private current: Voice | null = null;
  private readonly leaving = new Set<Voice>();
  /** Goes up with every start, so a file that loads too late is dropped. */
  private run = 0;
  private starting = false;
  private failures = 0;
  private paused = false;

  constructor(ctx: AudioContext, out: AudioNode, options: MixerOptions, volume: number, onSound?: (id: Id | null) => void) {
    this.ctx = ctx;
    this.options = options;
    this.onSound = onSound;
    this.volume = new Fader(ctx, out, toGain(volume));
  }

  update(sounds: MusicTrack[], volume: number): void {
    this.volume.fade(toGain(volume), VOLUME_FADE);
    const playing = this.sounds[this.index]?.id;
    this.sounds = sounds;
    const at = sounds.findIndex((s) => s.id === playing);
    if (at >= 0) {
      this.index = at;
    } else if (sounds.length === 0) {
      this.run += 1;
      this.starting = false;
      this.replace(null, SKIP_FADE);
      this.onSound?.(null);
    } else {
      this.failures = 0;
      void this.start(this.index, SKIP_FADE);
    }
  }

  skip(): void {
    this.failures = 0;
    void this.start(this.index + 1, SKIP_FADE);
  }

  pause(): void {
    this.paused = true;
    this.current?.el.pause();
    for (const voice of this.leaving) voice.dispose();
    this.leaving.clear();
  }

  resume(): void {
    this.paused = false;
    if (this.current) {
      this.current.resume();
    } else if (!this.starting && this.sounds.length > 0) {
      // Nothing could be played before, e.g. without folder access: try again.
      this.failures = 0;
      void this.start(this.index, 0);
    }
  }

  dispose(): void {
    this.run += 1;
    for (const voice of [this.current, ...this.leaving]) voice?.dispose();
    this.current = null;
    this.leaving.clear();
    this.volume.node.disconnect();
  }

  private async start(index: number, fade: number): Promise<void> {
    if (this.sounds.length === 0) return;
    const run = ++this.run;
    this.index = index % this.sounds.length;
    const sound = this.sounds[this.index];
    if (!sound) return;
    this.starting = true;
    const blob = await this.options.load(sound.file.path).catch(() => undefined);
    if (run !== this.run) return;
    this.starting = false;
    if (!blob) {
      this.fail(sound);
      return;
    }
    const voice: Voice = new Voice(this.ctx, this.volume.node, sound, blob, {
      timeupdate: () => {
        const { duration, currentTime } = voice.el;
        if (!Number.isFinite(duration)) return;
        const overlap = Math.min(TRACK_FADE, duration / 4);
        if (duration - currentTime <= overlap) this.next(voice, overlap);
      },
      ended: () => this.next(voice, 0),
      playing: () => {
        this.failures = 0;
      },
      error: () => {
        if (voice !== this.current) return;
        this.current = null;
        voice.dispose();
        this.fail(sound);
      },
    });
    this.replace(voice, fade);
    voice.start(fade);
    if (this.paused) voice.el.pause();
    this.onSound?.(sound.id);
  }

  private next(voice: Voice, fade: number): void {
    if (voice === this.current && !this.starting) void this.start(this.index + 1, fade);
  }

  private replace(voice: Voice | null, fade: number): void {
    const old = this.current;
    this.current = voice;
    if (!old) return;
    this.leaving.add(old);
    old.fadeOut(fade, () => {
      this.leaving.delete(old);
      old.dispose();
    });
  }

  /** Goes on with the next sound; gives up once every sound has failed in a row. */
  private fail(sound: MusicTrack): void {
    this.options.onProblem(sound.file.path);
    this.failures += 1;
    if (this.failures < this.sounds.length) {
      void this.start(this.index + 1, SKIP_FADE);
      return;
    }
    this.replace(null, SKIP_FADE);
    this.onSound?.(null);
  }
}

/** A music scene that is playing: its playlist and its layers, faded in and out together. */
class Deck {
  readonly sceneId: Id;
  private readonly ctx: AudioContext;
  private readonly options: MixerOptions;
  private readonly bus: Fader;
  private readonly music: Channel;
  private readonly layers = new Map<Id, Channel>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private paused = false;

  constructor(ctx: AudioContext, out: AudioNode, options: MixerOptions, scene: MusicScene, fade: number, onTrack: (id: Id | null) => void) {
    this.ctx = ctx;
    this.options = options;
    this.sceneId = scene.id;
    this.bus = new Fader(ctx, out, 0);
    this.music = new Channel(ctx, this.bus.node, options, scene.volume, onTrack);
    this.update(scene);
    this.bus.fade(1, fade);
  }

  update(scene: MusicScene): void {
    this.music.update(scene.tracks, scene.volume);
    for (const [id, channel] of this.layers) {
      if (scene.layers.some((l) => l.id === id)) continue;
      channel.dispose();
      this.layers.delete(id);
    }
    for (const layer of scene.layers) {
      let channel = this.layers.get(layer.id);
      if (!channel) {
        channel = new Channel(this.ctx, this.bus.node, this.options, layer.volume);
        if (this.paused) channel.pause();
        this.layers.set(layer.id, channel);
      }
      channel.update([layer], layer.volume);
    }
  }

  skip(): void {
    this.music.skip();
  }

  pause(): void {
    this.paused = true;
    this.bus.fade(0, PAUSE_FADE);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.channels().forEach((c) => c.pause()), PAUSE_FADE * 1000);
  }

  resume(): void {
    this.paused = false;
    clearTimeout(this.timer);
    this.channels().forEach((c) => c.resume());
    this.bus.fade(1, PAUSE_FADE);
  }

  leave(seconds: number, done: () => void): void {
    this.bus.fade(0, seconds);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.dispose();
      done();
    }, seconds * 1000);
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.channels().forEach((c) => c.dispose());
    this.bus.node.disconnect();
  }

  private channels(): Channel[] {
    return [this.music, ...this.layers.values()];
  }
}

/**
 * MU1/MU2: plays one music scene at a time and fades from one to the next.
 * Files are streamed by audio elements, volumes and fades run in the Web Audio graph.
 */
export class Mixer {
  private readonly options: MixerOptions;
  private ctx: AudioContext | null = null;
  private master: Fader | null = null;
  private masterVolume = 1;
  private deck: Deck | null = null;
  /** Goes up with every deck, so one that is fading out no longer reports its tracks. */
  private deckRun = 0;
  private readonly leaving = new Set<Deck>();
  private readonly effects = new Map<Id, { voice: Voice; volume: Fader }>();
  private effectRun = 0;
  private playing = false;

  constructor(options: MixerOptions) {
    this.options = options;
  }

  /** Browsers only allow sound after a click: call this directly in the click handler. */
  unlock(): void {
    void this.graph().ctx.resume();
  }

  /** Starts a music scene, or goes on with it after a pause. A different one that is playing fades out meanwhile. */
  play(scene: MusicScene): void {
    const { ctx, out } = this.graph();
    if (this.deck?.sceneId === scene.id) {
      this.deck.update(scene);
      if (!this.playing) this.deck.resume();
      this.playing = true;
      return;
    }
    const old = this.deck;
    const crossfade = old !== null && this.playing;
    if (old && crossfade) {
      this.leaving.add(old);
      old.leave(SCENE_FADE, () => this.leaving.delete(old));
    } else {
      old?.dispose();
    }
    this.playing = true;
    this.options.onTrack(null);
    const run = ++this.deckRun;
    this.deck = new Deck(ctx, out, this.options, scene, crossfade ? SCENE_FADE : START_FADE, (id) => {
      if (run === this.deckRun) this.options.onTrack(id);
    });
  }

  /** Takes over changed volumes, tracks and layers of the scene that is playing or paused. */
  update(scene: MusicScene): void {
    if (this.deck?.sceneId === scene.id) this.deck.update(scene);
    for (const effect of scene.effects) this.effects.get(effect.id)?.volume.fade(toGain(effect.volume), VOLUME_FADE);
  }

  pause(): void {
    if (this.playing) this.deck?.pause();
    this.playing = false;
    this.stopEffects();
  }

  skip(): void {
    this.deck?.skip();
  }

  setMaster(volume: number): void {
    this.masterVolume = volume;
    this.master?.fade(toGain(volume), VOLUME_FADE);
  }

  /** Plays an effect once, on top of everything else. A second click starts it again. */
  async playEffect(effect: MixedSound): Promise<void> {
    const { ctx, out } = this.graph();
    const run = this.effectRun;
    const blob = await this.options.load(effect.file.path).catch(() => undefined);
    if (run !== this.effectRun) return;
    if (!blob) {
      this.options.onProblem(effect.file.path);
      return;
    }
    const volume = new Fader(ctx, out, toGain(effect.volume));
    const end = () => {
      voice.dispose();
      volume.node.disconnect();
      if (this.effects.get(effect.id)?.voice === voice) this.effects.delete(effect.id);
    };
    const voice: Voice = new Voice(ctx, volume.node, effect, blob, {
      ended: end,
      error: () => {
        end();
        this.options.onProblem(effect.file.path);
      },
    });
    this.effects.get(effect.id)?.voice.dispose();
    this.effects.set(effect.id, { voice, volume });
    voice.start(0.01);
  }

  /** Ends everything, e.g. when the campaign is closed. */
  stop(): void {
    this.stopEffects();
    for (const deck of [this.deck, ...this.leaving]) deck?.dispose();
    this.leaving.clear();
    this.deck = null;
    this.deckRun += 1;
    this.playing = false;
    this.options.onTrack(null);
  }

  private stopEffects(): void {
    this.effectRun += 1;
    for (const [id, { voice }] of this.effects) {
      this.effects.delete(id);
      voice.fadeOut(PAUSE_FADE, () => voice.dispose());
    }
  }

  private graph(): { ctx: AudioContext; out: AudioNode } {
    this.ctx ??= new AudioContext();
    this.master ??= new Fader(this.ctx, this.ctx.destination, toGain(this.masterVolume));
    return { ctx: this.ctx, out: this.master.node };
  }
}
