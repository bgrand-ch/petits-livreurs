import type { VehicleId } from './driving';
import type { AnimalSpecies } from '../game/mission/Mission';
import type { FriendId } from '../game/progression/friends';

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
  /**
   * Browser speech synthesis: the voice until the optional recordings (user request: a natural,
   * gentle voice that never frightens a child). Slightly slow, natural pitch: a raised pitch makes
   * synthetic voices sound shrill and robotic.
   */
  speechFallback: { lang: 'fr-FR', rate: 0.88, pitch: 1 },
  /**
   * How the French voice is chosen among those the system offers (`voiceChoice.ts`): the most
   * natural one first, then a soft known voice; robotic or novelty voices only if nothing else.
   * Names are matched in lower case, without accents.
   */
  voiceChoice: {
    /** Words that mark a natural (neural or high quality) voice. */
    natural: ['natural', 'neural', 'premium', 'enhanced', 'wavenet', 'studio'],
    /** Soft French voices known on Windows, macOS, Android and Chrome OS. */
    gentle: ['denise', 'eloise', 'vivienne', 'amelie', 'audrey', 'aurelie', 'marie', 'julie', 'hortense', 'virginie', 'celine', 'chantal', 'google'],
    /** Robotic or comic voices (eSpeak, macOS novelty voices): last resort only. */
    robotic: ['espeak', 'mbrola', 'compact', 'eddy', 'flo', 'grandma', 'grandpa', 'reed', 'rocko', 'sandy', 'shelley', 'jacques'],
    score: { exactLang: 20, otherFrench: 10, natural: 30, gentle: 15, local: 25, robotic: -100 },
  },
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

export type EffectId =
  | 'horn' | 'whistle' | 'load' | 'return' | 'select' | 'validate' | 'unload' | 'star' | 'bump' | 'splash' | 'fall' | 'bird' | 'pop' | 'yum' | 'plop'
  | 'moo' | 'woof' | 'meow' | 'oink' | 'cheep' | 'trumpet' | 'chatter' | 'bell'
  | 'foam' | 'scrub' | 'rinse' | 'sparkle';

interface Note {
  readonly frequency: number;
  readonly start: number;
  readonly duration: number;
  /** Optional glide: the pitch slides to this frequency over the note. */
  readonly glideTo?: number;
}

export interface EffectDef {
  readonly wave: OscillatorType;
  readonly gain: number;
  readonly notes: readonly Note[];
}

/** The sound of button X for each vehicle: horn for the truck, whistle for the train (GDD §9.3). */
export const VEHICLE_SOUNDS: Readonly<Record<VehicleId, EffectId>> = { truck: 'horn', train: 'whistle' };

/** Each animal answers the horn with its own voice (appendix A4, user request: "la vache fait meuh"). */
export const ANIMAL_VOICES: Readonly<Record<AnimalSpecies, EffectId>> = {
  cow: 'moo',
  dog: 'woof',
  cat: 'meow',
  pig: 'oink',
  hog: 'oink',
  chick: 'cheep',
  penguin: 'cheep',
  elephant: 'trumpet',
  deer: 'pop',
  beaver: 'pop',
};

/** Each friend of the album says hello in its own voice when picked in the garage. */
export const FRIEND_VOICES: Readonly<Record<FriendId, EffectId>> = {
  ...ANIMAL_VOICES,
  lion: 'trumpet',
  giraffe: 'chatter',
  rabbit: 'cheep',
  fox: 'woof',
  bee: 'bird',
  panda: 'oink',
  monkey: 'chatter',
  caterpillar: 'pop',
  parrot: 'bird',
  fish: 'plop',
};

