import { vi } from 'vitest';

/** jsdom plays no sound: stand-ins for the audio element and the Web Audio graph, with a clock moved by hand. */
export class FakeAudio extends EventTarget {
  static all: FakeAudio[] = [];
  src = '';
  duration = 60;
  currentTime = 0;
  paused = true;
  gain: FakeGain | undefined;

  constructor() {
    super();
    FakeAudio.all.push(this);
  }
  play() {
    this.paused = false;
    this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  load() {}
  removeAttribute() {
    this.src = '';
  }
}

export class FakeGain {
  /** Last fade: target and end time. */
  target = 1;
  until = 0;
  out: unknown;
  gain = {
    setValueAtTime: (value: number, at: number) => {
      this.target = value;
      this.until = at;
    },
    linearRampToValueAtTime: (value: number, at: number) => {
      this.target = value;
      this.until = at;
    },
    cancelScheduledValues: () => undefined,
  };
  connect(out: unknown) {
    this.out = out;
  }
  disconnect() {
    this.out = undefined;
  }
}

export class FakeAudioContext {
  static now = 0;
  destination = {};
  get currentTime() {
    return FakeAudioContext.now;
  }
  resume() {
    return Promise.resolve();
  }
  createGain() {
    return new FakeGain();
  }
  createMediaElementSource(el: FakeAudio) {
    return {
      connect: (gain: FakeGain) => {
        el.gain = gain;
      },
      disconnect: () => undefined,
    };
  }
}

/** Blobs and object URLs carry the path, so tests see which file an element plays. */
export function installFakeAudio(): void {
  FakeAudio.all = [];
  FakeAudioContext.now = 0;
  vi.stubGlobal('Audio', FakeAudio);
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => `blob:${(blob as Blob).type}`);
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
}

export const fakeSound = (path: string): Blob => ({ type: path }) as Blob;

/** Files playing now, e.g. ["hafen.mp3"]. */
export const audible = (): string[] => FakeAudio.all.filter((a) => a.src && !a.paused).map((a) => a.src.replace('blob:', ''));
