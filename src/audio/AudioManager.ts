import { Howl } from 'howler';
import { masterMix } from './Mixer';

export type Channel = 'sfx' | 'music';

export interface PlayOptions {
  /** Per-sound volume multiplier in [0,1]. Defaults to 1. */
  volume?: number;
  /** Stereo pan in [-1, +1]. Defaults to 0 (center). */
  pan?: number;
  /** Loop the sound. Defaults to false. */
  loop?: boolean;
}

interface Registered {
  url: string;
  channel: Channel;
  howl: Howl;
}

/**
 * Thin Howler wrapper. Sounds are registered once at startup (`register`)
 * and triggered by id (`play`). Lazy-loaded — Howler streams files on first play,
 * so the first play of any given sound may miss until the file is in cache.
 */
export class AudioManager {
  private sounds = new Map<string, Registered>();
  private active = new Map<string, number>();
  master = 1.0;
  sfxVolume = 1.0;
  musicVolume = 0.6;
  duckFactor = 1.0;
  private duckActive = false;
  private duckElapsed = 0;
  private duckDuration = 0.2;
  private duckFloor = 0.4;

  register(id: string, url: string, channel: Channel): void {
    if (this.sounds.has(id)) return;
    const howl = new Howl({ src: [url], html5: false, preload: true });
    this.sounds.set(id, { url, channel, howl });
  }

  play(id: string, opts: PlayOptions = {}): number | null {
    const reg = this.sounds.get(id);
    if (!reg) {
      console.warn(`[AudioManager] Unknown sound id: ${id}`);
      return null;
    }
    const channelVol =
      reg.channel === 'music' ? this.musicVolume * this.duckFactor : this.sfxVolume;
    const vol = masterMix(this.master, channelVol, opts.volume ?? 1);
    const soundId = reg.howl.play();
    reg.howl.volume(vol, soundId);
    if (opts.pan !== undefined) {
      reg.howl.stereo(opts.pan, soundId);
    }
    if (opts.loop) {
      reg.howl.loop(true, soundId);
    }
    this.active.set(id, soundId);
    return soundId;
  }

  stop(id: string): void {
    const reg = this.sounds.get(id);
    if (!reg) return;
    const soundId = this.active.get(id);
    if (soundId !== undefined) reg.howl.stop(soundId);
    else reg.howl.stop();
    this.active.delete(id);
  }

  setDuckFactor(f: number): void {
    this.duckFactor = f;
    for (const [id, reg] of this.sounds.entries()) {
      if (reg.channel !== 'music') continue;
      const soundId = this.active.get(id);
      if (soundId === undefined) continue;
      const vol = masterMix(this.master, this.musicVolume * this.duckFactor, 1);
      reg.howl.volume(vol, soundId);
    }
  }

  /** Trigger a duck — momentary music dip. Replaces any in-flight duck. */
  triggerDuck(duration = 0.2, floor = 0.4): void {
    this.duckActive = true;
    this.duckElapsed = 0;
    this.duckDuration = duration;
    this.duckFloor = floor;
  }

  /** Advance the ducking envelope by `dt` seconds. Call once per frame. */
  tickDuck(dt: number): void {
    if (!this.duckActive) return;
    this.duckElapsed += dt;
    if (this.duckElapsed >= this.duckDuration) {
      this.duckActive = false;
      this.setDuckFactor(1);
      return;
    }
    const t = this.duckElapsed / this.duckDuration;
    const factor = this.duckFloor + (1 - this.duckFloor) * t;
    this.setDuckFactor(factor);
  }
}

/** Process-wide singleton. */
export const Audio = new AudioManager();
