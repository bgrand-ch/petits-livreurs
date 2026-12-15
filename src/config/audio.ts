import type { VehicleId } from './driving';

/**
 * Audio settings (GDD §14, §22). Separate voice / effects / music volumes.
 * Effects are synthesised with Web Audio until recorded files exist: no invented assets.
 */
export const AUDIO = {
  volumes: { voice: 0.9, effects: 0.5, music: 0.4 },
  /** Minimum silence between two non-priority lines (§31). */
  minGapBetweenLines: 3,
  /** Recorded voice lines live in assets/audio/voices/<id>.mp3 */
  voicePath: (id: string) => `/audio/voices/${id}.mp3`,
  /**
   * Line ids that have a recorded file. Add an id here when its .mp3 is added
   * (see assets/audio/voices/README.md). Other lines use speech synthesis.
   */
  recordedLines: [] as readonly string[],
  /** Browser speech synthesis: the voice during development; recordings are optional, at the end. */
  speechFallback: { lang: 'fr-FR', rate: 0.9, pitch: 1.1 },
  /**
   * Soft engine hum while driving: two slightly detuned low tones through a gentle filter, the
   * pitch rising a little with the speed. Quiet: the voice and the world stay in front (§14.5).
   */
  engine: {
    truck: { pitch: 58, pitchPerSpeed: 9, gain: 0.05, gainPerSpeed: 0.012 },
    train: { pitch: 72, pitchPerSpeed: 6, gain: 0.035, gainPerSpeed: 0.008 },
    filter: 420,
    detune: 7,
    /** Seconds to glide to a new pitch or volume: never a sudden change. */
    glide: 0.35,
  },
  /** Countryside ambience while driving: now and then a little bird, far and soft. */
  ambience: { birdEvery: { min: 7, max: 16 } },
} as const;

/** Effects played from Kenney's CC0 UI Pack recordings (assets/audio/ui); the others are synthesised. */
export const EFFECT_FILES: Partial<Readonly<Record<EffectId, string>>> = {
  select: '/audio/ui/switch-a.ogg',
  validate: '/audio/ui/click-a.ogg',
};

export type EffectId = 'horn' | 'whistle' | 'load' | 'return' | 'select' | 'validate' | 'unload' | 'star' | 'bump' | 'splash' | 'fall' | 'bird';

interface Note {
  readonly frequency: number;
  readonly start: number;
  readonly duration: number;
}

export interface EffectDef {
  readonly wave: OscillatorType;
  readonly gain: number;
  readonly notes: readonly Note[];
}

/** The sound of button X for each vehicle: horn for the truck, whistle for the train (GDD §9.3). */
export const VEHICLE_SOUNDS: Readonly<Record<VehicleId, EffectId>> = { truck: 'horn', train: 'whistle' };

/** Small soft sounds: sine/triangle waves, slow envelopes, moderate volumes (§14.5). */
export const EFFECTS: Readonly<Record<EffectId, EffectDef>> = {
  /** A soft "boing" over a bump or a hole: low and round, never a crash. */
  bump: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 140, start: 0, duration: 0.12 },
      { frequency: 190, start: 0.1, duration: 0.14 },
    ],
  },
  /** A far little bird: three quick soft chirps. */
  bird: {
    wave: 'sine',
    gain: 0.06,
    notes: [
      { frequency: 2093, start: 0, duration: 0.07 },
      { frequency: 2349, start: 0.1, duration: 0.06 },
      { frequency: 2093, start: 0.19, duration: 0.09 },
    ],
  },
  /** A little water splash: two quick high soft notes. */
  splash: {
    wave: 'triangle',
    gain: 0.2,
    notes: [
      { frequency: 880, start: 0, duration: 0.08 },
      { frequency: 660, start: 0.07, duration: 0.12 },
    ],
  },
  /** Something tumbles off: a descending, friendly glide (never a warning sound). */
  fall: {
    wave: 'sine',
    gain: 0.3,
    notes: [
      { frequency: 523, start: 0, duration: 0.12 },
      { frequency: 440, start: 0.12, duration: 0.12 },
      { frequency: 349, start: 0.24, duration: 0.18 },
    ],
  },
  horn: {
    wave: 'triangle',
    gain: 0.35,
    notes: [
      { frequency: 392, start: 0, duration: 0.16 },
      { frequency: 330, start: 0.2, duration: 0.22 },
    ],
  },
  /** Soft toy-train whistle: two gentle flute-like notes, never shrill. */
  whistle: {
    wave: 'sine',
    gain: 0.3,
    notes: [
      { frequency: 698, start: 0, duration: 0.28 },
      { frequency: 587, start: 0.3, duration: 0.4 },
    ],
  },
  load: {
    wave: 'sine',
    gain: 0.4,
    notes: [
      { frequency: 523, start: 0, duration: 0.12 },
      { frequency: 659, start: 0.1, duration: 0.18 },
    ],
  },
  return: {
    wave: 'sine',
    gain: 0.3,
    notes: [
      { frequency: 440, start: 0, duration: 0.14 },
      { frequency: 392, start: 0.14, duration: 0.2 },
    ],
  },
  select: { wave: 'sine', gain: 0.18, notes: [{ frequency: 587, start: 0, duration: 0.08 }] },
  validate: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 523, start: 0, duration: 0.12 },
      { frequency: 784, start: 0.12, duration: 0.24 },
    ],
  },
  unload: { wave: 'triangle', gain: 0.3, notes: [{ frequency: 494, start: 0, duration: 0.16 }] },
  star: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 523, start: 0, duration: 0.18 },
      { frequency: 659, start: 0.16, duration: 0.18 },
      { frequency: 784, start: 0.32, duration: 0.4 },
    ],
  },
};