/** Small soft sounds: sine/triangle waves, slow envelopes, moderate volumes (§14.5). */
export const EFFECTS: Readonly<Record<EffectId, EffectDef>> = {
  /** A funny spring "boing" over a bump or a hole: round, bouncy, never a crash. */
  bump: {
    wave: 'sine',
    gain: 0.35,
    notes: [
      { frequency: 180, start: 0, duration: 0.16, glideTo: 420 },
      { frequency: 420, start: 0.15, duration: 0.22, glideTo: 220 },
      { frequency: 260, start: 0.36, duration: 0.18, glideTo: 330 },
    ],
  },
  /** A little friend pops up (road surprise): a short happy upward pop. */
  pop: {
    wave: 'sine',
    gain: 0.25,
    notes: [{ frequency: 400, start: 0, duration: 0.14, glideTo: 900 }],
  },
  /** "Miam!": a shopkeeper enjoys the delivery, two soft rising-falling bites. */
  yum: {
    wave: 'triangle',
    gain: 0.22,
    notes: [
      { frequency: 330, start: 0, duration: 0.14, glideTo: 440 },
      { frequency: 440, start: 0.16, duration: 0.2, glideTo: 330 },
    ],
  },
  /** Animal voices when they wave back at the horn (soft, friendly, never loud). */
  moo: { wave: 'triangle', gain: 0.3, notes: [{ frequency: 190, start: 0, duration: 0.65, glideTo: 140 }] },
  woof: {
    wave: 'triangle',
    gain: 0.25,
    notes: [
      { frequency: 320, start: 0, duration: 0.11, glideTo: 220 },
      { frequency: 320, start: 0.2, duration: 0.11, glideTo: 220 },
    ],
  },
  meow: {
    wave: 'sine',
    gain: 0.22,
    notes: [
      { frequency: 620, start: 0, duration: 0.2, glideTo: 880 },
      { frequency: 880, start: 0.18, duration: 0.3, glideTo: 520 },
    ],
  },
  oink: {
    wave: 'triangle',
    gain: 0.25,
    notes: [
      { frequency: 240, start: 0, duration: 0.1, glideTo: 320 },
      { frequency: 240, start: 0.16, duration: 0.12, glideTo: 330 },
    ],
  },
  cheep: {
    wave: 'sine',
    gain: 0.15,
    notes: [
      { frequency: 1900, start: 0, duration: 0.08, glideTo: 2500 },
      { frequency: 1900, start: 0.14, duration: 0.08, glideTo: 2500 },
    ],
  },
  trumpet: { wave: 'triangle', gain: 0.25, notes: [{ frequency: 380, start: 0, duration: 0.45, glideTo: 620 }] },
  chatter: {
    wave: 'sine',
    gain: 0.18,
    notes: [
      { frequency: 700, start: 0, duration: 0.07, glideTo: 1000 },
      { frequency: 750, start: 0.1, duration: 0.07, glideTo: 1050 },
      { frequency: 800, start: 0.2, duration: 0.08, glideTo: 1100 },
    ],
  },
  /** The level crossing's bell: two soft dings. */
  bell: {
    wave: 'sine',
    gain: 0.18,
    notes: [
      { frequency: 1320, start: 0, duration: 0.25 },
      { frequency: 1320, start: 0.45, duration: 0.25 },
    ],
  },
  /** Car wash: the foam comes, a little run of soft bubbly pops. */
  foam: {
    wave: 'sine',
    gain: 0.2,
    notes: [
      { frequency: 520, start: 0, duration: 0.09, glideTo: 820 },
      { frequency: 600, start: 0.16, duration: 0.09, glideTo: 940 },
      { frequency: 480, start: 0.3, duration: 0.09, glideTo: 760 },
      { frequency: 660, start: 0.46, duration: 0.09, glideTo: 1000 },
      { frequency: 560, start: 0.62, duration: 0.1, glideTo: 880 },
    ],
  },
  /** Car wash: the brushes scrub, a soft "frotte, frotte" going up and down. */
  scrub: {
    wave: 'triangle',
    gain: 0.16,
    notes: [
      { frequency: 200, start: 0, duration: 0.3, glideTo: 300 },
      { frequency: 300, start: 0.32, duration: 0.3, glideTo: 200 },
      { frequency: 200, start: 0.64, duration: 0.3, glideTo: 300 },
      { frequency: 300, start: 0.96, duration: 0.3, glideTo: 200 },
    ],
  },
  /** Car wash: water rinses, soft drops falling one after the other. */
  rinse: {
    wave: 'sine',
    gain: 0.2,
    notes: [
      { frequency: 1200, start: 0, duration: 0.1, glideTo: 600 },
      { frequency: 1050, start: 0.14, duration: 0.1, glideTo: 520 },
      { frequency: 1300, start: 0.28, duration: 0.1, glideTo: 640 },
      { frequency: 1100, start: 0.42, duration: 0.1, glideTo: 560 },
      { frequency: 1250, start: 0.56, duration: 0.12, glideTo: 600 },
    ],
  },
  /** Clean and shiny: a light rising twinkle. */
  sparkle: {
    wave: 'sine',
    gain: 0.18,
    notes: [
      { frequency: 1568, start: 0, duration: 0.12 },
      { frequency: 1976, start: 0.1, duration: 0.12 },
      { frequency: 2349, start: 0.2, duration: 0.14 },
      { frequency: 3136, start: 0.32, duration: 0.3 },
    ],
  },
  /** A fish dives back: a soft "plop". */
  plop: {
    wave: 'sine',
    gain: 0.3,
    notes: [{ frequency: 700, start: 0, duration: 0.16, glideTo: 220 }],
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

/**
 * A little cheerful tune (user request, optional: off by default, GDD §14.6 and §27 rule 17), made
 * by the game itself: a gentle major-pentatonic melody in eighths with a soft bass on each beat.
 * Semitones from `root` (Hz); null is a rest. Played quietly, under the voice and the effects.
 */
export const MUSIC = {
  tempo: 92,
  root: 523.25,
  gain: 0.05,
  noteLength: 0.35,
  lookAhead: 0.25,
  melody: [0, 2, 4, 7, 9, 7, 4, 2, 0, null, 4, 7, 9, null, 7, null, 12, 9, 7, 4, 7, null, 4, 2, 0, 2, 4, 2, 0, null, null, null],
  bass: [-24, -17, -15, -20],
} as const;
